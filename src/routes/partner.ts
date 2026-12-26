import { Hono } from 'hono';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticatePartner } from '../services/partner-auth.js';

const partner = new Hono();

const stockStatusSchema = z.object({
  stockStatus: z.enum(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']),
});

partner.patch('/suppliers/:id/stock', async (c) => {
  const partnerRecord = await authenticatePartner(c.req.header('x-api-key'));
  if (!partnerRecord) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const supplierId = c.req.param('id');
  if (partnerRecord.supplierId !== supplierId) {
    return c.json({ error: 'Forbidden' }, 403);
  }

  // Invalid JSON becomes `undefined`, which the schema refuses with a 400.
  const body: unknown = await c.req.json().catch(() => undefined);
  const parsed = stockStatusSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Invalid request', details: parsed.error.issues }, 400);
  }

  try {
    const updated = await prisma.supplier.update({
      where: { id: supplierId },
      data: {
        stockStatus: parsed.data.stockStatus,
        lastStockUpdate: new Date(),
      },
      select: { id: true, name: true, stockStatus: true, lastStockUpdate: true },
    });

    return c.json(updated);
  } catch (err) {
    console.error('Partner stock update error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

export { partner };
