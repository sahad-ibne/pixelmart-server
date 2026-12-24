import mongoose from "mongoose";
import { Product } from "../product/product.model.js";

import { ObjectId } from "mongodb";

export type AllowedRole = "buyer" | "seller" | "admin";
export type AccountStatus = "active" | "blocked";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function buildLastMonthsBuckets(count = 6) {
  const now = new Date();
  const buckets: {
    key: string;
    label: string;
    sales: number;
    revenue: number;
    users: number;
  }[] = [];

  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    buckets.push({
      key,
      label: `${MONTH_LABELS[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`,
      sales: 0,
      revenue: 0,
      users: 0,
    });
  }
  return buckets;
}

const getOverviewStats = async () => {
  const db = mongoose.connection.db;
  const usersCollection = db?.collection("users");
  const productsCollection = db?.collection("products");
  const ordersCollection = db?.collection("orders");

  const [
    totalUsers,
    totalSellers,
    totalBuyers,
    totalProducts,
    pendingApprovals,
    categoryAgg,
    userGrowthAgg,
    orderStats,
  ] = await Promise.all([
    usersCollection ? usersCollection.countDocuments({}) : 0,
    usersCollection
      ? usersCollection.countDocuments({
          role: { $in: ["seller", "Seller", "SELLER"] },
        })
      : 0,
    usersCollection
      ? usersCollection.countDocuments({
          role: { $in: ["buyer", "Buyer", "BUYER", "user", "User"] },
        })
      : 0,
    productsCollection
      ? productsCollection.countDocuments({})
      : Product.countDocuments({}),
    productsCollection
      ? productsCollection.countDocuments({ status: "Pending" })
      : Product.countDocuments({ status: "Pending" }),
    Product.aggregate([
      {
        $group: {
          _id: { $ifNull: ["$category", "Uncategorized"] },
          count: { $sum: 1 },
          approvedCount: {
            $sum: { $cond: [{ $eq: ["$status", "Approved"] }, 1, 0] },
          },
        },
      },
      { $sort: { count: -1 } },
    ]),
    usersCollection
      ? usersCollection
          .aggregate([
            {
              $match: {
                createdAt: { $type: "date" },
              },
            },
            {
              $group: {
                _id: {
                  year: { $year: "$createdAt" },
                  month: { $month: "$createdAt" },
                },
                count: { $sum: 1 },
              },
            },
          ])
          .toArray()
      : Promise.resolve([]),
    (async () => {
      if (!ordersCollection) {
        return { totalOrders: 0, verifiedGrossRevenue: 0, monthlySales: [] };
      }

      const verifiedStatuses = [
        "paid",
        "completed",
        "verified",
        "delivered",
        "Paid",
        "Completed",
        "Verified",
      ];

      const [totalOrders, verifiedSummary, monthlyAgg] = await Promise.all([
        ordersCollection.countDocuments({}),
        ordersCollection
          .aggregate([
            {
              $match: {
                $or: [
                  { paymentStatus: { $in: verifiedStatuses } },
                  { status: { $in: verifiedStatuses } },
                  { isVerified: true },
                ],
              },
            },
            {
              $group: {
                _id: null,
                grossRevenue: {
                  $sum: {
                    $ifNull: ["$totalAmount", { $ifNull: ["$amount", 0] }],
                  },
                },
              },
            },
          ])
          .toArray(),
        ordersCollection
          .aggregate([
            {
              $match: {
                createdAt: { $type: "date" },
                $or: [
                  { paymentStatus: { $in: verifiedStatuses } },
                  { status: { $in: verifiedStatuses } },
                  { isVerified: true },
                ],
              },
            },
            {
              $group: {
                _id: {
                  year: { $year: "$createdAt" },
                  month: { $month: "$createdAt" },
                },
                sales: { $sum: 1 },
                revenue: {
                  $sum: {
                    $ifNull: ["$totalAmount", { $ifNull: ["$amount", 0] }],
                  },
                },
              },
            },
          ])
          .toArray(),
      ]);

      return {
        totalOrders,
        verifiedGrossRevenue: Number(verifiedSummary[0]?.grossRevenue || 0),
        monthlySales: monthlyAgg,
      };
    })(),
  ]);

  const buckets = buildLastMonthsBuckets(6);
  const bucketMap = new Map(buckets.map((b) => [b.key, b]));

  for (const row of userGrowthAgg as Array<{
    _id: { year: number; month: number };
    count: number;
  }>) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, "0")}`;
    const target = bucketMap.get(key);
    if (target) target.users = row.count;
  }

  for (const row of orderStats.monthlySales as Array<{
    _id: { year: number; month: number };
    sales: number;
    revenue: number;
  }>) {
    const key = `${row._id.year}-${String(row._id.month).padStart(2, "0")}`;
    const target = bucketMap.get(key);
    if (target) {
      target.sales = row.sales;
      target.revenue = Number(row.revenue || 0);
    }
  }

  const categoryDistribution = categoryAgg.map((item) => ({
    category: String(item._id),
    count: Number(item.count || 0),
    approvedCount: Number(item.approvedCount || 0),
  }));

  return {
    kpis: {
      totalUsers,
      totalSellers,
      totalBuyers,
      totalProducts,
      pendingApprovals,
      totalOrders: orderStats.totalOrders,
      verifiedGrossRevenue: orderStats.verifiedGrossRevenue,
    },
    monthlySalesAndRevenue: buckets.map(({ label, sales, revenue }) => ({
      month: label,
      sales,
      revenue,
    })),
    userRegistrations: buckets.map(({ label, users }) => ({
      month: label,
      users,
    })),
    categoryDistribution,
  };
};

const ALLOWED_ROLES: AllowedRole[] = ["buyer", "seller", "admin"];

function parseObjectId(id: string) {
  if (!ObjectId.isValid(id)) return null;
  return new ObjectId(id);
}

const getUsersForAdmin = async (query: {
  search?: string;
  role?: string;
  status?: string;
}) => {
  const usersCollection = mongoose.connection.db?.collection("users");
  if (!usersCollection) return [];

  const filter: Record<string, unknown> = {};

  if (query.role && query.role !== "All") {
    filter.role = query.role.toLowerCase();
  }

  if (query.status && query.status !== "All") {
    if (query.status === "blocked") {
      filter.$or = [
        { isBlocked: true },
        { status: "blocked" },
        { banned: true },
      ];
    } else {
      filter.isBlocked = { $ne: true };
      filter.banned = { $ne: true };
      filter.status = { $ne: "blocked" };
    }
  }

  if (query.search && query.search.trim()) {
    const regex = new RegExp(query.search.trim(), "i");
    const searchClause = [{ name: regex }, { email: regex }];
    filter.$and = filter.$and
      ? [...(filter.$and as Record<string, unknown>[]), { $or: searchClause }]
      : [{ $or: searchClause }];
  }

  const docs = await usersCollection
    .find(filter, {
      projection: {
        password: 0,
      },
    })
    .sort({ createdAt: -1 })
    .toArray();

  return docs.map((doc) => {
    const roleRaw = String(doc.role || "buyer").toLowerCase();
    const role: AllowedRole = ALLOWED_ROLES.includes(roleRaw as AllowedRole)
      ? (roleRaw as AllowedRole)
      : "buyer";

    const isBlocked = Boolean(
      doc.isBlocked === true ||
      doc.banned === true ||
      String(doc.status || "").toLowerCase() === "blocked",
    );

    return {
      _id: String(doc._id),
      name: doc.name || "Unnamed User",
      email: doc.email || "",
      role,
      accountStatus: isBlocked
        ? ("blocked" as AccountStatus)
        : ("active" as AccountStatus),
      createdAt: doc.createdAt || null,
      emailVerified: Boolean(doc.emailVerified),
      image: doc.image || null,
    };
  });
};

const countOtherActiveAdmins = async (excludeUserId: ObjectId) => {
  const usersCollection = mongoose.connection.db?.collection("users");
  if (!usersCollection) return 0;

  return usersCollection.countDocuments({
    _id: { $ne: excludeUserId },
    role: { $in: ["admin", "Admin", "ADMIN"] },
    isBlocked: { $ne: true },
    banned: { $ne: true },
    status: { $ne: "blocked" },
  });
};

const updateUserRole = async (userId: string, role: AllowedRole) => {
  if (!ALLOWED_ROLES.includes(role)) {
    return {
      error: "Invalid role. Allowed roles: buyer, seller, admin.",
      code: 400,
    };
  }

  const oid = parseObjectId(userId);
  if (!oid) return { error: "Invalid user ID.", code: 400 };

  const usersCollection = mongoose.connection.db?.collection("users");
  if (!usersCollection) return { error: "Database unavailable.", code: 500 };

  const target = await usersCollection.findOne({ _id: oid });
  if (!target) return { error: "User not found.", code: 404 };

  const currentRole = String(target.role || "buyer").toLowerCase();
  if (currentRole === "admin" && role !== "admin") {
    const otherAdmins = await countOtherActiveAdmins(oid);
    if (otherAdmins === 0) {
      return {
        error: "Cannot demote the only active Admin account.",
        code: 409,
      };
    }
  }

  await usersCollection.updateOne(
    { _id: oid },
    { $set: { role, updatedAt: new Date() } },
  );

  return { data: { _id: userId, role }, code: 200 };
};

const updateUserBlockStatus = async (
  userId: string,
  accountStatus: AccountStatus,
) => {
  const oid = parseObjectId(userId);
  if (!oid) return { error: "Invalid user ID.", code: 400 };

  const usersCollection = mongoose.connection.db?.collection("users");
  if (!usersCollection) return { error: "Database unavailable.", code: 500 };

  const target = await usersCollection.findOne({ _id: oid });
  if (!target) return { error: "User not found.", code: 404 };

  const currentRole = String(target.role || "buyer").toLowerCase();
  if (accountStatus === "blocked" && currentRole === "admin") {
    const otherAdmins = await countOtherActiveAdmins(oid);
    if (otherAdmins === 0) {
      return {
        error: "Cannot block the only active Admin account.",
        code: 409,
      };
    }
  }

  const isBlocked = accountStatus === "blocked";

  await usersCollection.updateOne(
    { _id: oid },
    {
      $set: {
        isBlocked,
        banned: isBlocked,
        status: isBlocked ? "blocked" : "active",
        updatedAt: new Date(),
      },
    },
  );

  return {
    data: { _id: userId, accountStatus },
    code: 200,
  };
};

export const AdminService = {
  getOverviewStats,
  getUsersForAdmin,
  updateUserRole,
  updateUserBlockStatus,
};
