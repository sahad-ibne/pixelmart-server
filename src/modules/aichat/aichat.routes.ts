import { Router } from "express";
import { GoogleGenAI } from "@google/genai";
import { getGeminiKey } from "../../config/env.js";

export const aiChatRouter = Router();

const getGeminiKey = () => {
  return {
    gemini_api_key: process.env.GEMINI_API_KEY,
    gemini_mode: process.env.GEMINI_AI_MODEL,
  };
};
const env = getGeminiKey();
const ai = new GoogleGenAI({ apiKey: env.gemini_api_key });

aiChatRouter.get("/general", async (req, res) => {
  const interaction = await ai.interactions.create({
    model: env.gemini_mode,
    input: "how earth rotates?",
  });

  console.log(interaction.output_text);
  res.send({
    message: interaction.output_text,
  });
});
