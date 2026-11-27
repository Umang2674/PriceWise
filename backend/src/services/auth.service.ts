import bcrypt from "bcryptjs";
import { IUser, User } from "../models/User.model.js";
import { ApiError } from "../utils/apiError.js";
import { generateResetToken, hashResetToken, signAuthToken } from "../utils/jwt.js";
import { emailService } from "./email.service.js";

const BCRYPT_SALT_ROUNDS = 10;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

export interface SafeUserDto {
  id: string;
  name: string;
  email: string;
  role: IUser["role"];
  preferences: IUser["preferences"];
  isActive: boolean;
  createdAt: Date;
}

export function serializeUser(user: IUser): SafeUserDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    preferences: user.preferences,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: SafeUserDto; token: string }> {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw ApiError.conflict("An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
    role: "user", // Always enforce default role on public registration
  });

  const token = signAuthToken({
    sub: user._id.toString(),
    email: user.email,
    role: user.role,
  });

  return { user: serializeUser(user), token };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: SafeUserDto; token: string }> {
  const user = await User.findOne({ email: input.email }).select("+passwordHash");
  if (!user) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  if (!user.isActive) {
    throw ApiError.forbidden("This account has been deactivated");
  }

  const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordMatches) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  const token = signAuthToken({
    sub: user._id.toString(),
    email: user.email,
    role: user.role,
  });

  return { user: serializeUser(user), token };
}

export async function getCurrentUser(userId: string): Promise<SafeUserDto> {
  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.unauthorized("User account not found");
  }
  if (!user.isActive) {
    throw ApiError.forbidden("This account has been deactivated");
  }
  return serializeUser(user);
}

export async function updateProfile(
  userId: string,
  updates: {
    name?: string;
    preferences?: {
      currency?: string;
      categories?: string[];
      emailAlerts?: boolean;
    };
  }
): Promise<SafeUserDto> {
  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.notFound("User account not found");
  }

  if (updates.name !== undefined) {
    user.name = updates.name;
  }

  if (updates.preferences) {
    if (updates.preferences.currency !== undefined) {
      user.preferences.currency = updates.preferences.currency;
    }
    if (updates.preferences.categories !== undefined) {
      user.preferences.categories = updates.preferences.categories;
    }
    if (updates.preferences.emailAlerts !== undefined) {
      user.preferences.emailAlerts = updates.preferences.emailAlerts;
    }
  }

  await user.save();
  return serializeUser(user);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const user = await User.findById(userId).select("+passwordHash");
  if (!user) {
    throw ApiError.notFound("User account not found");
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw ApiError.unauthorized("Current password is incorrect");
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
  await user.save();
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await User.findOne({ email });
  // Always succeed silently if email is unknown to prevent account enumeration
  if (!user || !user.isActive) {
    return;
  }

  const { rawToken, tokenHash } = generateResetToken();
  user.resetPasswordTokenHash = tokenHash;
  user.resetPasswordExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  await user.save();

  await emailService.sendPasswordResetEmail(user.email, rawToken);
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const tokenHash = hashResetToken(token);
  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select("+passwordHash +resetPasswordTokenHash");

  if (!user) {
    throw ApiError.badRequest("Reset token is invalid or has expired");
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpiresAt = undefined;
  await user.save();
}
