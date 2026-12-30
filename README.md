<div align="center">

# PixelMart — Backend API

**RESTful API powering the PixelMart Digital Assets Marketplace**

[![Node.js](https://img.shields.io/badge/Node.js-Express-0b3b42?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-0b3b42?style=for-the-badge&logo=typescript&logoColor=f59e0b)](https://www.typescriptlang.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-0b3b42?style=for-the-badge&logo=mongodb&logoColor=f59e0b)](https://www.mongodb.com/)

**Live API Base URL:** `https://pixelmart-server-self-three.vercel.app/api/v1` · **Client App:** `https://pixelmart-client-mu.vercel.app`

</div>

---

## Overview

The **PixelMart Server** handles authentication, role-based access control (Buyer / Seller / Admin), product moderation, public & trending listings, wishlist management, seller verification workflows, and checkout/order processing backed by **MongoDB (Mongoose)**.

## Key Features

- **Public & Curated Product Queries:**
  - Featured products queried dynamically with MongoDB `.limit(6)` filtering `status: "Approved"`.
  - Trending products ranked by verified sales.
  - Full search, category, price-range aggregation filtering, and pagination.
- **Admin Moderation & Role Guards:** Approve/reject seller applications, product listings, and verification requests.
- **Optional Differentiators:**
  - **Wishlist:** Embedded `wishlist` array on the User document preventing duplicates.
  - **Seller Verification:** Submission, admin review (`Approved` / `Rejected`), and verified status flags.

## Core API Endpoints

| Method   | Endpoint                        | Access | Description                                       |
| :------- | :------------------------------ | :----- | :------------------------------------------------ |
| `GET`    | `/api/products`                 | Public | Filter, search, sort & paginate approved products |
| `GET`    | `/api/products/featured`        | Public | Get 6 approved featured products                  |
| `GET`    | `/api/products/trending`        | Public | Get top-selling approved products                 |
| `GET`    | `/api/products/:id`             | Public | Get single product details                        |
| `POST`   | `/api/products`                 | Seller | Create a new product listing                      |
| `PATCH`  | `/api/products/:id/status`      | Admin  | Approve or reject a product                       |
| `POST`   | `/api/wishlist/:productId`      | Buyer  | Add approved product to wishlist (no duplicates)  |
| `DELETE` | `/api/wishlist/:productId`      | Buyer  | Remove product from wishlist                      |
| `POST`   | `/api/seller/verify`            | Seller | Submit seller verification info                   |
| `PATCH`  | `/api/admin/sellers/:id/verify` | Admin  | Approve or reject seller verification             |

## npm Packages Used

| Package      | Purpose                                       |
| :----------- | :-------------------------------------------- |
| `express`    | HTTP server, routing, and middleware          |
| `mongoose`   | MongoDB schemas, indexing, and aggregations   |
| `typescript` | Static typing                                 |
| `cors`       | Cross-origin requests from the Next.js client |
| `dotenv`     | Environment variable management               |

## Environment Variables

Create a `.env` file in the server root:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
CLIENT_URL=[https://your-live-url.vercel.app](https://your-live-url.vercel.app)
JWT_SECRET=your_secret_key
```

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Run in development mode
npm run dev

# 3. Build for production
npm run build
npm start
```
