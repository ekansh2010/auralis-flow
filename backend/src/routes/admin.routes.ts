import { Router } from "express";
import { deleteUser, listUsers, overview, setRole } from "../controllers/admin.controller.js";
import { authenticate, requireAdmin } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { idParam } from "../validation/common.js";
import { roleSchema, userListQuery } from "../validation/admin.validation.js";
import { adminSync, adminSyncStatus } from "../controllers/sync.controller.js";
import { adminSyncSchema } from "../validation/sync.validation.js";

const router = Router();
router.use(authenticate, requireAdmin);

router.get("/overview", overview);
router.get("/users", validate(userListQuery, "query"), listUsers);
router.patch("/users/:id/role", validate(idParam, "params"), validate(roleSchema), setRole);
router.delete("/users/:id", validate(idParam, "params"), deleteUser);
router.get("/sync", adminSyncStatus);
router.post("/sync", validate(adminSyncSchema), adminSync);

export default router;
