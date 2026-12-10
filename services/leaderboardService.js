import { getLeaderboardRanks } from "../repositories/userRepository.js";
import * as activitiesRepository from "../repositories/activitiesRepository.js";
import { calculateCarbonSavings } from "./activitiesService.js";
import { Ok, Err } from "../result.js";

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
