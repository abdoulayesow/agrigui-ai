import { Hono } from 'hono';
import { requireAdminKey } from '../lib/admin-auth.js';
import { prisma } from '../lib/prisma.js';

const health = new Hono();

health.get('/health', (c) => {
  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'agrigui-ai',
    // Short commit of the running build (Render sets RENDER_GIT_COMMIT), so a
    // deploy can be verified from outside: a failed build keeps the old commit live.
    commit: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? 'unknown',
  });
});

// Each call wakes the database, so an open endpoint would let anyone spend
// the monthly compute allowance. Liveness checks use /health, which is open.
health.get('/health/db', requireAdminKey, async (c) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return c.json({
      status: 'ok',
      db: 'reachable',
      timestamp: new Date().toISOString(),
    });
  } catch {
    return c.json({
      status: 'error',
      db: 'unreachable',
      timestamp: new Date().toISOString(),
    }, 503);
  }
});

export { health };
