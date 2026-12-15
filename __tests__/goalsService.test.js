import { jest } from "@jest/globals";

jest.unstable_mockModule("../repositories/goalsRepository.js", () => ({
  isValidId: jest.fn(() => true),
  getAll: jest.fn(),
  getByOwner: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  removeById: jest.fn(),
}));

jest.unstable_mockModule("../repositories/activitiesRepository.js", () => ({
  getAll: jest.fn(),
  getByOwner: jest.fn(),
}));

jest.unstable_mockModule("../repositories/userRepository.js", () => ({
  findById: jest.fn(),
}));

const goalsRepo = await import("../repositories/goalsRepository.js");
const activitiesRepo = await import("../repositories/activitiesRepository.js");
const userRepo = await import("../repositories/userRepository.js");
const service = await import("../services/goalsService.js");

const actor = { id: "user-1" };
const otherUser = { id: "user-2" };
const admin = { id: "admin-1" };

const valid = {
  week: "2026-10-21",
  method: "cycling",
  targetDays: 3,
};

const stored = {
  _id: "g1",
  weekStart: "2026-10-19",
  method: "cycling",
  targetDays: 3,
  ownerId: actor.id,
};

beforeEach(() => {
  jest.resetAllMocks();

  goalsRepo.isValidId.mockReturnValue(true);

  goalsRepo.getAll.mockResolvedValue([]);
  goalsRepo.getByOwner.mockResolvedValue([]);
  goalsRepo.findById.mockResolvedValue(null);

  activitiesRepo.getAll.mockResolvedValue([]);
  activitiesRepo.getByOwner.mockResolvedValue([]);

  goalsRepo.create.mockImplementation(async (data) => ({
    _id: "g1",
    ...data,
  }));

  goalsRepo.updateById.mockImplementation(async (id, data) => ({
    ...stored,
    _id: id,
    ...data,
  }));

  goalsRepo.removeById.mockResolvedValue(stored);

  userRepo.findById.mockResolvedValue({
    role: "member",
  });
});

// Goal creation and validation

test("createGoal rejects a non-object payload", async () => {
  const result = await service.createGoal(null, actor);

  expect(result.ok).toBe(false);
  expect(result.error.status).toBe(400);
  expect(goalsRepo.create).not.toHaveBeenCalled();
});

test.each(["week", "method", "targetDays"])(
  "createGoal rejects a missing %s",
  async (field) => {
    const input = { ...valid };
    delete input[field];

    const result = await service.createGoal(input, actor);

    expect(result.ok).toBe(false);
    expect(result.error.status).toBe(400);
    expect(goalsRepo.create).not.toHaveBeenCalled();
  },
);

test.each(["2026-02-30", "2026/10/21", "invalid"])(
  "createGoal rejects invalid week %s",
  async (week) => {
    const result = await service.createGoal({ ...valid, week }, actor);

    expect(result.error.status).toBe(400);
    expect(goalsRepo.create).not.toHaveBeenCalled();
  },
);

test("createGoal rejects an unsupported method", async () => {
  const result = await service.createGoal(
    { ...valid, method: "airplane" },
    actor,
  );

  expect(result.error.status).toBe(400);
  expect(goalsRepo.create).not.toHaveBeenCalled();
});

test.each([0, 8, 2.5, "foo", " ", true])(
  "createGoal rejects invalid targetDays %s",
  async (targetDays) => {
    const result = await service.createGoal({ ...valid, targetDays }, actor);

    expect(result.error.status).toBe(400);
    expect(goalsRepo.create).not.toHaveBeenCalled();
  },
);

test("createGoal rejects an existing method/week combination", async () => {
  goalsRepo.getByOwner.mockResolvedValue([stored]);

  const result = await service.createGoal(valid, actor);

  expect(result.error.status).toBe(409);
  expect(goalsRepo.create).not.toHaveBeenCalled();
});

test("createGoal converts a selected Wednesday to Monday and creates one record", async () => {
  const result = await service.createGoal({ ...valid, targetDays: "3" }, actor);

  expect(goalsRepo.create).toHaveBeenCalledWith({
    weekStart: "2026-10-19",
    method: "cycling",
    targetDays: 3,
    ownerId: actor.id,
  });

  expect(result).toEqual({
    ok: true,
    value: {
      id: "g1",
      weekStart: "2026-10-19",
      weekEnd: "2026-10-25",
      method: "cycling",
      targetDays: 3,
      completedDays: 0,
      achieved: false,
    },
  });
});

