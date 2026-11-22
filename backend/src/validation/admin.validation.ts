import { z } from "zod";
import { paginationQuery } from "./common.js";

export const userListQuery = paginationQuery.extend({
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const roleSchema = z.object({ role: z.enum(["user", "admin"]) }).strict();
