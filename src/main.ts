import { serve } from '@hono/node-server';
import { app } from './index.js';
import { warnIfAdminKeyIsShort } from './lib/admin-auth.js';
import { getConfig } from './lib/config.js';

const config = getConfig();
warnIfAdminKeyIsShort(config.ADMIN_API_KEY);

serve({
  fetch: app.fetch,
  port: config.PORT,
}, (info) => {
  console.warn(`Agri'Gui AI running on port ${info.port}`);
});
