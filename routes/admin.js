import { Router } from "express";
import { asyncHandler } from "../asyncHandler.js";
import { requireLogin } from "../middleware/requireLogin.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import * as adminController from "../controllers/adminController.js";

const router = Router();

router.get(
  "/",
  requireLogin,
  requireAdmin,
  asyncHandler(adminController.index),
);

router.get(
  "/records",
  requireLogin,
  requireAdmin,
  asyncHandler(adminController.records),
);

export default router;
