import { jest, test, expect, describe } from "@jest/globals";
import { estimateElectricityEmissions } from "../services/carbonIntensityService.js";

describe("Carbon intensity service", () => {
  test("calculates emissions for 5 kWh", () => {
    const result = estimateElectricityEmissions(5);

    expect(result.ok).toBe(true);
    expect(result.value.emissionsKg).toBe(1);
    expect(result.value.carbonIntensity).toBe(200);
    expect(result.value.source).toBe("mock");
  });

  test("accepts zero electricity usage", () => {
    const result = estimateElectricityEmissions(0);

    expect(result.ok).toBe(true);
    expect(result.value.emissionsKg).toBe(0);
  });

  test("rejects negative usage", () => {
    const result = estimateElectricityEmissions(-5);

    expect(result.ok).toBe(false);
    expect(result.error.status).toBe(400);
  });

  test("rejects invalid input", () => {
    const result = estimateElectricityEmissions("five");

    expect(result.ok).toBe(false);
    expect(result.error.status).toBe(400);
  });
});
