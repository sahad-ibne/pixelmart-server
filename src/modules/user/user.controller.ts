import { UserService } from "./user.service.js";

const getAllUsers = (req, res) => {
  res.status(200).json({
    success: true,
    data: UserService.getAllUsers(),
  });
};

export const UserController = {
  getAllUsers,
};
