// Prisma configuration (replaces the deprecated `prisma` block in package.json).
import path from 'node:path';
import { createRequire } from 'node:module';
import { defineConfig } from 'prisma/config';

// Once a prisma config file exists, Prisma no longer auto-loads .env, so local
// CLI commands (migrate, db seed) still need it. Load it optionally: hosting
// platforms (e.g. Render) inject env vars directly and omit dotenv from
// production deps, so a missing module here must be a no-op, not a crash.
try {
  createRequire(import.meta.url)('dotenv/config');
} catch {
  // dotenv not installed — env already provided by the platform.
}

export default defineConfig({
  schema: path.join('prisma', 'schema.prisma'),
  migrations: {
    seed: 'tsx prisma/seed.ts',
  },
});
