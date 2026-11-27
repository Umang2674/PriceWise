import { User } from "@/types";
import { apiRequest } from "./api";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  name?: string;
  preferences?: {
    currency?: "INR" | "USD";
    categories?: string[];
    emailAlerts?: boolean;
  };
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export const authService = {
  async register(input: RegisterInput): Promise<User> {
    const res = await apiRequest<{ user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return res.data.user;
  },

  async login(input: LoginInput): Promise<User> {
    const res = await apiRequest<{ user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
    return res.data.user;
  },

  async logout(): Promise<void> {
    await apiRequest<null>("/auth/logout", {
      method: "POST",
    });
  },

  async me(): Promise<User> {
    const res = await apiRequest<{ user: User }>("/auth/me", {
      method: "GET",
    });
    return res.data.user;
  },

  async updateProfile(input: UpdateProfileInput): Promise<User> {
    const res = await apiRequest<{ user: User }>("/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    return res.data.user;
  },

  async changePassword(input: ChangePasswordInput): Promise<void> {
    await apiRequest<null>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  async forgotPassword(email: string): Promise<string> {
    const res = await apiRequest<null>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    return res.message || "If an account exists, a reset link has been sent.";
  },

  async resetPassword(token: string, newPassword: string): Promise<void> {
    await apiRequest<null>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, newPassword }),
    });
  },
};
