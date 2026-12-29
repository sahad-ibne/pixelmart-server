import { User } from "./user.model.js";

function serializeProfile(user: {
  _id: unknown;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  image?: string;
  phone?: string;
  bio?: string;
  storeName?: string;
  website?: string;
  location?: string;
}) {
  const normalizedRole = String(user.role || "").toLowerCase();
  const role =
    normalizedRole === "seller" || normalizedRole === "admin"
      ? normalizedRole
      : "buyer";

  return {
    _id: String(user._id),
    name: user.name || "",
    email: user.email || "",
    role,
    status: user.status || "Active",
    avatar: user.image || "",
    phone: user.phone || "",
    bio: user.bio || "",
    storeName: user.storeName || "",
    website: user.website || "",
    location: user.location || "",
  };
}

type ProfileUpdateResult =
  | { error: string; code: number }
  | { data: ReturnType<typeof serializeProfile> };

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

const getProfile = async (email: string) => {
  const user = await getUserByEmail(email);
  return user ? serializeProfile(user) : null;
};

const createUser = async (sessionUser: {
  id: string;
  name: string;
  email: string;
  image?: string;
}) => {
  const email = sessionUser.email.trim().toLowerCase();
  try {
    return await User.findOneAndUpdate(
      { email },
      {
        $setOnInsert: {
          name: sessionUser.name.trim(),
          email,
          image: sessionUser.image || "",
          role: "Buyer",
          status: "Active",
          authUserId: sessionUser.id,
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
        runValidators: true,
      },
    );
  } catch (error) {
    // Handle concurrent upsert race condition on unique email / authUserId indexes
    const errCode =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: unknown }).code
        : undefined;
    if (errCode === 11000) {
      const existing = await getUserByEmail(email);
      if (existing) return existing;
    }
    throw error;
  }
};

const ensureUser = async (sessionUser: {
  id: string;
  name: string;
  email: string;
  image?: string;
}) => {
  const existingUser = await getUserByEmail(sessionUser.email);
  return existingUser || createUser(sessionUser);
};

const updateProfile = async (
  email: string,
  payload: unknown,
): Promise<ProfileUpdateResult> => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { error: "A profile object is required.", code: 400 };
  }

  const currentUser = await getUserByEmail(email);
  if (!currentUser) {
    return { error: "User profile not found.", code: 404 };
  }

  const allowedFields = new Set([
    "name",
    "image",
    "phone",
    "bio",
    ...(String(currentUser.role).toLowerCase() === "seller"
      ? ["storeName", "website", "location"]
      : []),
  ]);
  const source = payload as Record<string, unknown>;
  const updates: Record<string, string> = {};

  for (const [field, value] of Object.entries(source)) {
    if (!allowedFields.has(field)) {
      return {
        error: `The ${field} field cannot be updated here.`,
        code: 400,
      };
    }
    if (typeof value !== "string") {
      return { error: `${field} must be a string.`, code: 400 };
    }
    updates[field] = value.trim();
  }

  if (Object.keys(updates).length === 0) {
    return { error: "At least one profile field is required.", code: 400 };
  }
  if ("name" in updates && !updates.name) {
    return { error: "Name cannot be empty.", code: 400 };
  }

  const user = await User.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { $set: updates },
    { new: true, runValidators: true },
  ).lean();

  if (!user) {
    return { error: "User profile not found.", code: 404 };
  }

  return { data: serializeProfile(user) };
};

export const UserService = {
  getAllUsers,
  getUserByEmail,
  getProfile,
  createUser,
  ensureUser,
  updateProfile,
};
