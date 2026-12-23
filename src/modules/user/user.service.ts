import { IUser } from "./user.interface.js";
import { User } from "./user.model.js";

const getAllUsers = async () => {
  const users = await User.find();
  return users;
};

const getUserByEmail = async (email: string) => {
  const normalized = email.trim().toLowerCase();
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const user = await User.findOne({
    email: { $regex: `^${escaped}$`, $options: "i" },
  }).lean();
  return user;
};

const createUser = async (payload: IUser) => {
  const user = await User.create(payload);
  return user;
};

export const UserService = {
  getAllUsers,
  getUserByEmail,
  createUser,
};
