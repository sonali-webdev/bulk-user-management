// src/controllers/userController.js
import { User } from "../models/User.js";

// ── Helpers ───────────────────────────────────────────────────
const validateUser = (user) => {
  const errors = [];

  if (!user.fullName || user.fullName.trim().length < 3) {
    errors.push("fullName must be at least 3 characters");
  }

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!user.email || !emailRegex.test(user.email)) {
    errors.push("Invalid email format");
  }

  const phoneRegex = /^[0-9]{7,15}$/;
  if (!user.phone || !phoneRegex.test(String(user.phone))) {
    errors.push("Phone must contain only digits (7-15 digits)");
  }

  const validKyc = ["Pending", "Approved", "Rejected"];
  if (user.kycStatus && !validKyc.includes(user.kycStatus)) {
    errors.push(`kycStatus must be one of: ${validKyc.join(", ")}`);
  }

  const validDeviceType = ["Mobile", "Desktop", null, undefined];
  if (!validDeviceType.includes(user.deviceInfo?.deviceType)) {
    errors.push("deviceInfo.deviceType must be Mobile or Desktop");
  }

  const validOs = ["Android", "iOS", "Windows", "macOS", null, undefined];
  if (!validOs.includes(user.deviceInfo?.os)) {
    errors.push("deviceInfo.os must be Android, iOS, Windows, or macOS");
  }

  return errors;
};

const normalizeUser = (user) => ({
  fullName: user.fullName?.trim(),
  email: user.email?.toLowerCase().trim(),
  phone: String(user.phone ?? "").trim(),
  walletBalance: user.walletBalance ?? 0,
  isBlocked: user.isBlocked ?? false,
  kycStatus: user.kycStatus ?? "Pending",
  deviceInfo: {
    ipAddress: user.deviceInfo?.ipAddress ?? null,
    deviceType: user.deviceInfo?.deviceType ?? null,
    os: user.deviceInfo?.os ?? null,
  },
});

// ============================================================
// POST /api/users/bulk-create
// ============================================================
const bulkCreateUsers = async (req, res) => {
  const startTime = Date.now();

  try {
    const body = req.body;

    // Validate input is array
    if (!Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        message: "Request body must be a JSON array",
        example:
          '[{ "fullName": "John Doe", "email": "john@example.com", "phone": "1234567890" }]',
      });
    }

    if (body.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Users array cannot be empty",
      });
    }

    if (body.length > 50000) {
      return res.status(400).json({
        success: false,
        message: "Maximum 50,000 users allowed per request",
        received: body.length,
      });
    }

    // Normalize and validate
    const validationErrors = [];
    const normalized = [];
    const emailSet = new Set();
    const phoneSet = new Set();

    for (let i = 0; i < body.length; i++) {
      const user = normalizeUser(body[i]);
      const errors = validateUser(user);

      if (emailSet.has(user.email)) {
        errors.push(`Duplicate email within request: ${user.email}`);
      } else {
        emailSet.add(user.email);
      }

      if (phoneSet.has(user.phone)) {
        errors.push(`Duplicate phone within request: ${user.phone}`);
      } else {
        phoneSet.add(user.phone);
      }

      if (errors.length > 0) {
        validationErrors.push({ index: i, email: user.email, errors });
      } else {
        normalized.push(user);
      }
    }

    if (normalized.length === 0) {
      return res.status(422).json({
        success: false,
        message: "All users failed validation",
        totalErrors: validationErrors.length,
        validationErrors,
      });
    }

    // insertMany with ordered:false for partial success
    let insertedCount = 0;
    const duplicateErrors = [];
    const writeErrors = [];

    try {
      const result = await User.insertMany(normalized, {
        ordered: false,
        rawResult: true,
      });
      insertedCount = result.insertedCount;
    } catch (bulkErr) {
      if (bulkErr.name === "MongoBulkWriteError" || bulkErr.code === 11000) {
        insertedCount = bulkErr.result?.insertedCount ?? 0;

        for (const we of bulkErr.writeErrors ?? []) {
          if (we.code === 11000) {
            const isEmail = we.errmsg?.includes("email");
            const isPhone = we.errmsg?.includes("phone");
            duplicateErrors.push({
              index: we.index,
              field: isEmail ? "email" : isPhone ? "phone" : "unknown",
              value: isEmail
                ? normalized[we.index]?.email
                : normalized[we.index]?.phone,
              message: `Duplicate ${isEmail ? "email" : "phone"}`,
            });
          } else {
            writeErrors.push({ index: we.index, message: we.errmsg });
          }
        }
      } else {
        throw bulkErr;
      }
    }

    const failedDB = duplicateErrors.length + writeErrors.length;
    const totalFailed = validationErrors.length + failedDB;
    const ms = Date.now() - startTime;

    const statusCode = insertedCount > 0 ? (totalFailed > 0 ? 207 : 201) : 400;

    return res.status(statusCode).json({
      success: insertedCount > 0,
      message:
        totalFailed === 0
          ? `Successfully inserted all ${insertedCount} users`
          : `Partial success: ${insertedCount} inserted, ${totalFailed} failed`,
      data: {
        requested: body.length,
        validated: normalized.length,
        inserted: insertedCount,
        failed: totalFailed,
        ...(validationErrors.length > 0 && { validationErrors }),
        ...(duplicateErrors.length > 0 && { duplicateErrors }),
        ...(writeErrors.length > 0 && { writeErrors }),
      },
      meta: {
        executionTimeMs: ms,
        insertionRate:
          ms > 0
            ? `${(insertedCount / (ms / 1000)).toFixed(0)} users/sec`
            : "N/A",
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("❌ Bulk Create Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during bulk creation",
      ...(process.env.NODE_ENV === "development" && {
        error: error.message,
      }),
    });
  }
};

