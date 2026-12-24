import mongoose from "mongoose";
import { Product } from "../product/product.model.js";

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

export const AdminService = {
  getOverviewStats,
};
