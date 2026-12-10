import { jest } from "@jest/globals";

jest.unstable_mockModule("../repositories/userRepository.js", () => ({
  getLeaderboardRanks: jest.fn(),
  findById: jest.fn(),
}));

jest.unstable_mockModule("../repositories/activitiesRepository.js", () => ({
  getAll: jest.fn(),
}));

const userRepo = await import("../repositories/userRepository.js");

const activityRepo = await import("../repositories/activitiesRepository.js");

const { getLeaderboard } = await import("../services/leaderboardService.js");

const { calculateCarbonSavings } =
  await import("../services/activitiesService.js");

beforeEach(() => {
  jest.clearAllMocks();

  userRepo.getLeaderboardRanks.mockResolvedValue([
    { _id: "u1", username: "demo1" },
    { _id: "u2", username: "demo2" },
  ]);

  activityRepo.getAll.mockResolvedValue([]);
});

test.each([
  ["walking", 2],
  ["cycling", 2],
  ["bus", 1],
  ["car", 0],
])("calculates savings for %s", (method, expected) => {
  expect(
    calculateCarbonSavings({
      method,
      distance: 10,
      unit: "km",
    }),
  ).toBeCloseTo(expected);
});

test("converts miles to kilometers", () => {
  expect(
    calculateCarbonSavings({
      method: "walking",
      distance: 1,
      unit: "mi",
    }),
  ).toBeCloseTo(0.3218688);
});

test("ranks users by their own carbon savings", async () => {
  activityRepo.getAll.mockResolvedValue([
    {
      ownerId: "u1",
      method: "walking",
      distance: 2,
      unit: "km",
    },
    {
      ownerId: "u1",
      method: "bus",
      distance: 8,
      unit: "km",
    },
    {
      ownerId: "u2",
      method: "cycling",
      distance: 4,
      unit: "km",
    },
  ]);

  const result = await getLeaderboard();

  expect(result.value).toEqual([
    { rank: 1, username: "demo1", score: 1.2 },
    { rank: 2, username: "demo2", score: 0.8 },
  ]);
});

test("excludes unknown and non-participating owners", async () => {
  activityRepo.getAll.mockResolvedValue([
    {
      ownerId: "unknown",
      method: "walking",
      distance: 100,
      unit: "km",
    },
    {
      method: "cycling",
      distance: 100,
      unit: "km",
    },
  ]);

  const result = await getLeaderboard();

  expect(result.value.every((user) => user.score === 0)).toBe(true);
});

test("returns at most ten users", async () => {
  const users = Array.from({ length: 12 }, (_, i) => ({
    _id: `u${i}`,
    username: `user${i}`,
  }));

  userRepo.getLeaderboardRanks.mockResolvedValue(users);

  activityRepo.getAll.mockResolvedValue(
    users.map((user, i) => ({
      ownerId: user._id,
      method: "walking",
      distance: i + 1,
      unit: "km",
    })),
  );

  const result = await getLeaderboard();

  expect(result.value).toHaveLength(10);
  expect(result.value[0].username).toBe("user11");
});

test("recalculates scores when activities change", async () => {
  activityRepo.getAll.mockResolvedValue([
    {
      ownerId: "u1",
      method: "walking",
      distance: 10,
      unit: "km",
    },
  ]);

  expect((await getLeaderboard()).value[0].score).toBe(2);

  activityRepo.getAll.mockResolvedValue([
    {
      ownerId: "u1",
      method: "bus",
      distance: 10,
      unit: "km",
    },
  ]);

  expect((await getLeaderboard()).value[0].score).toBe(1);

  activityRepo.getAll.mockResolvedValue([]);

  expect((await getLeaderboard()).value[0].score).toBe(0);
});
