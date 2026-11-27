import fs from "node:fs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { syncAllIndexes } from "../src/models/index.js";

let mongoServer: MongoMemoryServer | null = null;

const SYSTEM_MONGOD_PATHS = [
  "C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe",
  "C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe",
];

export async function setupTestDatabase(): Promise<void> {
  const existingBinary = SYSTEM_MONGOD_PATHS.find((p) => fs.existsSync(p));

  mongoServer = await MongoMemoryServer.create(
    existingBinary ? { binary: { systemBinary: existingBinary } } : undefined
  );
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
  await syncAllIndexes();
}

export async function clearTestDatabase(): Promise<void> {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function teardownTestDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}
