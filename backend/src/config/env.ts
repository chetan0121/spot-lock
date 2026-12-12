import { z } from 'zod';

const environmentSchema = z.object({
  DATABASE_URL: z.url(),
  FRONTEND_ORIGIN: z.string().url(),
  JWT_SECRET: z.string().min(32),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
});

export const env = environmentSchema.parse(process.env);
