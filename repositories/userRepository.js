import User from "../models/userModel.js";

export const findByEmail = async (email) => User.findOne({ email }).lean();

export const findByUsername = async (username) =>
  User.findOne({ username }).lean();

export const findById = async (id) => User.findById(id).lean();

export const create = async (data) => (await User.create(data)).toObject();

export const getLeaderboardRanks = async () => {
  return User.find({ optInLeaderboard: true }, { username: 1, _id: 1 }).lean();
};

export const updateLeaderboardOptIn = async (id, optInLeaderboard) =>
  User.findByIdAndUpdate(
    id,
    { optInLeaderboard },
    { new: true, runValidators: true },
  ).lean();

export const getAllUsers = async () =>
  User.find({}, { username: 1, email: 1, role: 1 })
    .sort({ username: 1 })
    .lean();
