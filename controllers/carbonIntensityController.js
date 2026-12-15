import { estimateElectricityEmissions } from "../services/carbonIntensityService.js";

export const estimateEmissions = (req, res) => {
  const result = estimateElectricityEmissions(req.body?.usageKwh);

  if (!result.ok) {
    return res.status(result.error.status).json({
      error: result.error.message,
    });
  }

  return res.status(200).json(result.value);
};
