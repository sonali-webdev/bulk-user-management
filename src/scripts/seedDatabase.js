// scripts/seedDatabase.js
import "dotenv/config";
import mongoose from "mongoose";
import { User } from "../src/models/User.js";
import { generateUsers } from "../src/utils/generateUsers.js";

const TOTAL = 5000;
const BATCH = 1000;

const seed = async () => {
  console.log("=".repeat(60));
  console.log("🌱  Database Seeder");
  console.log(`📊  Target : ${TOTAL} users`);
  console.log(`📦  Batch  : ${BATCH}`);
  console.log("=".repeat(60));

  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅  Connected to MongoDB\n");

  const existing = await User.countDocuments();
  if (existing > 0) {
    await User.deleteMany({});
    console.log(`🗑️   Cleared ${existing} existing records`);
  }

  console.log("⚙️   Generating users...");
  const allUsers = generateUsers(TOTAL);
  console.log(`✅  Generated ${allUsers.length} unique users\n`);

  const start = Date.now();
  let inserted = 0;
  const batches = Math.ceil(allUsers.length / BATCH);

  for (let b = 0; b < batches; b++) {
    const slice = allUsers.slice(b * BATCH, (b + 1) * BATCH);

    try {
      const res = await User.insertMany(slice, {
        ordered: false,
        rawResult: true,
      });
      inserted += res.insertedCount;
      console.log(
        `  ✅  Batch ${b + 1}/${batches}: inserted ${res.insertedCount}/${slice.length}`,
      );
    } catch (err) {
      if (err.name === "MongoBulkWriteError") {
        const n = err.result?.insertedCount ?? 0;
        inserted += n;
        console.warn(
          `  ⚠️   Batch ${b + 1}/${batches}: inserted ${n}/${slice.length}`,
        );
      } else {
        throw err;
      }
    }
  }

  const elapsed = ((Date.now() - start) / 1000).toFixed(2);

  const indexes = await User.collection.indexes();
  console.log("\n📑  Indexes created:");
  indexes.forEach((idx) =>
    console.log(
      `    • ${idx.name}: ${JSON.stringify(idx.key)}${idx.unique ? " [UNIQUE]" : ""}`,
    ),
  );

  console.log("\n" + "=".repeat(60));
  console.log("✅  Seeding complete!");
  console.log(`📊  Inserted : ${inserted}`);
  console.log(`⏱️   Time     : ${elapsed}s`);
  console.log(
    `📈  Rate     : ${(inserted / parseFloat(elapsed)).toFixed(0)} users/sec`,
  );
  console.log("=".repeat(60));

  await mongoose.disconnect();
  process.exit(0);
};

seed().catch((err) => {
  console.error("❌  Seed failed:", err.message);
  process.exit(1);
});
