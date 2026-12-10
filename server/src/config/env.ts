import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^[1-9]\d*(s|m|h|d)$/, 'Use a duration such as 15m or 1h')
    .transform((duration) => {
      const amount = Number(duration.slice(0, -1));
      const secondsPerUnit: Record<string, number> = {
        s: 1,
        m: 60,
        h: 60 * 60,
        d: 24 * 60 * 60,
      };

      return amount * secondsPerUnit[duration.slice(-1)];
    }),
  CLIENT_ORIGIN: z.string().url(),
  NODE_ENV: z.enum(['development', 'test', 'production']),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const issues = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n');

  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env = parsedEnv.data;
