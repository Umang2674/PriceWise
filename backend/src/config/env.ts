import dotenv from "dotenv";
import path from "node:path";
import { z } from "zod";

dotenv.config({ path: path.resolve(process.cwd(), "../.env") });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z
    .string()
    .min(1, "MONGODB_URI is required")
    .default("mongodb://127.0.0.1:27017/pricewise"),
  JWT_SECRET: z
    .string()
    .min(16, "JWT_SECRET must be at least 16 characters")
    .default("pricewise_dev_only_secret_change_in_prod"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  COOKIE_NAME: z.string().default("pricewise_token"),
  FRONTEND_URL: z.string().url().default("http://localhost:3000"),
  AI_SERVICE_URL: z.string().url().default("http://localhost:8000"),
  ENABLE_MOCK_PROVIDER: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  SERPAPI_API_KEY: z.string().trim().optional().default(""),
  SEARCHAPI_API_KEY: z.string().trim().optional().default(""),
  SEARCHAPI_GL: z.string().trim().default("in"),
  SEARCHAPI_HL: z.string().trim().default("en"),
  RAPIDAPI_KEY: z.string().trim().optional().default(""),
  RAPIDAPI_PRODUCT_HOST: z
    .string()
    .trim()
    .optional()
    .default("real-time-product-search.p.rapidapi.com"),
  FLIPKART_AFFILIATE_ID: z.string().trim().optional().default(""),
  FLIPKART_AFFILIATE_TOKEN: z.string().trim().optional().default(""),
  AMAZON_PA_ACCESS_KEY: z.string().trim().optional().default(""),
  AMAZON_PA_SECRET_KEY: z.string().trim().optional().default(""),
  AMAZON_PARTNER_TAG: z.string().trim().optional().default(""),
  AMAZON_PA_HOST: z.string().trim().optional().default("webservices.amazon.in"),
  AMAZON_PA_REGION: z.string().trim().optional().default("eu-west-1"),
  QUICKCOMMERCE_API_KEY: z.string().trim().optional().default(""),
  QUICKCOMMERCE_LAT: z.string().trim().optional().default(""),
  QUICKCOMMERCE_LON: z.string().trim().optional().default(""),
  QUICKCOMMERCE_PINCODE: z.string().trim().optional().default(""),
  QUICKCOMMERCE_PLATFORM: z
    .enum([
      "BlinkIt",
      "Zepto",
      "Swiggy",
      "BigBasket",
      "DMart",
      "JioMart",
      "Minutes",
      "Amazon",
      "Nykaa",
      "Myntra",
      "Flipkart",
      "Meesho",
      "Ajio",
      "MyntraNow",
      "Tira",
      "FirstCry",
      "NoonMinutes",
      "TalabatMart",
    ])
    .default("Zepto"),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  COLLECTION_CRON_SCHEDULE: z.string().default("0 */6 * * *"),
  PRICE_ALERT_CRON_SCHEDULE: z.string().default("*/15 * * * *"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  throw new Error("Environment validation failed");
}

if (
  parsed.data.NODE_ENV === "production" &&
  parsed.data.JWT_SECRET === "pricewise_dev_only_secret_change_in_prod"
) {
  throw new Error("JWT_SECRET must be overridden in production");
}

export const env = parsed.data;
