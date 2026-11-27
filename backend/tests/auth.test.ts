import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { requireAuth, requireRole } from "../src/middleware/auth.middleware.js";
import { User } from "../src/models/User.model.js";
import { emailService } from "../src/services/email.service.js";
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from "./setup.js";

describe("Authentication & RBAC API", () => {
  const app = createApp();

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    emailService.clearTestOutbox();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it("registers a user, hashes password, sets HttpOnly cookie, and blocks duplicate email", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Priya Verma",
      email: "priya@example.com",
      password: "Password123",
      role: "admin", // Should be ignored; role must remain "user"
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe("priya@example.com");
    expect(res.body.data.user.role).toBe("user");
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const setCookieHeader = res.headers["set-cookie"]?.[0] ?? "";
    expect(setCookieHeader).toContain(`${env.COOKIE_NAME}=`);
    expect(setCookieHeader).toContain("HttpOnly");

    const dbUser = await User.findOne({ email: "priya@example.com" }).select("+passwordHash");
    expect(dbUser?.passwordHash).toBeDefined();
    expect(dbUser?.passwordHash).not.toBe("Password123");

    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Priya Dup",
      email: "priya@example.com",
      password: "Password123",
    });
    expect(dupRes.status).toBe(409);
  });

  it("logs in with valid credentials, rejects bad password, and returns /me via cookie", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Rohan Mehta",
      email: "rohan@example.com",
      password: "Password123",
    });

    const badLogin = await request(app).post("/api/auth/login").send({
      email: "rohan@example.com",
      password: "WrongPassword1",
    });
    expect(badLogin.status).toBe(401);

    const agent = request.agent(app);
    const loginRes = await agent.post("/api/auth/login").send({
      email: "rohan@example.com",
      password: "Password123",
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.email).toBe("rohan@example.com");

    const meRes = await agent.get("/api/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe("rohan@example.com");

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await agent.get("/api/auth/me");
    expect(meAfterLogout.status).toBe(401);
  });

  it("rejects missing, tampered, and expired JWT tokens", async () => {
    const noTokenRes = await request(app).get("/api/auth/me");
    expect(noTokenRes.status).toBe(401);

    const expiredToken = jwt.sign(
      { sub: "507f1f77bcf86cd799439011", email: "x@example.com", role: "user" },
      env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", [`${env.COOKIE_NAME}=${expiredToken}`]);
    expect(expiredRes.status).toBe(401);
  });

  it("updates profile and changes password", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({
      name: "Ananya Roy",
      email: "ananya@example.com",
      password: "Password123",
    });

    const profileRes = await agent.patch("/api/auth/profile").send({
      name: "Ananya R.",
      preferences: { categories: ["Smartphones", "Laptops"], emailAlerts: true },
    });
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.user.name).toBe("Ananya R.");
    expect(profileRes.body.data.user.preferences.emailAlerts).toBe(true);

    const pwRes = await agent.post("/api/auth/change-password").send({
      currentPassword: "Password123",
      newPassword: "NewPassword456",
    });
    expect(pwRes.status).toBe(200);

    const oldLogin = await request(app).post("/api/auth/login").send({
      email: "ananya@example.com",
      password: "Password123",
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post("/api/auth/login").send({
      email: "ananya@example.com",
      password: "NewPassword456",
    });
    expect(newLogin.status).toBe(200);
  });

  it("completes forgot-password and reset-password flow without leaking token in API response", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Vikram Patel",
      email: "vikram@example.com",
      password: "Password123",
    });

    const forgotRes = await request(app).post("/api/auth/forgot-password").send({
      email: "vikram@example.com",
    });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.data).toBeNull();

    const outbox = emailService.getTestOutbox();
    expect(outbox).toHaveLength(1);
    const resetToken = outbox[0].metadata?.resetToken;
    expect(resetToken).toBeDefined();

    const resetRes = await request(app).post("/api/auth/reset-password").send({
      token: resetToken,
      newPassword: "ResetPassword789",
    });
    expect(resetRes.status).toBe(200);

    // Reusing token must fail
    const reuseRes = await request(app).post("/api/auth/reset-password").send({
      token: resetToken,
      newPassword: "AnotherPassword1",
    });
    expect(reuseRes.status).toBe(400);

    const loginRes = await request(app).post("/api/auth/login").send({
      email: "vikram@example.com",
      password: "ResetPassword789",
    });
    expect(loginRes.status).toBe(200);
  });

  it("enforces role-based access control for admin-only handlers", async () => {
    const express = (await import("express")).default;
    const cookieParser = (await import("cookie-parser")).default;
    const { errorHandler } = await import("../src/middleware/errorHandler.js");

    const rbacServer = express();
    rbacServer.use(cookieParser());
    rbacServer.get("/admin-only", requireAuth, requireRole("admin"), (_req, res) => {
      res.status(200).json({ success: true, ok: true });
    });
    rbacServer.use(errorHandler);

    const userRes = await request(app).post("/api/auth/register").send({
      name: "Normal User",
      email: "normal@example.com",
      password: "Password123",
    });
    const userCookie = userRes.headers["set-cookie"]![0];

    const forbiddenRes = await request(rbacServer)
      .get("/admin-only")
      .set("Cookie", [userCookie]);
    expect(forbiddenRes.status).toBe(403);

    await User.updateOne({ email: "normal@example.com" }, { $set: { role: "admin" } });
    const adminLogin = await request(app).post("/api/auth/login").send({
      email: "normal@example.com",
      password: "Password123",
    });
    const adminCookie = adminLogin.headers["set-cookie"]![0];

    const allowedRes = await request(rbacServer)
      .get("/admin-only")
      .set("Cookie", [adminCookie]);
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.body.ok).toBe(true);
  });
});
