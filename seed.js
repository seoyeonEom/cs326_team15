import mongoose from "mongoose";
import bcrypt from "bcrypt";

import * as userRepository from "./repositories/userRepository.js";
import * as activitiesRepository from "./repositories/activitiesRepository.js";
import * as goalsRepository from "./repositories/goalsRepository.js";

import { createActivity } from "./services/activitiesService.js";
import { createGoal } from "./services/goalsService.js";

const PASSWORD = "DemoPassword123!";

const demoUsers = [
  {
    email: "demo1@example.com",
    username: "demo1",
    role: "member",
  },
  {
    email: "demo2@example.com",
    username: "demo2",
    role: "member",
  },
  {
    email: "admin@example.com",
    username: "admin",
    role: "admin",
  },
];

async function seed() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is required.");
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo seeding is disabled in production.");
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const users = [];

  for (const data of demoUsers) {
    let user = await userRepository.findByEmail(data.email);

    if (!user) {
      user = await userRepository.create({
        ...data,
        passwordHash,
        optInLeaderboard: data.role === "member",
      });
    } else if (user.role !== data.role) {
      throw new Error(`Unexpected role for ${data.email}`);
    }

    users.push(user);
  }

  const [demo1, demo2] = users;
  const today = new Date().toISOString().slice(0, 10);

  const samples = [
    [demo1, "walking", 2],
    [demo1, "bus", 8],
    [demo2, "cycling", 4],
    [demo2, "car", 12],
  ];

  for (const [user, method, distance] of samples) {
    const data = {
      date: today,
      method,
      distance,
      unit: "km",
    };

    const activities = await activitiesRepository.getAll();

    const exists = activities.some(
      (activity) =>
        String(activity.ownerId) === String(user._id) &&
        activity.date === data.date &&
        activity.method === data.method &&
        activity.distance === data.distance &&
        activity.unit === data.unit,
    );

    if (!exists) {
      const result = await createActivity(data, {
        id: String(user._id),
      });

      if (!result.ok) {
        throw new Error(result.error.message);
      }
    }
  }

  const goals = [
    [demo1, "walking", 3],
    [demo2, "cycling", 4],
  ];

  for (const [user, method, targetDays] of goals) {
    const result = await createGoal(
      { week: today, method, targetDays },
      { id: String(user._id) },
    );

    if (!result.ok && result.error.status !== 409) {
      throw new Error(result.error.message);
    }
  }

  console.log("Database seed completed.");
}

try {
  await seed();
} catch (error) {
  console.error("Seed failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
