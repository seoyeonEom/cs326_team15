import { Ok, Err } from "../result.js";
import * as activitiesRepository from "../repositories/activitiesRepository.js";
import * as userRepository from "../repositories/userRepository.js";
import { toActivityDto } from "../dtos/activityDto.js";

const EMISSION_FACTORS = {
  walking: 0,
  cycling: 0,
  bus: 0.1,
  car: 0.2,
};

const KM_PER_MILE = 1.609344;
const MAX_DISTANCE_KM = 1000;
const EARLIEST_DATE = "2000-01-01";
const DAY_MS = 24 * 60 * 60 * 1000;

const latestDate = () =>
  new Date(Date.now() + DAY_MS).toISOString().slice(0, 10);

export const calculateCarbonSavings = (activity) => {
  const distanceKm =
    activity.unit === "mi"
      ? activity.distance * KM_PER_MILE
      : activity.distance;

  const carEmissions = distanceKm * EMISSION_FACTORS.car;

  const actualEmissions = distanceKm * EMISSION_FACTORS[activity.method];

  return Math.max(0, carEmissions - actualEmissions);
};

const withEmissions = ({ date, method, distance, unit }) => {
  const distanceKm = unit === "mi" ? distance * KM_PER_MILE : distance;

  return {
    date,
    method,
    distance,
    unit,
    emissions: Number((distanceKm * EMISSION_FACTORS[method]).toFixed(3)),
  };
};

const isOwnerOrAdmin = async (activity, actorId) => {
  if (!actorId) return false;

  if (activity.ownerId?.toString() === String(actorId)) {
    return true;
  }

  const account = await userRepository.findById(actorId);
  return account?.role === "admin";
};

export const getActivityForEdit = async (id, actor) => {
  const existing = await activitiesRepository.findById(id);
  if (!existing)
    return Err({ status: 404, message: "Activity entry not found" });
  if (!(await isOwnerOrAdmin(existing, actor.id))) {
    return Err({
      status: 403,
      message: "You do not have permission to modify this Activity entry.",
    });
  }
  return Ok(toActivityDto(existing));
};

const validDate = (date) => {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
};

const validateActivity = (data) => {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return Err({
      status: 400,
      message: "A valid activity object is required.",
    });
  }

  const { date, method, distance, unit } = data;

  if (
    date == null ||
    method == null ||
    distance == null ||
    unit == null ||
    date === "" ||
    method === "" ||
    distance === "" ||
    unit === ""
  ) {
    return Err({
      status: 400,
      message: "date, method, distance, and unit are required.",
    });
  }

  if (!validDate(date)) {
    return Err({
      status: 400,
      message: "date must be a valid date in YYYY-MM-DD format.",
    });
  }

  if (date < EARLIEST_DATE || date > latestDate()) {
    return Err({
      status: 400,
      message: `date must be between ${EARLIEST_DATE} and today.`,
    });
  }

  if (typeof method !== "string" || !Object.hasOwn(EMISSION_FACTORS, method)) {
    return Err({
      status: 400,
      message: "method must be walking, cycling, bus, or car.",
    });
  }

  if (unit !== "km" && unit !== "mi") {
    return Err({ status: 400, message: "unit must be km or mi." });
  }

  if (
    (typeof distance !== "number" && typeof distance !== "string") ||
    (typeof distance === "string" && !distance.trim()) ||
    !Number.isFinite(Number(distance)) ||
    Number(distance) <= 0
  ) {
    return Err({ status: 400, message: "distance must be a positive number." });
  }

  const distanceKm =
    unit === "mi" ? Number(distance) * KM_PER_MILE : Number(distance);

  if (distanceKm > MAX_DISTANCE_KM) {
    return Err({
      status: 400,
      message: `distance must be at most ${MAX_DISTANCE_KM} km (${Math.floor(MAX_DISTANCE_KM / KM_PER_MILE)} mi).`,
    });
  }

  return Ok({ date, method, distance: Number(distance), unit });
};

export const listActivities = async (actor) => {
  if (!actor?.id) return [];
  const activities = await activitiesRepository.getByOwner(actor.id);
  return activities.map(toActivityDto);
};

// Sprint 2's breakdown, rebuilt on the per-record repository.
// An empty method ("All transportation") means no filter.
export const getEmissionsBreakdown = async (method, actor) => {
  const filter = method === undefined || method === "" ? null : method;

  if (
    filter !== null &&
    (typeof filter !== "string" || !Object.hasOwn(EMISSION_FACTORS, filter))
  ) {
    return Err({ status: 400, message: "Invalid transportation method." });
  }

  const records = actor?.id
    ? await activitiesRepository.getByOwner(actor.id)
    : [];

  const activities = records
    .filter((activity) => filter === null || activity.method === filter)
    .map(toActivityDto);

  const totalEmissions = activities.reduce(
    (total, activity) => total + activity.emissions,
    0,
  );

  return Ok({
    activities,
    totalEmissions: Number(totalEmissions.toFixed(3)),
    activityCount: activities.length,
  });
};

export const getActivity = async (id, actor) => {
  if (!actor?.id) {
    return Err({ status: 401, message: "Login required." });
  }

  const activity = await activitiesRepository.findById(id);

  if (!activity) {
    return Err({ status: 404, message: "Activity not found." });
  }

  if (!(await isOwnerOrAdmin(activity, actor.id))) {
    return Err({
      status: 403,
      message: "Permission denied.",
    });
  }

  return Ok(toActivityDto(activity));
};

export const createActivity = async (data, actor) => {
  const result = validateActivity(data);
  if (!result.ok) return result;
  if (!actor?.id) {
    return Err({ status: 401, message: "Login required." });
  }
  const saved = await activitiesRepository.create({
    ...withEmissions(result.value),
    ownerId: actor.id,
  });
  return Ok(toActivityDto(saved));
};

export const updateActivity = async (id, data, actor) => {
  const existing = await activitiesRepository.findById(id);
  if (!existing) return Err({ status: 404, message: "Activity not found." });

  if (!actor?.id) {
    return Err({ status: 401, message: "Login required." });
  }

  if (!(await isOwnerOrAdmin(existing, actor.id))) {
    return Err({
      status: 403,
      message: "You do not have permission to modify this entry",
    });
  }

  const result = validateActivity(data);
  if (!result.ok) return result;

  const updated = await activitiesRepository.updateById(
    id,
    withEmissions(result.value),
  );
  if (!updated) return Err({ status: 404, message: "Activity not found." });
  return Ok(toActivityDto(updated));
};

export const deleteActivity = async (id, actor) => {
  const existing = await activitiesRepository.findById(id);

  if (!existing) {
    return Err({ status: 404, message: "Activity not found." });
  }

  if (!actor?.id) {
    return Err({ status: 401, message: "Login required." });
  }

  if (!(await isOwnerOrAdmin(existing, actor.id))) {
    return Err({
      status: 403,
      message: "You do not have permission to delete this entry",
    });
  }

  const deleted = await activitiesRepository.removeById(id);

  if (!deleted) {
    return Err({ status: 404, message: "Activity not found." });
  }

  return Ok(null);
};
