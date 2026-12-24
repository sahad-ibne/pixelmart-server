import path from "path";
import express, { Application, Request, Response } from "express";
import cors from "cors";
import router from "./routes/index.js";
import globalErrorHandler from "./middlewares/globalErrorHandler.js";
import { requireActiveUser } from "./middlewares/requireActiveUser.js";
import { PaymentController } from "./modules/payment/payment.controller.js";

const app: Application = express();

const allowedOrigins = ["http://localhost:3000", "http://127.0.0.1:3000"];

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-User-Email"],
    exposedHeaders: ["Content-Disposition"],
  }),
);

app.post(
  "/api/v1/payments/webhook",
  express.raw({ type: "application/json" }),
  PaymentController.handleWebhook,
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/api/v1", requireActiveUser);

// Public product thumbnails/previews only (never expose private_uploads)
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.use("/api/v1", router);

app.get("/", (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Express TypeScript API is running",
  });
});

app.use(globalErrorHandler);

export default app;
