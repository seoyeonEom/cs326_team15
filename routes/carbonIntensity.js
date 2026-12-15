import { Router } from "express";
import { estimateEmissions } from "../controllers/carbonIntensityController.js";

const router = Router();

router.post("/estimate", estimateEmissions);

export default router;
