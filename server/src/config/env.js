import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().default(5000), NODE_ENV: z.string().default('development'),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/quickshare_plus'),
  JWT_SECRET: z.string().min(24).default('dev-only-change-this-secret-before-deploying'),
  AES_KEY_HEX: z.string().regex(/^[\da-fA-F]{64}$/).optional(),
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173'),
  AWS_REGION: z.string().default('ap-south-1'), S3_BUCKET: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(), AWS_SECRET_ACCESS_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(), GEMINI_MODEL: z.string().default('gemini-3.8-flash'),
  SMTP_HOST: z.string().optional(), SMTP_PORT: z.coerce.number().default(587), SMTP_USER: z.string().optional(), SMTP_PASS: z.string().optional(), MAIL_FROM: z.string().default('QuickShare+ <no-reply@example.com>'),
  ML_SERVICE_URL: z.string().default('http://localhost:8000'), ML_SERVICE_SECRET: z.string().optional(), MAX_UPLOAD_MB: z.coerce.number().default(50),
});
export const env = schema.parse(process.env);
if (env.NODE_ENV === 'production' && env.JWT_SECRET === 'dev-only-change-this-secret-before-deploying') {
  throw new Error('JWT_SECRET must be set to a unique production secret');
}
if (env.NODE_ENV === 'production' && !env.AES_KEY_HEX) {
  throw new Error('AES_KEY_HEX must be configured before production can start');
}
if (env.NODE_ENV === 'production' && !env.S3_BUCKET) {
  throw new Error('S3_BUCKET must be configured before production can start');
}
if (env.NODE_ENV === 'production' && !env.ML_SERVICE_SECRET) {
  throw new Error('ML_SERVICE_SECRET must be configured before production can start');
}
if (env.NODE_ENV === 'production' && (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS)) {
  throw new Error('SMTP_HOST, SMTP_USER, and SMTP_PASS must be configured before production can start');
}
if (env.NODE_ENV === 'production' && !env.GEMINI_API_KEY) {
  throw new Error('GEMINI_API_KEY must be configured before production can start');
}
