import dotenv from "dotenv";
dotenv.config();
const env = {
    PORT: Number(process.env.PORT) || 5000,
    NODE_ENV: process.env.NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    BETTER_AUTH_DATABASE_URL: process.env.BETTER_AUTH_DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
};
const getEnvVAlue = (key) => {
    const value = process.env[key];
    return value;
};
export const getGeminiKey = () => {
    return {
        gemini_api_key: getEnvVAlue("GEMINI_API_KEY")?.trim(),
        gemini_model: getEnvVAlue("GEMINI_AI_MODEL")?.trim(),
    };
};
export default env;
