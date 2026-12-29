import dotenv from "dotenv";

dotenv.config();

interface EnvConfig {
  PORT: number;
  NODE_ENV: string;
  DATABASE_URL: string;
  BETTER_AUTH_URL: string;
  BETTER_AUTH_DATABASE_URL: string;
  BETTER_AUTH_SECRET: string;
}
const env: EnvConfig = {
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV as string,
  DATABASE_URL: process.env.DATABASE_URL as string,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL as string,
  BETTER_AUTH_DATABASE_URL: process.env.BETTER_AUTH_DATABASE_URL as string,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET as string,
};

const getEnvVAlue = (key: string) => {
  const value = process.env[key];
  return value;
};
export const getGeminiKey = () => {
  const values = {
    gemini_api_key: getEnvVAlue("GEMINI_API_KEY") as string,
    gemini_model: getEnvVAlue("GEMINI_AI_MODEL") as string,
  };
  return values;
};

export default env;
