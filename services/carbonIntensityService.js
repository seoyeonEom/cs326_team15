import { Ok, Err } from "../result.js";

// Mock value for demonstration, not live grid data.
// A real carbon-intensity API can replace this later.
const MOCK_CARBON_INTENSITY = 200; // gCO2 per kWh

export const estimateElectricityEmissions = (usageKwh) => {
  if (
    typeof usageKwh !== "number" ||
    !Number.isFinite(usageKwh) ||
    usageKwh < 0
  ) {
    return Err({
      status: 400,
      message: "Electricity usage must be a non-negative number.",
    });
  }

  const emissionsGrams = usageKwh * MOCK_CARBON_INTENSITY;

  return Ok({
    usageKwh,
    carbonIntensity: MOCK_CARBON_INTENSITY,
    emissionsKg: Number((emissionsGrams / 1000).toFixed(3)),
    source: "mock",
  });
};
