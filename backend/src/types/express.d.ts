import { UserRole } from "../models/User.model.js";

export interface AuthUserContext {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserContext;
    }
  }
}
