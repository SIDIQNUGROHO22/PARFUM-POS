const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  APP_NAME: z.string().min(1).default('PARFUM POS'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL wajib diisi di file .env'),
  SESSION_SECRET: z
    .string()
    .min(32, 'SESSION_SECRET minimal 32 karakter dan tidak boleh di-hardcode')
    .optional(),
  SESSION_COOKIE_NAME: z.string().default('parfum_pos.sid'),
  SESSION_MAX_AGE_MS: z.coerce.number().int().positive().default(28800000),
  UPLOAD_DIR: z.string().default('./public/uploads'),
  MAX_FILE_SIZE_MB: z.coerce.number().int().positive().default(5),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Konfigurasi environment (.env) tidak valid:');
  for (const issue of parsed.error.issues) {
    console.error(` - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production' && !parsed.data.SESSION_SECRET) {
  console.error('SESSION_SECRET wajib diisi pada mode production.');
  process.exit(1);
}

module.exports = parsed.data;
