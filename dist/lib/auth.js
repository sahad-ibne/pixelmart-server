import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { bearer } from "better-auth/plugins";
import { MongoClient } from "mongodb";
import env from "../config/env.js";
if (!env.BETTER_AUTH_URL ||
    !env.BETTER_AUTH_SECRET ||
    !env.BETTER_AUTH_DATABASE_URL) {
    throw new Error("BETTER_AUTH_URL, BETTER_AUTH_SECRET, and BETTER_AUTH_DATABASE_URL are required to validate client sessions.");
}
const client = new MongoClient(env.BETTER_AUTH_DATABASE_URL);
const db = client.db("pixelmart");
export const auth = betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    database: mongodbAdapter(db, { client }),
    secret: env.BETTER_AUTH_SECRET,
    user: {
        additionalFields: {
            role: {
                type: "string",
                required: true,
                defaultValue: "Buyer",
                input: false,
            },
            status: {
                type: "string",
                required: true,
                defaultValue: "Active",
                input: false,
            },
        },
    },
    emailAndPassword: {
        enabled: true,
    },
    socialProviders: {},
    plugins: [bearer()],
});
