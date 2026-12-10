import * as activitiesRepository from "../repositories/activitiesRepository.js";
import * as goalsRepository from "../repositories/goalsRepository.js";
import * as userRepository from "../repositories/userRepository.js";
import { toActivityDto } from "../dtos/activityDto.js";

export const getAdminRecords = async (userId, users) => {
  if (!userId) {
    return {
      selectedUserId: "",
      activities: [],
      goals: [],
    };
  }

  const [activities, goals] = await Promise.all([
    userId === "all"
      ? activitiesRepository.getAll()
      : activitiesRepository.getByOwner(userId),

    userId === "all"
      ? goalsRepository.getAll()
      : goalsRepository.getByOwner(userId),
  ]);

  const usernames = new Map(
    users.map((user) => [String(user._id), user.username]),
  );

  const getOwnerName = (record) =>
    usernames.get(String(record.ownerId)) ?? "Unknown user";

  return {
    selectedUserId: userId,

    activities: activities.map((activity) => ({
      ...toActivityDto(activity),
      ownerName: getOwnerName(activity),
    })),

    goals: goals.map((goal) => ({
      id: String(goal._id),
      weekStart: goal.weekStart,
      method: goal.method,
      targetDays: goal.targetDays,
      ownerName: getOwnerName(goal),
    })),
  };
};

export const getAdminData = async (userId) => {
  const [users, activityCount, goalCount] = await Promise.all([
    userRepository.getAllUsers(),
    activitiesRepository.countAll(),
    goalsRepository.countAll(),
  ]);

  const selectedUserId = userId ?? String(users[0]?._id ?? "");

  const validUser =
    selectedUserId === "" ||
    selectedUserId === "all" ||
    users.some((user) => String(user._id) === selectedUserId);

  if (!validUser) {
    return null;
  }

  const records = await getAdminRecords(selectedUserId, users);

  return {
    users,
    userCount: users.length,
    activityCount,
    goalCount,
    ...records,
  };
};
