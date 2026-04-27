// src/config/database.js
import mongoose from "mongoose";

const connectDB = async () => {
  try {
    // Log which URI we are connecting to
    const uri = process.env.MONGODB_URI;

    if (!uri) {
      throw new Error("MONGODB_URI is not defined in .env file");
    }

    console.log("🔄  Connecting to MongoDB...");

    const conn = await mongoose.connect(uri, {
      maxPoolSize: 20,
      minPoolSize: 5,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 60000,
      connectTimeoutMS: 10000,
    });

    console.log("=".repeat(60));
    console.log(`✅  MongoDB Connected`);
    console.log(`📦  Host     : ${conn.connection.host}`);
    console.log(`🗄️   Database : ${conn.connection.name}`);
    console.log(`🔌  Port     : ${conn.connection.port}`);

    // Warn if connected to wrong database
    if (conn.connection.name === "test") {
      console.warn("⚠️  WARNING: Connected to 'test' database!");
      console.warn("⚠️  Add database name to MONGODB_URI in .env");
      console.warn(
        "⚠️  Example: mongodb://localhost:27017/bulk_user_management",
      );
    } else {
      console.log(`✅  Correct database: ${conn.connection.name}`);
    }

    console.log("=".repeat(60));

    mongoose.connection.on("disconnected", () => {
      console.warn("⚠️  MongoDB disconnected");
    });

    mongoose.connection.on("error", (err) => {
      console.error("❌  MongoDB error:", err.message);
    });
  } catch (error) {
    console.error("❌  MongoDB Connection Failed:", error.message);
    process.exit(1);
  }
};

export { connectDB };
