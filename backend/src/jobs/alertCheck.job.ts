/**
 * Checks active target-price alerts against the latest stored listings.
 * The same price event cannot create a second notification because eventKey
 * is unique. A later, different price can notify again.
 */

import cron from "node-cron";
import { env } from "../config/env.js";
import { Notification, PriceAlert, RetailerListing, User } from "../models/index.js";
import { emailService } from "../services/email.service.js";

export interface AlertCheckStats {
  alertsChecked: number;
  alertsTriggered: number;
  notificationsCreated: number;
  errors: number;
}

export async function runAlertCheck(): Promise<AlertCheckStats> {
  const stats: AlertCheckStats = {
    alertsChecked: 0,
    alertsTriggered: 0,
    notificationsCreated: 0,
    errors: 0,
  };

  const alerts = await PriceAlert.find({ status: "active" }).lean();

  for (const alert of alerts) {
    stats.alertsChecked += 1;
    try {
      const listing = await RetailerListing.findOne({
        variantId: alert.variantId,
        currentPrice: { $ne: null, $lte: alert.targetPrice },
        availability: { $in: ["in_stock", "limited"] },
        matchStatus: { $ne: "rejected" },
      })
        .sort({ currentPrice: 1 })
        .lean();

      if (!listing || listing.currentPrice == null) continue;

      const eventKey = `alert:${alert._id}:price:${Math.round(listing.currentPrice * 100)}`;
      const existing = await Notification.exists({ eventKey });
      if (existing) continue;

      await Notification.create({
        userId: alert.userId,
        alertId: alert._id,
        variantId: alert.variantId,
        type: "target_reached",
        title: "Target price reached",
        message: `A tracked listing is now ₹${listing.currentPrice.toLocaleString("en-IN")}, which is at or below your target of ₹${alert.targetPrice.toLocaleString("en-IN")}.${listing.isSimulated ? " This observation is simulated demonstration data." : ""}`,
        eventKey,
        isRead: false,
      });

      await PriceAlert.findByIdAndUpdate(alert._id, {
        lastTriggeredAt: new Date(),
        lastTriggeredPrice: listing.currentPrice,
        lastTriggeredListingId: listing._id,
        status: "triggered",
      });

      stats.notificationsCreated += 1;
      stats.alertsTriggered += 1;

      if (alert.notifyEmail) {
        const user = await User.findById(alert.userId).select("email").lean();
        if (user?.email) {
          await emailService.sendPriceAlertEmail(
            user.email,
            "Target price reached",
            `Your PriceWise alert fired at ₹${listing.currentPrice}.`
          );
        }
      }
    } catch (err) {
      stats.errors += 1;
      console.error(`[alertCheck] alert ${alert._id} failed`, err);
    }
  }

  return stats;
}

let alertTask: cron.ScheduledTask | null = null;

export function startAlertCheckJob(): void {
  if (alertTask) return;
  const schedule = env.PRICE_ALERT_CRON_SCHEDULE;
  alertTask = cron.schedule(schedule, async () => {
    try {
      const stats = await runAlertCheck();
      console.log("[alertCheck] completed", stats);
    } catch (err) {
      console.error("[alertCheck] failed", err);
    }
  });
  console.log(`[alertCheck] scheduled "${schedule}"`);
}

export function stopAlertCheckJob(): void {
  alertTask?.stop();
  alertTask = null;
}
