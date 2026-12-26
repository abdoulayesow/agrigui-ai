import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getPriceTrend, formatPriceTrend, type PriceTrend } from '../../src/services/price-trend.js';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    marketPrice: {
      findMany: vi.fn(),
    },
  },
}));

const { prisma } = await import('../../src/lib/prisma.js');
const findMany = prisma.marketPrice.findMany as unknown as ReturnType<typeof vi.fn>;

// Helper: build the newest-first rows getPriceTrend reads from.
function rows(...points: Array<[number, string]>) {
  return points.map(([pricePerKg, iso]) => ({ pricePerKg, recordedAt: new Date(iso) }));
}

describe('getPriceTrend', () => {
  beforeEach(() => findMany.mockReset());

  it('reports an upward trend when the latest price is higher', async () => {
    findMany.mockResolvedValue(rows([340, '2026-03-01'], [300, '2026-02-01']));

    const trend = await getPriceTrend('riz', 'Saint-Louis', 'SN');

    expect(trend.status).toBe('ok');
    if (trend.status !== 'ok') throw new Error('expected ok');
    expect(trend.direction).toBe('up');
    expect(Math.round(trend.changePercent)).toBe(13);
    expect(trend.latestPrice).toBe(340);
    expect(trend.oldestPrice).toBe(300);
  });

  it('reports a downward trend when the latest price is lower', async () => {
    findMany.mockResolvedValue(rows([200, '2026-03-01'], [300, '2026-02-01']));

    const trend = await getPriceTrend('riz', 'Saint-Louis', 'SN');

    expect(trend.status).toBe('ok');
    if (trend.status !== 'ok') throw new Error('expected ok');
    expect(trend.direction).toBe('down');
  });

  it('reports a stable trend when the change is within the threshold', async () => {
    findMany.mockResolvedValue(rows([305, '2026-03-01'], [300, '2026-02-01']));

    const trend = await getPriceTrend('riz', 'Saint-Louis', 'SN');

    expect(trend.status).toBe('ok');
    if (trend.status !== 'ok') throw new Error('expected ok');
    expect(trend.direction).toBe('stable');
  });

  it('returns insufficient when fewer than 2 points exist', async () => {
    findMany.mockResolvedValue(rows([300, '2026-02-01']));

    const trend = await getPriceTrend('riz', 'Saint-Louis', 'SN');

    expect(trend.status).toBe('insufficient');
    expect(trend.pointCount).toBe(1);
  });

  it('returns insufficient when no points exist', async () => {
    findMany.mockResolvedValue([]);

    const trend = await getPriceTrend('mil', 'Kaolack', 'SN');

    expect(trend.status).toBe('insufficient');
    expect(trend.pointCount).toBe(0);
  });

  it('returns insufficient (no division by zero) when the oldest price is 0', async () => {
    findMany.mockResolvedValue(rows([340, '2026-03-01'], [0, '2026-02-01']));

    const trend = await getPriceTrend('riz', 'Saint-Louis', 'SN');

    expect(trend.status).toBe('insufficient');
  });
});

describe('formatPriceTrend', () => {
  it('formats an upward trend with a sell recommendation', () => {
    const trend: PriceTrend = {
      status: 'ok',
      direction: 'up',
      changePercent: 13.3,
      oldestPrice: 300,
      latestPrice: 340,
      oldestAt: new Date('2026-02-01'),
      latestAt: new Date('2026-03-01'),
      pointCount: 2,
    };

    const text = formatPriceTrend(trend, 'riz', 'Saint-Louis', 'SN');

    expect(text).toContain('Tendance des prix — Riz (Saint-Louis)');
    expect(text).toContain('en hausse');
    expect(text).toContain('vendre');
    expect(text).toContain('+13%');
  });

  it('formats a downward trend with a hold recommendation', () => {
    const trend: PriceTrend = {
      status: 'ok',
      direction: 'down',
      changePercent: -33,
      oldestPrice: 300,
      latestPrice: 200,
      oldestAt: new Date('2026-02-01'),
      latestAt: new Date('2026-03-01'),
      pointCount: 2,
    };

    const text = formatPriceTrend(trend, 'riz', 'Saint-Louis', 'SN');

    expect(text).toContain('en baisse');
    expect(text).toContain('patientez');
  });

  it('formats an insufficient result clearly', () => {
    const text = formatPriceTrend({ status: 'insufficient', pointCount: 1 }, 'mil', 'Kaolack', 'SN');

    expect(text).toContain('Données insuffisantes');
    expect(text).toContain('Mil (Kaolack)');
  });
});
