// src/app.js
import "dotenv/config";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { rateLimit } from "express-rate-limit";
import { connectDB } from "./config/database.js";
import userRoutes from "./routes/userRoutes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

// Connect to MongoDB first
connectDB();

const app = express();

// Security
app.use(helmet());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests — try again after 15 minutes",
  },
});
app.use("/api/", limiter);

// Body parsing — 100MB for bulk payloads
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: true, limit: "100mb" }));

// Logging
app.use(morgan(process.env.NODE_ENV === "development" ? "dev" : "combined"));

// Root
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    name: "Bulk User Management System",
    version: "1.0.0",
    status: "operational",
    endpoints: {
      health: "GET  /api/users/health",
      stats: "GET  /api/users/stats",
      getAll: "GET  /api/users",
      getOne: "GET  /api/users/:email",
      bulkCreate: "POST /api/users/bulk-create",
      bulkUpdate: "PUT  /api/users/bulk-update",
    },
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use("/api/users", userRoutes);

// 404 + Error handlers
app.use(notFoundHandler);
app.use(errorHandler);

// Start server
const PORT = parseInt(process.env.PORT ?? "5000", 10);

const server = app.listen(PORT, () => {
  console.log("=".repeat(60));
  console.log(`🚀  Server     : http://localhost:${PORT}`);
  console.log(`📖  Environment: ${process.env.NODE_ENV}`);
  console.log("=".repeat(60));
});

// Graceful shutdown
const shutdown = (signal) => {
  console.log(`\n⚠️  ${signal} — shutting down`);
  server.close(() => {
    console.log("✅  Server closed");
    process.exit(0);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  console.error("❌  Unhandled Rejection:", reason);
  server.close(() => process.exit(1));
});

export default app;