test("createGoal counts only distinct days in its week and matching method", async () => {
  activitiesRepo.getByOwner.mockResolvedValue([
    {
      ownerId: actor.id,
      date: "2026-10-19",
      method: "cycling",
    },
    {
      ownerId: actor.id,
      date: "2026-10-19",
      method: "cycling",
    },
    {
      ownerId: actor.id,
      date: "2026-10-20",
      method: "cycling",
    },
    {
      ownerId: actor.id,
      date: "2026-10-22",
      method: "cycling",
    },
    {
      ownerId: actor.id,
      date: "2026-10-22",
      method: "car",
    },
    {
      ownerId: actor.id,
      date: "2026-10-26",
      method: "cycling",
    },
  ]);

  const result = await service.createGoal(valid, actor);

  expect(result.value.completedDays).toBe(3);
  expect(result.value.achieved).toBe(true);
});

test("createGoal rethrows database errors that are not duplicate keys", async () => {
  goalsRepo.create.mockRejectedValue(new Error("connection lost"));

  await expect(service.createGoal(valid, actor)).rejects.toThrow(
    "connection lost",
  );
});

test("createGoal maps a database duplicate-key error to 409", async () => {
  goalsRepo.create.mockRejectedValue({
    code: 11000,
  });

  const result = await service.createGoal(valid, actor);

  expect(result.error.status).toBe(409);
});

test("createGoal rejects unauthenticated users", async () => {
  const result = await service.createGoal(valid);

  expect(result).toEqual({
    ok: false,
    error: {
      status: 401,
      message: "Login required.",
    },
  });

  expect(goalsRepo.create).not.toHaveBeenCalled();
});

test("createGoal saves the logged-in user as owner", async () => {
  const result = await service.createGoal(valid, actor);

  expect(result.ok).toBe(true);

  expect(goalsRepo.create).toHaveBeenCalledWith(
    expect.objectContaining({
      ownerId: actor.id,
    }),
  );

  expect(goalsRepo.create).toHaveBeenCalledTimes(1);
});

test("different users can create the same weekly goal", async () => {
  goalsRepo.getByOwner.mockImplementation(async (id) =>
    id === actor.id ? [stored] : [],
  );

  const result = await service.createGoal(valid, otherUser);

  expect(result.ok).toBe(true);

  expect(goalsRepo.create).toHaveBeenCalledWith(
    expect.objectContaining({
      ownerId: otherUser.id,
    }),
  );
});

// Goal retrieval

test("getGoal returns 404 when the id is missing", async () => {
  const result = await service.getGoal("no-such-goal", actor);

  expect(result.error.status).toBe(404);
  expect(activitiesRepo.getByOwner).not.toHaveBeenCalled();
});

test("getGoal returns a DTO with progress", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  activitiesRepo.getByOwner.mockResolvedValue([
    {
      ownerId: actor.id,
      date: "2026-10-19",
      method: "cycling",
    },
  ]);

  const result = await service.getGoal("g1", actor);

  expect(result.value).toEqual({
    id: "g1",
    weekStart: "2026-10-19",
    weekEnd: "2026-10-25",
    method: "cycling",
    targetDays: 3,
    completedDays: 1,
    achieved: false,
  });
});

test("getGoal rejects unauthenticated users", async () => {
  const result = await service.getGoal("g1");

  expect(result.error.status).toBe(401);
});

test("non-owner cannot read a goal", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  const result = await service.getGoal("g1", otherUser);

  expect(result.error.status).toBe(403);
});

test("admin reads progress using the goal owner's activities", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  userRepo.findById.mockResolvedValue({
    role: "admin",
  });

  const result = await service.getGoal("g1", admin);

  expect(result.ok).toBe(true);

  expect(activitiesRepo.getByOwner).toHaveBeenCalledWith(actor.id);
});

// Goal listing and progress

