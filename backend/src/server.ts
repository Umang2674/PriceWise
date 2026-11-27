import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { startPriceCollectionJob, stopPriceCollectionJob } from "./jobs/priceCollection.job.js";
import { startAlertCheckJob, stopAlertCheckJob } from "./jobs/alertCheck.job.js";

async function bootstrap(): Promise<void> {
  await connectDatabase();

  // Start background cron jobs (skip in test environment)
  if (env.NODE_ENV !== "test") {
    startPriceCollectionJob();
    startAlertCheckJob();
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[SERVER] PriceWise Backend running on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`[SERVER] Received ${signal}, shutting down gracefully...`);
    stopPriceCollectionJob();
    stopAlertCheckJob();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((err) => {
  console.error("[SERVER] Failed to start:", err);
  process.exit(1);
});
