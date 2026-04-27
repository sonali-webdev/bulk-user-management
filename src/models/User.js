// src/models/User.js
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      minlength: [3, "Full name must be at least 3 characters"],
      maxlength: [100, "Full name cannot exceed 100 characters"],
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
      unique: true,
      match: [
        /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
        "Please provide a valid email address",
      ],
    },

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      unique: true,
      trim: true,
      match: [
        /^[0-9]{7,15}$/,
        "Phone must contain only numeric digits (7-15 digits)",
      ],
    },

    walletBalance: {
      type: Number,
      default: 0,
      min: [0, "Wallet balance cannot be negative"],
    },

    isBlocked: {
      type: Boolean,
      default: false,
    },

    kycStatus: {
      type: String,
      enum: {
        values: ["Pending", "Approved", "Rejected"],
        message: "KYC status must be Pending, Approved, or Rejected",
      },
      default: "Pending",
    },

    deviceInfo: {
      ipAddress: {
        type: String,
        default: null,
      },
      deviceType: {
        type: String,
        enum: {
          values: ["Mobile", "Desktop", null],
          message: "Device type must be Mobile or Desktop",
        },
        default: null,
      },
      os: {
        type: String,
        enum: {
          values: ["Android", "iOS", "Windows", "macOS", null],
          message: "OS must be Android, iOS, Windows, or macOS",
        },
        default: null,
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  },
);

// ── Indexes ───────────────────────────────────────────────────
userSchema.index({ createdAt: -1 });
userSchema.index({ isBlocked: 1 });
userSchema.index({ kycStatus: 1 });
userSchema.index(
  { isBlocked: 1, kycStatus: 1, createdAt: -1 },
  { name: "admin_dashboard_compound" },
);

const User = mongoose.model("User", userSchema);

export { User };
