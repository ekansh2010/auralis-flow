import { Router } from "express";
import { changePassword, deleteMe, login, logoutAll, me, register, updateMe } from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { authLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { changePasswordSchema, loginSchema, registerSchema, updateProfileSchema } from "../validation/auth.validation.js";

const router = Router();

router.post("/register", authLimiter, validate(registerSchema), register);
router.post("/login", authLimiter, validate(loginSchema), login);
router.get("/me", authenticate, me);
router.patch("/me", authenticate, validate(updateProfileSchema), updateMe);
router.delete("/me", authenticate, deleteMe);
router.post("/change-password", authLimiter, authenticate, validate(changePasswordSchema), changePassword);
router.post("/logout-all", authenticate, logoutAll);

export default router;
