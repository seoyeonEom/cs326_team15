import { Ok, Err } from "../result.js";
import * as goalsRepository from "../repositories/goalsRepository.js";
import * as activitiesRepository from "../repositories/activitiesRepository.js";
import { toGoalDto } from "../dtos/goalDto.js";
import * as userRepository from "../repositories/userRepository.js";

const isOwnerOrAdmin = async (goal, actorId) => {
  if (!actorId) return false;

  if (goal.ownerId?.toString() === String(actorId)) {
    return true;
  }

  const account = await userRepository.findById(actorId);
  return account?.role === "admin";
};

const METHODS = ["walking", "cycling", "bus", "car"];
const DAY_MS = 24 * 60 * 60 * 1000;
const EARLIEST_WEEK = "2000-01-01";
const LATEST_WEEK = "2100-12-31";

const isBlank = (value) => value == null || value === "";

const parseDate = (date) => {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return null;
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    return null;
  }
  return parsed;
};

const toDateString = (date) => date.toISOString().slice(0, 10);

const mondayOf = (date) =>
  new Date(date.getTime() - ((date.getUTCDay() + 6) % 7) * DAY_MS);

const addDays = (dateString, days) =>
  toDateString(new Date(parseDate(dateString).getTime() + days * DAY_MS));

const validateGoal = (data) => {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return Err({ status: 400, message: "A valid goal object is required." });
  }

  const { week, method, targetDays } = data;

  if (isBlank(week) || isBlank(method) || isBlank(targetDays)) {
    return Err({
      status: 400,
      message: "week, method, and targetDays are required.",
    });
  }

  const weekDate = parseDate(week);
  if (!weekDate) {
    return Err({
      status: 400,
      message: "week must be a valid date in YYYY-MM-DD format.",
    });
  }

  if (week < EARLIEST_WEEK || week > LATEST_WEEK) {
    return Err({
      status: 400,
      message: `week must be between ${EARLIEST_WEEK} and ${LATEST_WEEK}.`,
    });
  }

  if (typeof method !== "string" || !METHODS.includes(method)) {
    return Err({
      status: 400,
      message: "method must be walking, cycling, bus, or car.",
    });
  }

  const target = Number(targetDays);
  if (
    (typeof targetDays !== "number" && typeof targetDays !== "string") ||
    (typeof targetDays === "string" && !targetDays.trim()) ||
    !Number.isInteger(target) ||
    target < 1 ||
    target > 7
  ) {
    return Err({
      status: 400,
      message: "targetDays must be a whole number from 1 to 7.",
    });
  }

  return Ok({
    weekStart: toDateString(mondayOf(weekDate)),
    method,
    targetDays: target,
  });
};

const withProgress = (goal, activities) => {
  const weekEnd = addDays(goal.weekStart, 6);

  const days = new Set(
    activities
      .filter(
        (activity) =>
          goal.ownerId != null &&
          String(activity.ownerId) === String(goal.ownerId) &&
          activity.method === goal.method &&
          activity.date >= goal.weekStart &&
          activity.date <= weekEnd,
      )
      .map((activity) => activity.date),
  );

  return toGoalDto({
    ...goal,
    weekEnd,
    completedDays: days.size,
  });
};

export const listGoals = async (actor) => {
  if (!actor?.id) return [];

  const [goals, activities] = await Promise.all([
    goalsRepository.getByOwner(actor.id),
    activitiesRepository.getByOwner(actor.id),
  ]);

  return goals.map((goal) => withProgress(goal, activities));
};

export const getGoal = async (id, actor) => {
  if (!actor?.id) {
    return Err({
      status: 401,
      message: "Login required.",
    });
  }

  const goal = await goalsRepository.findById(id);

  if (!goal) {
    return Err({
      status: 404,
      message: "Goal not found.",
    });
  }

  if (!(await isOwnerOrAdmin(goal, actor.id))) {
    return Err({
      status: 403,
      message: "Permission denied.",
    });
  }

  const activities = goal.ownerId
    ? await activitiesRepository.getByOwner(goal.ownerId)
    : [];

  return Ok(withProgress(goal, activities));
};

export const createGoal = async (data, actor) => {
  const result = validateGoal(data);
  if (!result.ok) return result;

  if (!actor?.id) {
    return Err({ status: 401, message: "Login required." });
  }

  const { weekStart, method, targetDays } = result.value;
  const goals = await goalsRepository.getByOwner(actor.id);

  const duplicate = goals.some(
    (goal) => goal.weekStart === weekStart && goal.method === method,
  );
  if (duplicate) {
    return Err({
      status: 409,
      message: `You already have a ${method} goal for the week of ${weekStart}.`,
    });
  }

  let goal;

  try {
    goal = await goalsRepository.create({
      weekStart,
      method,
      targetDays,
      ownerId: actor.id,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return Err({
        status: 409,
        message: `You already have a ${method} goal for the week of ${weekStart}.`,
      });
    }
    throw error;
  }

  const activities = await activitiesRepository.getByOwner(actor.id);
  return Ok(withProgress(goal, activities));
};

export const deleteGoal = async (id, actor) => {
  if (!actor?.id) {
    return Err({
      status: 401,
      message: "Login required.",
    });
  }

  const goal = await goalsRepository.findById(id);

  if (!goal) {
    return Err({
      status: 404,
      message: "Goal not found.",
    });
  }

  if (!(await isOwnerOrAdmin(goal, actor.id))) {
    return Err({
      status: 403,
      message: "You do not have permission to delete this goal.",
    });
  }

  const deleted = await goalsRepository.removeById(id);

  if (!deleted) {
    return Err({
      status: 404,
      message: "Goal not found.",
    });
  }

  return Ok(null);
};

export const updateGoal = async (id, data, actor) => {
  if (!actor?.id) {
    return Err({
      status: 401,
      message: "Login required.",
    });
  }

  const goal = await goalsRepository.findById(id);

  if (!goal) {
    return Err({
      status: 404,
      message: "Goal not found.",
    });
  }

  if (!(await isOwnerOrAdmin(goal, actor.id))) {
    return Err({
      status: 403,
      message: "You do not have permission to update this goal.",
    });
  }

  const result = validateGoal(data);
  if (!result.ok) return result;

  const { weekStart, method, targetDays } = result.value;

  const goals = goal.ownerId
    ? await goalsRepository.getByOwner(goal.ownerId)
    : await goalsRepository.getAll();

  const duplicate = goals.some(
    (other) =>
      String(other._id) !== String(goal._id) &&
      String(other.ownerId) === String(goal.ownerId) &&
      other.weekStart === weekStart &&
      other.method === method,
  );

  if (duplicate) {
    return Err({
      status: 409,
      message: `A ${method} goal already exists for the week of ${weekStart}.`,
    });
  }

  let updated;

  try {
    updated = await goalsRepository.updateById(id, {
      weekStart,
      method,
      targetDays,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return Err({
        status: 409,
        message: "A goal already exists for this week and method.",
      });
    }

    throw error;
  }

  if (!updated) {
    return Err({
      status: 404,
      message: "Goal not found.",
    });
  }

  const activities = updated.ownerId
    ? await activitiesRepository.getByOwner(updated.ownerId)
    : [];

  return Ok(withProgress(updated, activities));
};