// ============================================================
// PUT /api/users/bulk-update
// ============================================================
const bulkUpdateUsers = async (req, res) => {
  const startTime = Date.now();

  try {
    const body = req.body;

    if (!Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        message: "Request body must be a JSON array",
        example:
          '[{ "email": "user@example.com", "updates": { "kycStatus": "Approved" } }]',
      });
    }

    if (body.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Updates array cannot be empty",
      });
    }

    if (body.length > 50000) {
      return res.status(400).json({
        success: false,
        message: "Maximum 50,000 updates allowed per request",
        received: body.length,
      });
    }

    const RESTRICTED = new Set(["_id", "email", "createdAt", "__v"]);
    const invalidEntries = [];
    const validOps = [];

    for (let i = 0; i < body.length; i++) {
      const item = body[i];
      const entryErrors = [];

      if (!item.email || typeof item.email !== "string") {
        entryErrors.push('"email" is required to identify the user');
      }

      if (
        !item.updates ||
        typeof item.updates !== "object" ||
        Array.isArray(item.updates) ||
        Object.keys(item.updates).length === 0
      ) {
        entryErrors.push('"updates" must be a non-empty object');
      } else {
        const restricted = Object.keys(item.updates).filter((k) =>
          RESTRICTED.has(k),
        );
        if (restricted.length > 0) {
          entryErrors.push(
            `Cannot update restricted fields: ${restricted.join(", ")}`,
          );
        }
      }

      if (entryErrors.length > 0) {
        invalidEntries.push({
          index: i,
          email: item.email,
          errors: entryErrors,
        });
      } else {
        validOps.push({
          email: item.email.toLowerCase().trim(),
          updates: item.updates,
        });
      }
    }

    if (validOps.length === 0) {
      return res.status(400).json({
        success: false,
        message: "All update entries are invalid",
        errors: invalidEntries,
      });
    }

    // Build bulkWrite operations
    const bulkOps = validOps.map((item) => ({
      updateOne: {
        filter: { email: item.email },
        update: {
          $set: {
            ...item.updates,
            updatedAt: new Date(),
          },
        },
        upsert: false,
      },
    }));

    const result = await User.bulkWrite(bulkOps, { ordered: false });

    const notFoundCount = validOps.length - result.matchedCount;
    const ms = Date.now() - startTime;

    return res.status(200).json({
      success: true,
      message: "Bulk update completed",
      data: {
        requested: body.length,
        validRequests: validOps.length,
        invalidRequests: invalidEntries.length,
        matched: result.matchedCount,
        modified: result.modifiedCount,
        notFound: notFoundCount,
        ...(invalidEntries.length > 0 && { invalidEntries }),
      },
      meta: {
        executionTimeMs: ms,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("❌ Bulk Update Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during bulk update",
      ...(process.env.NODE_ENV === "development" && {
        error: error.message,
      }),
    });
  }
};

