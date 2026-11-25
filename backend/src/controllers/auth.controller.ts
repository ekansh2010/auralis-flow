import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { Like, Play, Playlist, User } from "../models/index.js";
import { currentUser, signToken } from "../middleware/auth.middleware.js";
import { toPublicUser } from "../services/serializers.js";
import { HttpError } from "../utils/httpError.js";
import { BCRYPT_ROUNDS, CASE_INSENSITIVE, generateId } from "../utils/helpers.js";

// Pre-computed hash used to equalise timing when the email does not exist.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", BCRYPT_ROUNDS);

export const register = async (req: Request, res: Response) => {
  const { username, email, password } = req.body as { username: string; email: string; password: string };

  if (await User.exists({ email }).collation(CASE_INSENSITIVE)) throw HttpError.conflict("Email is already registered");
  if (await User.exists({ username }).collation(CASE_INSENSITIVE)) throw HttpError.conflict("Username is already taken");

  const user = await User.create({
    id: generateId("u"),
    username,
    email,
    passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    role: "user",
  });
  res.status(201).json({ token: signToken(user), user: toPublicUser(user) });
};

export const login = async (req: Request, res: Response) => {
  const { email, password } = req.body as { email: string; password: string };
  const user = await User.findOne({ email }).collation(CASE_INSENSITIVE);
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw HttpError.unauthorized("Invalid email or password");
  res.json({ token: signToken(user), user: toPublicUser(user) });
};

export const me = async (req: Request, res: Response) => {
  const user = await User.findOne({ id: currentUser(req).id }).lean();
  if (!user) throw HttpError.notFound("User not found");
  res.json(toPublicUser(user));
};

export const updateMe = async (req: Request, res: Response) => {
  const { username, theme } = req.body as { username?: string; theme?: string };
  const user = await User.findOne({ id: currentUser(req).id });
  if (!user) throw HttpError.notFound("User not found");

  if (username && username.toLowerCase() !== user.username.toLowerCase()) {
    if (await User.exists({ username, id: { $ne: user.id } }).collation(CASE_INSENSITIVE)) {
      throw HttpError.conflict("Username is already taken");
    }
  }
  if (username) user.username = username;
  if (theme) user.set("theme", theme);
  await user.save();
  res.json(toPublicUser(user));
};

/** Changing the password revokes every other session (tokenVersion bump) and returns a fresh token. */
export const changePassword = async (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
  const user = await User.findOne({ id: currentUser(req).id });
  if (!user) throw HttpError.notFound("User not found");
  // 400, not 401: the session itself is valid, and the client treats any 401 as "signed out".
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw HttpError.badRequest("Current password is incorrect");

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  res.json({ token: signToken(user), user: toPublicUser(user) });
};

/** Signs the user out everywhere by invalidating all issued tokens. */
export const logoutAll = async (req: Request, res: Response) => {
  await User.updateOne({ id: currentUser(req).id }, { $inc: { tokenVersion: 1 } });
  res.status(204).end();
};

/** Permanently deletes the caller's account and personal data (likes, history, own playlists). */
export const deleteMe = async (req: Request, res: Response) => {
  const { id, role } = currentUser(req);
  if (role === "admin" && (await User.countDocuments({ role: "admin" })) <= 1) {
    throw HttpError.conflict("The last remaining admin cannot delete their account");
  }
  await Promise.all([
    User.deleteOne({ id }),
    Like.deleteMany({ userId: id }),
    Play.deleteMany({ userId: id }),
    Playlist.deleteMany({ ownerId: id }),
  ]);
  res.status(204).end();
};
