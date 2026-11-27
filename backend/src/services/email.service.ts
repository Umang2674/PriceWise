import { env } from "../config/env.js";

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  metadata?: Record<string, string>;
  sentAt: Date;
}

class EmailService {
  private readonly outbox: OutgoingEmail[] = [];

  async sendPasswordResetEmail(to: string, resetToken: string): Promise<void> {
    const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    const email: OutgoingEmail = {
      to,
      subject: "PriceWise Password Reset Request",
      text: `Use the following link to reset your PriceWise password (valid for 15 minutes): ${resetUrl}`,
      metadata: { resetToken },
      sentAt: new Date(),
    };

    if (env.NODE_ENV === "test") {
      this.outbox.push(email);
      return;
    }

    // In development without SMTP configured, log a safe dev notice.
    // Production SMTP transport can be wired here via nodemailer when SMTP_HOST is set.
    console.log(`[MAIL] Password reset queued for ${to} -> ${resetUrl}`);
  }

  async sendPriceAlertEmail(to: string, title: string, message: string): Promise<void> {
    const email: OutgoingEmail = {
      to,
      subject: `PriceWise Alert: ${title}`,
      text: message,
      sentAt: new Date(),
    };

    if (env.NODE_ENV === "test") {
      this.outbox.push(email);
      return;
    }

    console.log(`[MAIL] Alert email queued for ${to}: ${title}`);
  }

  getTestOutbox(): OutgoingEmail[] {
    return [...this.outbox];
  }

  clearTestOutbox(): void {
    this.outbox.length = 0;
  }
}

export const emailService = new EmailService();
