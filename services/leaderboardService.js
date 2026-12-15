import {
  getLeaderboardRanks,
  updateLeaderboardOptIn,
} from "../repositories/userRepository.js";
import * as activitiesRepository from "../repositories/activitiesRepository.js";
import { calculateCarbonSavings } from "./activitiesService.js";
import { Ok, Err } from "../result.js";

const OPT_IN_VALUES = new Map([
  [true, true],
  ["true", true],
  [false, false],
  ["false", false],
]);

export const getLeaderboard = async () => {
  const users = await getLeaderboardRanks();

  if (!users) {
    return Err({
      status: 500,
      message: "Leaderboard: Unable to retrieve Users",
    });
  }

  const activities = await activitiesRepository.getAll();

  const scores = new Map(users.map((user) => [String(user._id), 0]));

  for (const activity of activities) {
    const ownerId = String(activity.ownerId);

    if (!scores.has(ownerId)) {
      continue;
    }

    const savings = calculateCarbonSavings(activity);

    if (!Number.isFinite(savings)) {
      continue;
    }

    scores.set(ownerId, scores.get(ownerId) + savings);
  }

  const rankList = users
    .map((user) => ({
      username: user.username,
      score: Number(scores.get(String(user._id)).toFixed(3)),
    }))
    .sort((a, b) => b.score - a.score || a.username.localeCompare(b.username))
    .slice(0, 10)
    .map((user, index) => ({
      rank: index + 1,
      ...user,
    }));

  return Ok(rankList);
};

export const setLeaderboardOptIn = async (actor, value) => {
  if (!actor?.id) {
    return Err({ status: 401, message: "Login required." });
  }

  if (!OPT_IN_VALUES.has(value)) {
    return Err({
      status: 400,
      message: "optInLeaderboard must be true or false.",
    });
  }

  const user = await updateLeaderboardOptIn(
    actor.id,
    OPT_IN_VALUES.get(value),
  );

  if (!user) {
    return Err({ status: 404, message: "User not found." });
  }

  return Ok({ optInLeaderboard: user.optInLeaderboard });
};
