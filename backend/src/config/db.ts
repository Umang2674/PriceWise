import mongoose from "mongoose";
import { env } from "./env.js";

let isListenersAttached = false;

function attachConnectionListeners(): void {
  if (isListenersAttached) return;
  isListenersAttached = true;

  mongoose.connection.on("connected", () => {
    if (env.NODE_ENV !== "test") {
      console.log("[DB] MongoDB connected");
    }
  });

  mongoose.connection.on("error", (err) => {
    console.error("[DB] MongoDB connection error:", err.message);
  });

  mongoose.connection.on("disconnected", () => {
    if (env.NODE_ENV !== "test") {
      console.warn("[DB] MongoDB disconnected");
    }
  });
}

export async function connectDatabase(uri: string = env.MONGODB_URI): Promise<typeof mongoose> {
  attachConnectionListeners();
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  return mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 10,
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus(): {
  readyState: number;
  status: "disconnected" | "connected" | "connecting" | "disconnecting";
} {
  const states: Record<number, "disconnected" | "connected" | "connecting" | "disconnecting"> = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  const readyState = mongoose.connection.readyState;
  return {
    readyState,
    status: states[readyState] ?? "disconnected",
  };
}