test("listGoals shows saved goals with progress", async () => {
  goalsRepo.getByOwner.mockResolvedValue([stored]);

  activitiesRepo.getByOwner.mockResolvedValue([
    {
      ownerId: actor.id,
      date: "2026-10-19",
      method: "cycling",
    },
  ]);

  const result = await service.listGoals(actor);

  expect(result).toHaveLength(1);
  expect(result[0].completedDays).toBe(1);
  expect(result[0].id).toBe("g1");
});

test("listGoals queries only the current owner", async () => {
  await service.listGoals(actor);

  expect(goalsRepo.getByOwner).toHaveBeenCalledWith(actor.id);

  expect(activitiesRepo.getByOwner).toHaveBeenCalledWith(actor.id);

  expect(goalsRepo.getAll).not.toHaveBeenCalled();
});

test("listGoals returns no goals without login", async () => {
  expect(await service.listGoals()).toEqual([]);

  expect(goalsRepo.getByOwner).not.toHaveBeenCalled();
});

test("admin's personal goals page does not include other users' goals", async () => {
  goalsRepo.getByOwner.mockResolvedValue([]);

  const result = await service.listGoals(admin);

  expect(result).toEqual([]);

  expect(goalsRepo.getByOwner).toHaveBeenCalledWith(admin.id);

  expect(activitiesRepo.getByOwner).toHaveBeenCalledWith(admin.id);

  expect(goalsRepo.getAll).not.toHaveBeenCalled();
});

test("progress excludes other users and ownerless activities", async () => {
  goalsRepo.getByOwner.mockResolvedValue([stored]);

  activitiesRepo.getByOwner.mockResolvedValue([
    {
      ownerId: actor.id,
      date: "2026-10-19",
      method: "cycling",
    },
    {
      ownerId: otherUser.id,
      date: "2026-10-20",
      method: "cycling",
    },
    {
      date: "2026-10-21",
      method: "cycling",
    },
  ]);

  const result = await service.listGoals(actor);

  expect(result[0].completedDays).toBe(1);
  expect(result[0].achieved).toBe(false);
});

test("goal progress reaches the target using the owner's activities", async () => {
  goalsRepo.getByOwner.mockResolvedValue([stored]);

  activitiesRepo.getByOwner.mockResolvedValue([
    {
      ownerId: actor.id,
      date: "2026-10-19",
      method: "cycling",
    },
    {
      ownerId: actor.id,
      date: "2026-10-20",
      method: "cycling",
    },
    {
      ownerId: actor.id,
      date: "2026-10-21",
      method: "cycling",
    },
  ]);

  const result = await service.listGoals(actor);

  expect(result[0].completedDays).toBe(3);
  expect(result[0].achieved).toBe(true);
});

// Goal editing

test("owner can update a goal without changing ownership", async () => {
  goalsRepo.findById.mockResolvedValue(stored);
  goalsRepo.getByOwner.mockResolvedValue([stored]);

  const result = await service.updateGoal(
    "g1",
    { ...valid, targetDays: 5 },
    actor,
  );

  expect(result.ok).toBe(true);
  expect(result.value.targetDays).toBe(5);

  expect(goalsRepo.updateById).toHaveBeenCalledWith("g1", {
    weekStart: stored.weekStart,
    method: stored.method,
    targetDays: 5,
  });
});

test("non-owner cannot update a goal", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  const result = await service.updateGoal("g1", valid, otherUser);

  expect(result.error.status).toBe(403);
  expect(goalsRepo.updateById).not.toHaveBeenCalled();
});

test("admin can update another user's goal", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  userRepo.findById.mockResolvedValue({
    role: "admin",
  });

  const result = await service.updateGoal(
    "g1",
    { ...valid, targetDays: 5 },
    admin,
  );

  expect(result.ok).toBe(true);
  expect(result.value.targetDays).toBe(5);

  expect(activitiesRepo.getByOwner).toHaveBeenCalledWith(actor.id);
});

test("updateGoal rejects invalid target days", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  const result = await service.updateGoal(
    "g1",
    { ...valid, targetDays: 8 },
    actor,
  );

  expect(result.error.status).toBe(400);
  expect(goalsRepo.updateById).not.toHaveBeenCalled();
});

