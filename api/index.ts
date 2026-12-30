import type { Request, Response } from "express";
import app from "../src/app.js";
import connectDB from "../src/config/db.js";

let databaseConnection: Promise<void> | undefined;

const ensureDatabaseConnection = (): Promise<void> => {
  if (!databaseConnection) {
    databaseConnection = connectDB().catch((error: unknown) => {
      databaseConnection = undefined;
      throw error;
    });
  }
  return databaseConnection;
};

export default async function handler(
  req: Request,
  res: Response,
): Promise<void> {
  await ensureDatabaseConnection();
  app(req, res);
}
