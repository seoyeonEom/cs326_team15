import { Router } from "express";
import * as goalsController from "../controllers/goalsController.js";
import { asyncHandler } from "../asyncHandler.js";
import { requireLogin } from "../middleware/requireLogin.js";

const router = Router();

router.use(requireLogin);

router.get("/", asyncHandler(goalsController.index));
router.get("/data", asyncHandler(goalsController.list));
router.get("/:id/edit", asyncHandler(goalsController.edit));
router.get("/:id", asyncHandler(goalsController.show));

router.post("/", asyncHandler(goalsController.create));
router.put("/:id", asyncHandler(goalsController.update));
router.delete("/:id", asyncHandler(goalsController.destroy));

export default router;