test("updateGoal rejects a duplicate goal", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  goalsRepo.getByOwner.mockResolvedValue([
    stored,
    {
      ...stored,
      _id: "g2",
      method: "walking",
    },
  ]);

  const result = await service.updateGoal(
    "g1",
    { ...valid, method: "walking" },
    actor,
  );

  expect(result.error.status).toBe(409);
  expect(goalsRepo.updateById).not.toHaveBeenCalled();
});

test("updateGoal maps duplicate database keys to 409", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  goalsRepo.updateById.mockRejectedValue({
    code: 11000,
  });

  const result = await service.updateGoal("g1", valid, actor);

  expect(result.error.status).toBe(409);
});

test("updateGoal rejects missing goals", async () => {
  const result = await service.updateGoal("missing", valid, actor);

  expect(result.error.status).toBe(404);
  expect(goalsRepo.updateById).not.toHaveBeenCalled();
});

test("updateGoal rejects unauthenticated users", async () => {
  const result = await service.updateGoal("g1", valid);

  expect(result.error.status).toBe(401);
  expect(goalsRepo.updateById).not.toHaveBeenCalled();
});

test("updateGoal recalculates progress after target changes", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  activitiesRepo.getByOwner.mockResolvedValue([
    {
      ownerId: actor.id,
      date: "2026-10-19",
      method: "cycling",
    },
    {
      ownerId: actor.id,
      date: "2026-10-20",
      method: "cycling",
    },
  ]);

  const result = await service.updateGoal(
    "g1",
    { ...valid, targetDays: 2 },
    actor,
  );

  expect(result.ok).toBe(true);
  expect(result.value.completedDays).toBe(2);
  expect(result.value.achieved).toBe(true);
});

test("updateGoal returns 404 when a record disappears during update", async () => {
  goalsRepo.findById.mockResolvedValue(stored);
  goalsRepo.updateById.mockResolvedValue(null);

  const result = await service.updateGoal("g1", valid, actor);

  expect(result.error.status).toBe(404);
});

// Goal deletion

test("owner can delete a goal", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  expect(await service.deleteGoal("g1", actor)).toEqual({
    ok: true,
    value: null,
  });

  expect(goalsRepo.removeById).toHaveBeenCalledWith("g1");
});

test("non-owner cannot delete a goal", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  const result = await service.deleteGoal("g1", otherUser);

  expect(result.error.status).toBe(403);
  expect(goalsRepo.removeById).not.toHaveBeenCalled();
});

test("admin can delete another user's goal", async () => {
  goalsRepo.findById.mockResolvedValue(stored);

  userRepo.findById.mockResolvedValue({
    role: "admin",
  });

  const result = await service.deleteGoal("g1", admin);

  expect(result.ok).toBe(true);
  expect(goalsRepo.removeById).toHaveBeenCalledWith("g1");
});

test("admin can delete a legacy goal without an owner", async () => {
  goalsRepo.findById.mockResolvedValue({
    ...stored,
    ownerId: undefined,
  });

  userRepo.findById.mockResolvedValue({
    role: "admin",
  });

  const result = await service.deleteGoal("g1", admin);

  expect(result.ok).toBe(true);
  expect(goalsRepo.removeById).toHaveBeenCalledWith("g1");
});

test("regular member cannot delete a legacy goal without an owner", async () => {
  goalsRepo.findById.mockResolvedValue({
    ...stored,
    ownerId: undefined,
  });

  const result = await service.deleteGoal("g1", actor);

  expect(result.error.status).toBe(403);
  expect(goalsRepo.removeById).not.toHaveBeenCalled();
});

test("deleteGoal rejects missing goals", async () => {
  const result = await service.deleteGoal("missing", actor);

  expect(result.error.status).toBe(404);
  expect(goalsRepo.removeById).not.toHaveBeenCalled();
});

test("deleteGoal rejects unauthenticated users", async () => {
  const result = await service.deleteGoal("g1");

  expect(result.error.status).toBe(401);
  expect(goalsRepo.removeById).not.toHaveBeenCalled();
});

test("deleteGoal returns 404 when a record disappears during deletion", async () => {
  goalsRepo.findById.mockResolvedValue(stored);
  goalsRepo.removeById.mockResolvedValue(null);

  const result = await service.deleteGoal("g1", actor);

  expect(result.error.status).toBe(404);
});
