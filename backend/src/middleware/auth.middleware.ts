import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User, Role } from "../models/index.js";
import { HttpError } from "../utils/httpError.js";

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: Role;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
  }
}

interface TokenPayload extends jwt.JwtPayload {
  sub: string;
  tv?: number;
}

/** The token only carries the user id and token version; role/name always come from the DB. */
export const signToken = (user: { id: string; tokenVersion?: number }): string =>
  jwt.sign({ tv: user.tokenVersion ?? 0 }, env.JWT_SECRET, {
    algorithm: "HS256",
    subject: user.id,
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });

const extractBearer = (req: Request): string | null => {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  return scheme?.toLowerCase() === "bearer" && token ? token : null;
};

/**
 * Verifies the JWT and re-loads the user from the database so that deleted
 * users, role changes and password changes (tokenVersion) take effect immediately.
 */
export const resolveUser = async (token: string): Promise<AuthUser | null> => {
  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as TokenPayload;
  } catch {
    return null;
  }
  if (!payload?.sub) return null;

  const user = await User.findOne({ id: payload.sub }, { id: 1, username: 1, email: 1, role: 1, tokenVersion: 1 }).lean();
  if (!user) return null;
  if ((payload.tv ?? 0) !== (user.tokenVersion ?? 0)) return null; // revoked
  return { id: user.id, username: user.username, email: user.email, role: user.role };
};

export const authenticate = async (req: Request, _res: Response, next: NextFunction) => {
  const token = extractBearer(req);
  if (!token) return next(HttpError.unauthorized("Access token is missing"));
  const user = await resolveUser(token);
  if (!user) return next(HttpError.unauthorized("Token is invalid or expired"));
  req.user = user;
  next();
};

/** Attaches req.user when a valid token is present; never rejects the request. */
export const optionalAuth = async (req: Request, _res: Response, next: NextFunction) => {
  const token = extractBearer(req);
  if (token) {
    const user = await resolveUser(token);
    if (user) req.user = user;
  }
  next();
};

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (req.user?.role !== "admin") return next(HttpError.forbidden("Admin access required"));
  next();
};

/** Narrowing helper for handlers mounted behind `authenticate`. */
export const currentUser = (req: Request): AuthUser => {
  if (!req.user) throw HttpError.unauthorized();
  return req.user;
};
