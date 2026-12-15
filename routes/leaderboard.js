import { Router } from "express";
import * as leaderboardController from "../controllers/leaderboardController.js";
import { asyncHandler } from "../asyncHandler.js";
import { requireLogin } from "../middleware/requireLogin.js";

const router = Router();

router.post(
  "/participation",
  requireLogin,
  asyncHandler(leaderboardController.updateParticipation),
);

export default router;
