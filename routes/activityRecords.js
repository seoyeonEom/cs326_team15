import { Router } from "express";
import * as controller from "../controllers/activityRecordsController.js";
import { asyncHandler } from "../asyncHandler.js";
import { requireLogin } from "../middleware/requireLogin.js";

const router = Router();

// Mount this AFTER the existing /activities router so /data and /breakdown win.
router.get("/:id/edit", requireLogin, asyncHandler(controller.edit));
router.get("/:id", requireLogin, asyncHandler(controller.show));
router.put("/:id", requireLogin, asyncHandler(controller.update));
router.delete("/:id", requireLogin, asyncHandler(controller.destroy));

export default router;
