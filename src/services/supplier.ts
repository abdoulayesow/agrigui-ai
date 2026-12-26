import { prisma } from '../lib/prisma.js';
import { formatPhoneNumber } from '../lib/format.js';
import { handleServiceError } from '../lib/error-handler.js';
import type { SupplierIntent } from '../lib/intent.js';
import type { CountryCode } from '../types/domain.js';

export interface SupplierContext {
  profileId: string;
  region?: string;
  crops: string[];
  countryCode?: CountryCode;
}

type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

interface SupplierRecord {
  id: string;
  name: string;
  phoneNumber: string;
  products: string[];
  stockStatus: StockStatus;
  lastStockUpdate: Date | null;
  region: { name: string };
}

const MAX_SUPPLIER_RESULTS = 5;

export async function lookupSuppliersByRegion(
  regionName: string,
  productFilter?: string[],
  countryCode?: CountryCode,
): Promise<SupplierRecord[]> {
  const suppliers = await prisma.supplier.findMany({
    where: {
      isActive: true,
      region: {
        name: { equals: regionName, mode: 'insensitive' },
        ...(countryCode ? { countryId: countryCode } : {}),
      },
    },
    include: {
      region: { select: { name: true } },
    },
    orderBy: { name: 'asc' },
  });

  const stockOrder: Record<StockStatus, number> = { IN_STOCK: 0, LOW_STOCK: 1, OUT_OF_STOCK: 2 };
  const sortByStock = (list: typeof suppliers) =>
    [...list].sort((a, b) => stockOrder[a.stockStatus] - stockOrder[b.stockStatus]);

  if (!productFilter || productFilter.length === 0) {
    return sortByStock(suppliers).slice(0, MAX_SUPPLIER_RESULTS);
  }

  const filtered = suppliers.filter((supplier) =>
    productFilter.some((filter) =>
      supplier.products.some((product) =>
        product.toLowerCase().includes(filter.toLowerCase()),
      ),
    ),
  );

  return sortByStock(filtered).slice(0, MAX_SUPPLIER_RESULTS);
}

const STOCK_BADGES: Record<StockStatus, string> = {
  IN_STOCK: '🟢 En stock',
  LOW_STOCK: '🟡 Stock limité',
  OUT_OF_STOCK: '🔴 Rupture de stock',
};

export function formatSupplierResponse(
  suppliers: SupplierRecord[],
  regionName: string,
): string {
  const lines = [`Fournisseurs d'intrants — ${regionName}`, ''];

  suppliers.forEach((supplier, index) => {
    lines.push(`${index + 1}. ${supplier.name}`);
    lines.push(`   Tél : ${formatPhoneNumber(supplier.phoneNumber)}`);
    lines.push(`   Produits : ${supplier.products.join(', ')}`);
    lines.push(`   ${STOCK_BADGES[supplier.stockStatus]}`);
  });

  lines.push('');
  lines.push('Contactez-les directement par WhatsApp ou téléphone.');

  return lines.join('\n');
}

async function trackReferrals(
  profileId: string,
  suppliers: SupplierRecord[],
  cropId?: string,
): Promise<void> {
  try {
    await prisma.referral.createMany({
      data: suppliers.map((s) => ({
        profileId,
        supplierId: s.id,
        ...(cropId ? { cropId } : {}),
      })),
    });
  } catch (err) {
    console.error('Referral tracking error:', err);
  }
}

export async function handleSupplierLookup(
  context: SupplierContext,
  intent: SupplierIntent,
): Promise<string> {
  try {
    const regionName = intent.regions[0] ?? context.region;

    if (!regionName) {
      return 'Veuillez préciser votre région pour trouver des fournisseurs (ex: "fournisseur à Kaolack").';
    }

    const suppliers = await lookupSuppliersByRegion(
      regionName,
      intent.products.length > 0 ? intent.products : undefined,
      context.countryCode,
    );

    if (suppliers.length === 0) {
      const productNote = intent.products.length > 0
        ? ` pour ${intent.products.join(', ')}`
        : '';
      return `Aucun fournisseur trouvé à ${regionName}${productNote}. Essayez une région voisine ou élargissez votre recherche.`;
    }

    // Best-effort crop ID lookup for referral tracking
    let cropId: string | undefined;
    if (intent.products.length > 0) {
      try {
        const crop = await prisma.crop.findFirst({
          where: { name: { equals: intent.products[0], mode: 'insensitive' } },
          select: { id: true },
        });
        cropId = crop?.id;
      } catch {
        // Non-critical — proceed without cropId
      }
    }

    await trackReferrals(context.profileId, suppliers, cropId);

    let response = formatSupplierResponse(suppliers, regionName);

    const allOutOfStock = suppliers.every((s) => s.stockStatus === 'OUT_OF_STOCK');
    if (allOutOfStock) {
      response += `\n\n⚠️ Tous les fournisseurs à ${regionName} sont en rupture de stock. Essayez une région voisine.`;
    }

    return response;
  } catch (err: unknown) {
    return handleServiceError(err, 'Supplier lookup', {
      generic: 'Une erreur est survenue lors de la recherche de fournisseurs. Veuillez réessayer.',
    });
  }
}