// ============================================================
// GET /api/users
// ============================================================
const getAllUsers = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(req.query.limit) || 50));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.isBlocked !== undefined) {
      filter.isBlocked = req.query.isBlocked === "true";
    }
    if (req.query.kycStatus) {
      const valid = ["Pending", "Approved", "Rejected"];
      if (!valid.includes(req.query.kycStatus)) {
        return res.status(400).json({
          success: false,
          message: `kycStatus must be one of: ${valid.join(", ")}`,
        });
      }
      filter.kycStatus = req.query.kycStatus;
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      data: {
        users,
        pagination: {
          currentPage: page,
          totalPages,
          totalUsers: total,
          limit,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      },
    });
  } catch (error) {
    console.error("❌ Get Users Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// ============================================================
// GET /api/users/stats
// ============================================================
const getDatabaseStats = async (_req, res) => {
  try {
    const [totalUsers, blockedUsers, kycAgg, recentUsers, walletAgg, indexes] =
      await Promise.all([
        User.countDocuments(),
        User.countDocuments({ isBlocked: true }),
        User.aggregate([
          { $group: { _id: "$kycStatus", count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ]),
        User.countDocuments({
          createdAt: { $gte: new Date(Date.now() - 86400000) },
        }),
        User.aggregate([
          {
            $group: {
              _id: null,
              total: { $sum: "$walletBalance" },
              avg: { $avg: "$walletBalance" },
              max: { $max: "$walletBalance" },
            },
          },
        ]),
        User.collection.indexes(),
      ]);

    const kycDistribution = kycAgg.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {});

    const wallet = walletAgg[0] ?? { total: 0, avg: 0, max: 0 };

    return res.status(200).json({
      success: true,
      data: {
        totalUsers,
        blockedUsers,
        activeUsers: totalUsers - blockedUsers,
        usersLast24Hours: recentUsers,
        kycDistribution,
        walletStats: {
          totalWalletBalance: parseFloat((wallet.total ?? 0).toFixed(2)),
          avgWalletBalance: parseFloat((wallet.avg ?? 0).toFixed(2)),
          maxWalletBalance: parseFloat((wallet.max ?? 0).toFixed(2)),
        },
        indexes: indexes.map((idx) => ({
          name: idx.name,
          key: idx.key,
          unique: idx.unique ?? false,
        })),
      },
    });
  } catch (error) {
    console.error("❌ Stats Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// ============================================================
// GET /api/users/:email
// ============================================================
const getUserByEmail = async (req, res) => {
  try {
    const email = req.params.email?.toLowerCase().trim();

    if (!email) {
      return res
        .status(400)
        .json({ success: false, message: "Email is required" });
    }

    const user = await User.findOne({ email }).lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: `User with email "${email}" not found`,
      });
    }

    return res.status(200).json({ success: true, data: user });
  } catch (error) {
    console.error("❌ Get User Error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Internal server error" });
  }
};

// ============================================================
// DELETE /api/users/all  [dev only]
// ============================================================
const deleteAllUsers = async (_req, res) => {
  if (process.env.NODE_ENV === "production") {
    return res.status(403).json({
      success: false,
      message: "This endpoint is disabled in production",
    });
  }

  try {
    const result = await User.deleteMany({});
    return res.status(200).json({
      success: true,
      message: `Deleted ${result.deletedCount} users successfully`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export {
  bulkCreateUsers,
  bulkUpdateUsers,
  getAllUsers,
  getDatabaseStats,
  getUserByEmail,
  deleteAllUsers,
};
