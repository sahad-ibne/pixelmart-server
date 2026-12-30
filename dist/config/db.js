import mongoose from "mongoose";
import dns from "node:dns";
import env from "./env.js";
const configuredDnsServers = dns.getServers();
if (configuredDnsServers.includes("127.0.0.1") ||
    configuredDnsServers.includes("::1")) {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
}
const connectDB = async () => {
    try {
        await mongoose.connect(env.DATABASE_URL);
        console.log("MongoDB connected successfully");
    }
    catch (error) {
        console.error("MongoDB connection failed:", error);
        throw error;
    }
};
export default connectDB;
