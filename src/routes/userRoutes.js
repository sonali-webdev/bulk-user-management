// src/routes/userRoutes.js
import { Router } from "express";
import {
  bulkCreateUsers,
  bulkUpdateUsers,
  getAllUsers,
  getDatabaseStats,
  getUserByEmail,
  deleteAllUsers,
} from "../controllers/userController.js";

const router = Router();

// Health
router.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "User API is operational",
    timestamp: new Date().toISOString(),
  });
});

// Stats — must be before /:email
router.get("/stats", getDatabaseStats);

// Bulk operations
router.post("/bulk-create", bulkCreateUsers);
router.put("/bulk-update", bulkUpdateUsers);

// Users
router.get("/", getAllUsers);
router.get("/:email", getUserByEmail);

// Dev only
router.delete("/all", deleteAllUsers);

export default router;
