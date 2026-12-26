// Sample data for development. The suppliers, their phone numbers and the
// market prices below are invented. They are not real businesses or real prices.
// Every phone number has a national part starting with 00, which is not assigned
// to anyone, so a seeded copy with real WhatsApp credentials messages nobody.

import { PrismaClient, CropCategory } from '@prisma/client';

const prisma = new PrismaClient();

// --- Country data ---

interface CountryData {
  id: string;
  name: string;
  nameFr: string;
  currency: string;
  phonePrefix: string;
}

const COUNTRIES: CountryData[] = [
  { id: 'SN', name: 'Senegal', nameFr: 'Sénégal', currency: 'XOF', phonePrefix: '+221' },
  { id: 'GN', name: 'Guinea', nameFr: 'Guinée', currency: 'GNF', phonePrefix: '+224' },
  { id: 'CI', name: 'Ivory Coast', nameFr: 'Côte d\'Ivoire', currency: 'XOF', phonePrefix: '+225' },
];

// --- Regions per country ---

const COUNTRY_REGIONS: Record<string, string[]> = {
  'SN': [
    'Dakar', 'Diourbel', 'Fatick', 'Kaffrine', 'Kaolack', 'Kédougou', 'Kolda',
    'Louga', 'Matam', 'Saint-Louis', 'Sédhiou', 'Tambacounda', 'Thiès', 'Ziguinchor',
  ],
  'GN': [
    'Conakry',
    // Basse-Guinée
    'Boké', 'Fria', 'Boffa', 'Gaoual', 'Koundara', 'Coyah', 'Dubréka', 'Forécariah', 'Kindia', 'Télimélé',
    // Moyenne-Guinée
    'Labé', 'Dalaba', 'Koubia', 'Lélouma', 'Mali', 'Pita', 'Tougué', 'Mamou', 'Dinguiraye',
    // Haute-Guinée
    'Kankan', 'Faranah', 'Kissidougou', 'Kérouané', 'Kouroussa', 'Mandiana', 'Siguiri',
    // Guinée Forestière
    'Nzérékoré', 'Beyla', 'Guéckédou', 'Lola', 'Macenta', 'Yomou',
  ],
  'CI': [
    'Abidjan', 'Yamoussoukro', 'Bouaké', 'San-Pédro', 'Daloa', 'Korhogo', 'Man',
    'Gagnoa', 'Abengourou', 'Divo', 'Odienné', 'Bondoukou', 'Séguéla', 'Agboville',
    'Dabou', 'Dimbokro', 'Touba', 'Bongouanou', 'Sassandra', 'Soubré',
  ],
};

// --- Crop categories (merged across all countries) ---

const CROP_CATEGORIES: Record<string, CropCategory> = {
  // Shared / Senegal
  'riz': 'cereal',
  'mil': 'cereal',
  'maïs': 'cereal',
  'sorgho': 'cereal',
  'fonio': 'cereal',
  'arachide': 'oilseed',
  'niébé': 'legume',
  'tomate': 'vegetable',
  'oignon': 'vegetable',
  'piment': 'vegetable',
  'gombo': 'vegetable',
  'laitue': 'vegetable',
  'chou': 'vegetable',
  'patate douce': 'vegetable',
  'coton': 'cash_crop',
  'canne à sucre': 'cash_crop',
  'gomme arabique': 'cash_crop',
  'anacarde': 'fruit',
  'mangue': 'fruit',
  'pastèque': 'fruit',
  'palmier à huile': 'oilseed',
  // Guinea additions
  'manioc': 'tuber',
  'banane': 'fruit',
  'ananas': 'fruit',
  'agrumes': 'fruit',
  'pomme de terre': 'tuber',
  'café': 'cash_crop',
  'cacao': 'cash_crop',
  'hévéa': 'cash_crop',
  'fraise': 'fruit',
  // Ivory Coast additions
  'igname': 'tuber',
  'banane plantain': 'fruit',
};

// --- Region-crop associations per country ---

const REGION_CROPS: Record<string, Record<string, string[]>> = {
  'SN': {
    'Dakar': ['tomate', 'oignon', 'piment', 'laitue', 'gombo'],
    'Diourbel': ['arachide', 'mil', 'niébé', 'pastèque'],
    'Fatick': ['arachide', 'mil', 'niébé', 'riz'],
    'Kaffrine': ['arachide', 'mil', 'niébé', 'pastèque'],
    'Kaolack': ['arachide', 'mil', 'niébé', 'pastèque'],
    'Kédougou': ['coton', 'maïs', 'arachide', 'fonio'],
    'Kolda': ['riz', 'arachide', 'anacarde', 'palmier à huile'],
    'Louga': ['niébé', 'mil', 'gomme arabique'],
    'Matam': ['riz', 'tomate', 'oignon', 'patate douce'],
    'Saint-Louis': ['riz', 'tomate', 'oignon', 'canne à sucre'],
    'Sédhiou': ['riz', 'arachide', 'anacarde', 'palmier à huile'],
    'Tambacounda': ['coton', 'maïs', 'arachide', 'sorgho'],
    'Thiès': ['tomate', 'oignon', 'piment', 'gombo', 'chou'],
    'Ziguinchor': ['riz', 'arachide', 'anacarde', 'mangue'],
  },
  'GN': {
    'Conakry':     ['tomate', 'oignon', 'piment', 'laitue', 'gombo'],
    'Boké':        ['riz', 'arachide', 'mangue', 'anacarde'],
    'Fria':        ['riz', 'banane', 'manioc', 'palmier à huile'],
    'Boffa':       ['riz', 'palmier à huile', 'anacarde', 'mangue'],
    'Gaoual':      ['mil', 'sorgho', 'arachide'],
    'Koundara':    ['mil', 'sorgho', 'arachide'],
    'Coyah':       ['tomate', 'oignon', 'riz', 'banane', 'ananas'],
    'Dubréka':     ['tomate', 'riz', 'palmier à huile'],
    'Forécariah':  ['riz', 'palmier à huile', 'banane'],
    'Kindia':      ['banane', 'mangue', 'ananas', 'tomate', 'agrumes'],
    'Télimélé':    ['riz', 'fonio', 'agrumes', 'café'],
    'Labé':        ['pomme de terre', 'oignon', 'tomate', 'fonio'],
    'Dalaba':      ['pomme de terre', 'tomate', 'fraise', 'maraîchage'],
    'Koubia':      ['fonio', 'maïs'],
    'Lélouma':     ['pomme de terre', 'oignon'],
    'Mali':        ['fonio', 'mil'],
    'Pita':        ['pomme de terre', 'oignon', 'tomate', 'fonio'],
    'Tougué':      ['fonio', 'maïs'],
    'Mamou':       ['fonio', 'riz', 'maïs', 'pomme de terre'],
    'Dinguiraye':  ['arachide', 'maïs', 'riz'],
    'Kankan':      ['riz', 'maïs', 'arachide', 'coton'],
    'Faranah':     ['riz', 'maïs', 'arachide', 'manioc'],
    'Kissidougou': ['riz', 'café', 'cacao', 'palmier à huile'],
    'Kérouané':    ['riz', 'café', 'cacao'],
    'Kouroussa':   ['riz', 'maïs', 'arachide'],
    'Mandiana':    ['riz', 'maïs', 'arachide', 'mangue'],
    'Siguiri':     ['riz', 'maïs', 'mangue', 'arachide'],
    'Nzérékoré':   ['riz', 'café', 'cacao', 'palmier à huile', 'hévéa'],
    'Beyla':       ['riz', 'café', 'cacao', 'hévéa'],
    'Guéckédou':   ['riz', 'café', 'cacao', 'banane'],
    'Lola':        ['riz', 'café', 'cacao', 'hévéa'],
    'Macenta':     ['riz', 'café', 'cacao', 'palmier à huile'],
    'Yomou':       ['riz', 'café', 'cacao', 'hévéa'],
  },
  'CI': {
    'Abidjan': ['tomate', 'oignon', 'piment', 'laitue', 'gombo'],
    'Yamoussoukro': ['cacao', 'café', 'riz', 'igname', 'manioc'],
    'Bouaké': ['anacarde', 'coton', 'riz', 'igname', 'maïs'],
    'San-Pédro': ['cacao', 'café', 'hévéa', 'palmier à huile'],
    'Daloa': ['cacao', 'café', 'riz', 'banane plantain'],
    'Korhogo': ['coton', 'anacarde', 'riz', 'maïs', 'mangue'],
    'Man': ['riz', 'café', 'cacao', 'banane plantain'],
    'Gagnoa': ['cacao', 'café', 'hévéa', 'banane plantain'],
    'Abengourou': ['cacao', 'café', 'palmier à huile', 'hévéa'],
    'Divo': ['cacao', 'hévéa', 'palmier à huile', 'banane plantain'],
    'Odienné': ['anacarde', 'coton', 'riz', 'mangue'],
    'Bondoukou': ['anacarde', 'igname', 'maïs', 'riz'],
    'Séguéla': ['anacarde', 'riz', 'maïs', 'coton'],
    'Agboville': ['cacao', 'hévéa', 'palmier à huile', 'banane plantain'],
    'Dabou': ['palmier à huile', 'hévéa', 'tomate', 'oignon'],
    'Dimbokro': ['cacao', 'café', 'igname', 'manioc'],
    'Touba': ['riz', 'maïs', 'anacarde', 'coton'],
    'Bongouanou': ['cacao', 'café', 'igname', 'banane plantain'],
    'Sassandra': ['cacao', 'hévéa', 'palmier à huile', 'café'],
    'Soubré': ['cacao', 'hévéa', 'palmier à huile', 'café'],
  },
};

// --- Crop prices (CFA/kg for SN/CI, GNF/kg for GN) ---

const CROP_PRICES_XOF: Record<string, { min: number; max: number }> = {
  'riz': { min: 300, max: 450 },
  'mil': { min: 200, max: 350 },
  'maïs': { min: 175, max: 300 },
  'sorgho': { min: 175, max: 275 },
  'fonio': { min: 500, max: 800 },
  'arachide': { min: 300, max: 500 },
  'niébé': { min: 350, max: 600 },
  'tomate': { min: 200, max: 500 },
  'oignon': { min: 150, max: 400 },
  'piment': { min: 500, max: 1200 },
  'gombo': { min: 300, max: 700 },
  'laitue': { min: 200, max: 400 },
  'chou': { min: 150, max: 350 },
  'patate douce': { min: 200, max: 350 },
  'coton': { min: 250, max: 300 },
  'canne à sucre': { min: 50, max: 100 },
  'gomme arabique': { min: 1000, max: 2500 },
  'anacarde': { min: 500, max: 1000 },
  'mangue': { min: 150, max: 400 },
  'pastèque': { min: 75, max: 200 },
  'palmier à huile': { min: 400, max: 700 },
  'manioc': { min: 100, max: 250 },
  'igname': { min: 200, max: 500 },
  'banane': { min: 150, max: 350 },
  'banane plantain': { min: 150, max: 400 },
  'ananas': { min: 200, max: 500 },
  'agrumes': { min: 200, max: 400 },
  'pomme de terre': { min: 300, max: 600 },
  'café': { min: 1000, max: 2000 },
  'cacao': { min: 800, max: 1500 },
  'hévéa': { min: 300, max: 600 },
};

// GNF prices are roughly 14x XOF (1 XOF ≈ 14 GNF as of early 2026)
const GNF_MULTIPLIER = 14;

// --- Suppliers per country ---

interface SupplierData {
  name: string;
  phoneNumber: string;
  region: string;
  countryId: string;
  products: string[];
}

const SUPPLIERS: SupplierData[] = [
  // --- Senegal ---
  { name: 'Agri-Plus Dakar', phoneNumber: '+221001234501', region: 'Dakar', countryId: 'SN', products: ['semences maraîchères', 'engrais NPK', 'pesticides'] },
  { name: 'SenSemences SA', phoneNumber: '+221001234502', region: 'Dakar', countryId: 'SN', products: ['semences certifiées', 'engrais organique'] },
  { name: 'Phyto-Protect Niayes', phoneNumber: '+221001234503', region: 'Dakar', countryId: 'SN', products: ['pesticides', 'fongicides', 'herbicides'] },
  { name: 'Comptoir Agricole de Thiès', phoneNumber: '+221001234504', region: 'Thiès', countryId: 'SN', products: ['semences maraîchères', 'engrais', 'outils agricoles'] },
  { name: 'Niayes Agro-Fournitures', phoneNumber: '+221001234505', region: 'Thiès', countryId: 'SN', products: ['irrigation goutte-à-goutte', 'paillis', 'semences'] },
  { name: 'Saloum Intrants', phoneNumber: '+221001234506', region: 'Kaolack', countryId: 'SN', products: ['semences arachide', 'engrais', 'pesticides'] },
  { name: 'Agro-Services Kaolack', phoneNumber: '+221001234507', region: 'Kaolack', countryId: 'SN', products: ['semences mil', 'engrais NPK', 'fongicides'] },
  { name: 'Walo Agri-Business', phoneNumber: '+221001234508', region: 'Saint-Louis', countryId: 'SN', products: ['semences riz', 'engrais urée', 'herbicides'] },
  { name: 'Delta Intrants', phoneNumber: '+221001234509', region: 'Saint-Louis', countryId: 'SN', products: ['matériel irrigation', 'semences tomate', 'engrais'] },
  { name: 'Casamance Agro', phoneNumber: '+221001234510', region: 'Ziguinchor', countryId: 'SN', products: ['semences riz', 'engrais organique', 'outils'] },
  { name: 'Diola Intrants', phoneNumber: '+221001234511', region: 'Ziguinchor', countryId: 'SN', products: ['semences anacarde', 'pesticides', 'engrais'] },
  { name: 'Fouladou Agri-Services', phoneNumber: '+221001234512', region: 'Kolda', countryId: 'SN', products: ['semences riz', 'engrais', 'produits phyto'] },
  { name: 'Kolda Intrants Bio', phoneNumber: '+221001234513', region: 'Kolda', countryId: 'SN', products: ['engrais organique', 'biopesticides', 'semences'] },
  { name: 'Tamba Agro-Distribution', phoneNumber: '+221001234514', region: 'Tambacounda', countryId: 'SN', products: ['semences coton', 'engrais', 'pesticides'] },
  { name: 'Est Intrants', phoneNumber: '+221001234515', region: 'Tambacounda', countryId: 'SN', products: ['semences maïs', 'herbicides', 'engrais NPK'] },
  { name: 'Baol Agri-Fournitures', phoneNumber: '+221001234516', region: 'Diourbel', countryId: 'SN', products: ['semences arachide', 'engrais', 'fongicides'] },
  { name: 'Diourbel Intrants', phoneNumber: '+221001234517', region: 'Diourbel', countryId: 'SN', products: ['semences mil', 'engrais organique', 'pesticides'] },
  { name: 'Fouta Agri-Services', phoneNumber: '+221001234518', region: 'Matam', countryId: 'SN', products: ['semences riz', 'engrais urée', 'matériel irrigation'] },
  { name: 'Sine-Saloum Intrants', phoneNumber: '+221001234519', region: 'Fatick', countryId: 'SN', products: ['semences arachide', 'engrais', 'semences mil'] },
  { name: 'Kaffrine Agro-Plus', phoneNumber: '+221001234520', region: 'Kaffrine', countryId: 'SN', products: ['semences arachide', 'engrais NPK', 'pesticides'] },
  { name: 'Sédhiou Agri-Commerce', phoneNumber: '+221001234521', region: 'Sédhiou', countryId: 'SN', products: ['semences riz', 'engrais', 'produits phyto'] },
  { name: 'Kédougou Intrants', phoneNumber: '+221001234522', region: 'Kédougou', countryId: 'SN', products: ['semences maïs', 'engrais', 'semences fonio'] },
  { name: 'Louga Agri-Services', phoneNumber: '+221001234523', region: 'Louga', countryId: 'SN', products: ['semences niébé', 'aliments bétail', 'engrais'] },

  // --- Guinea ---
  { name: 'Conakry Agri-Plus', phoneNumber: '+224001000101', region: 'Conakry', countryId: 'GN', products: ['semences maraîchères', 'engrais NPK', 'pesticides'] },
  { name: 'Kindia Intrants', phoneNumber: '+224001000102', region: 'Kindia', countryId: 'GN', products: ['semences banane', 'engrais organique', 'outils'] },
  { name: 'Kankan Agro-Services', phoneNumber: '+224001000103', region: 'Kankan', countryId: 'GN', products: ['semences riz', 'engrais', 'herbicides'] },
  { name: 'Labé Fournitures Agricoles', phoneNumber: '+224001000104', region: 'Labé', countryId: 'GN', products: ['semences pomme de terre', 'engrais', 'fongicides'] },
  { name: 'Nzérékoré Agri-Commerce', phoneNumber: '+224001000105', region: 'Nzérékoré', countryId: 'GN', products: ['semences café', 'engrais', 'produits phyto'] },
  { name: 'Fria Agri-Services', phoneNumber: '+224001000106', region: 'Fria', countryId: 'GN', products: ['semences riz', 'engrais', 'outils'] },
  { name: 'Coyah Maraîchage', phoneNumber: '+224001000107', region: 'Coyah', countryId: 'GN', products: ['semences maraîchères', 'engrais NPK', 'pesticides'] },
  { name: 'Siguiri Agro-Commerce', phoneNumber: '+224001000108', region: 'Siguiri', countryId: 'GN', products: ['semences riz', 'engrais', 'herbicides'] },
  { name: 'Guéckédou Intrants', phoneNumber: '+224001000109', region: 'Guéckédou', countryId: 'GN', products: ['semences café', 'cacao', 'engrais', 'fongicides'] },
  { name: 'Boffa Agri-Services', phoneNumber: '+224001000110', region: 'Boffa', countryId: 'GN', products: ['semences riz', 'engrais', 'pesticides'] },
  { name: 'Boké Intrants', phoneNumber: '+224001000111', region: 'Boké', countryId: 'GN', products: ['semences riz', 'engrais NPK', 'herbicides'] },
  { name: 'Mamou Agro-Commerce', phoneNumber: '+224001000112', region: 'Mamou', countryId: 'GN', products: ['semences fonio', 'engrais', 'outils'] },
  { name: 'Dalaba Fournitures', phoneNumber: '+224001000113', region: 'Dalaba', countryId: 'GN', products: ['semences pomme de terre', 'engrais organique', 'fongicides'] },
  { name: 'Faranah Agri-Plus', phoneNumber: '+224001000114', region: 'Faranah', countryId: 'GN', products: ['semences riz', 'engrais', 'herbicides'] },
  { name: 'Kissidougou Agro-Services', phoneNumber: '+224001000115', region: 'Kissidougou', countryId: 'GN', products: ['semences café', 'engrais', 'pesticides'] },
  { name: 'Kouroussa Intrants', phoneNumber: '+224001000116', region: 'Kouroussa', countryId: 'GN', products: ['semences riz', 'engrais NPK', 'outils'] },
  { name: 'Beyla Agri-Commerce', phoneNumber: '+224001000117', region: 'Beyla', countryId: 'GN', products: ['semences café', 'cacao', 'engrais'] },
  { name: 'Macenta Fournitures Agricoles', phoneNumber: '+224001000118', region: 'Macenta', countryId: 'GN', products: ['semences café', 'engrais', 'fongicides'] },
  { name: 'Télimélé Agri-Services', phoneNumber: '+224001000119', region: 'Télimélé', countryId: 'GN', products: ['semences riz', 'engrais organique', 'outils'] },

  // --- Ivory Coast ---
  { name: 'Abidjan Agro-Plus', phoneNumber: '+2250001000101', region: 'Abidjan', countryId: 'CI', products: ['semences maraîchères', 'engrais NPK', 'pesticides'] },
  { name: 'Bouaké Intrants', phoneNumber: '+2250001000102', region: 'Bouaké', countryId: 'CI', products: ['semences riz', 'engrais', 'herbicides'] },
  { name: 'San-Pédro Cacao Services', phoneNumber: '+2250001000103', region: 'San-Pédro', countryId: 'CI', products: ['intrants cacao', 'fongicides', 'engrais'] },
  { name: 'Korhogo Agri-Distribution', phoneNumber: '+2250001000104', region: 'Korhogo', countryId: 'CI', products: ['semences coton', 'engrais', 'pesticides'] },
  { name: 'Daloa Fournitures', phoneNumber: '+2250001000105', region: 'Daloa', countryId: 'CI', products: ['intrants cacao', 'engrais organique', 'outils'] },
];

// --- Helpers ---

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomPrice(cropName: string, countryId: string): number {
  const range = CROP_PRICES_XOF[cropName];
  if (!range) return 300;
  const basePrice = Math.round(randomInt(range.min, range.max) / 25) * 25;
  return countryId === 'GN' ? basePrice * GNF_MULTIPLIER : basePrice;
}

// --- Main seed function ---

const DAY_MS = 24 * 60 * 60 * 1000;

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * DAY_MS);
}

// The countries, regions and crops are real, and the app needs them. Deletes nothing.
async function loadReferenceData(): Promise<{ regionMap: Map<string, string>; cropMap: Map<string, string> }> {
  // Create countries
  console.warn('Creating countries...');
  for (const c of COUNTRIES) {
    await prisma.country.upsert({
      where: { id: c.id },
      update: { name: c.name, nameFr: c.nameFr, currency: c.currency, phonePrefix: c.phonePrefix },
      create: { id: c.id, name: c.name, nameFr: c.nameFr, currency: c.currency, phonePrefix: c.phonePrefix },
    });
  }
  console.warn(`  Created ${COUNTRIES.length} countries`);

  // Create regions per country
  console.warn('Creating regions...');
  const regionMap = new Map<string, string>(); // "countryId:regionName" -> regionId
  for (const [countryId, regions] of Object.entries(COUNTRY_REGIONS)) {
    for (const name of regions) {
      const region = await prisma.region.upsert({
        where: { name_countryId: { name, countryId } },
        update: {},
        create: { name, countryId },
      });
      regionMap.set(`${countryId}:${name}`, region.id);
    }
  }
  console.warn(`  Created ${regionMap.size} regions`);

  // Create crops
  console.warn('Creating crops...');
  const cropMap = new Map<string, string>();
  for (const [name, category] of Object.entries(CROP_CATEGORIES)) {
    const crop = await prisma.crop.upsert({
      where: { name },
      update: { category },
      create: { name, category },
    });
    cropMap.set(name, crop.id);
  }
  console.warn(`  Created ${cropMap.size} crops`);

  // Create region-crop associations
  console.warn('Creating region-crop associations...');
  let regionCropCount = 0;
  for (const [countryId, regionCropsMap] of Object.entries(REGION_CROPS)) {
    for (const [regionName, crops] of Object.entries(regionCropsMap)) {
      const regionId = regionMap.get(`${countryId}:${regionName}`);
      if (!regionId) continue;

      for (const cropName of crops) {
        const cropId = cropMap.get(cropName);
        if (!cropId) continue;

        await prisma.regionCrop.upsert({
          where: { regionId_cropId: { regionId, cropId } },
          update: {},
          create: { regionId, cropId },
        });
        regionCropCount++;
      }
    }
  }
  console.warn(`  Created ${regionCropCount} region-crop associations`);
  return { regionMap, cropMap };
}

// Every table that can hold rows while all the others are empty.
async function holdsData(): Promise<boolean> {
  const counts = await Promise.all([
    prisma.country.count(),
    prisma.crop.count(),
    prisma.partner.count(),
    prisma.phoneAccount.count(),
    prisma.allowedPhone.count(),
    prisma.accessRequest.count(),
    prisma.auditLog.count(),
    prisma.failedMessage.count(),
  ]);
  return counts.some((count) => count > 0);
}

async function main() {
  if (process.env.SEED_REFERENCE_ONLY === '1') {
    // Only adds what is missing, so it is safe on any database and after a run
    // that stopped half way.
    await loadReferenceData();
    console.warn('Reference data only: no prices, suppliers or test users.');
    return;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed: NODE_ENV is "production" and the seed deletes all existing data.');
  }
  // The full seed deletes the existing rows first, so it needs an empty database
  // or an explicit order.
  if (process.env.SEED_RESET !== '1' && (await holdsData())) {
    throw new Error(
      'Refusing to seed: this database already holds data, and the seed would delete it, users included. ' +
      'Set SEED_RESET=1 to do that on purpose.',
    );
  }

  console.warn('Seeding database...');

  // Clear existing data (reverse dependency order)
  console.warn('Clearing existing data...');
  await prisma.$transaction([
    prisma.buyerContact.deleteMany(),
    prisma.buyerOffering.deleteMany(),
    prisma.marketplaceBuyer.deleteMany(),
    prisma.accessRequest.deleteMany(),
    prisma.allowedPhone.deleteMany(),
    prisma.failedMessage.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.priceAlert.deleteMany(),
    prisma.agentReferral.deleteMany(),
    prisma.referral.deleteMany(),
    prisma.partner.deleteMany(),
    prisma.supplier.deleteMany(),
    prisma.diagnosisEvent.deleteMany(),
    prisma.marketPrice.deleteMany(),
    prisma.message.deleteMany(),
    prisma.conversation.deleteMany(),
    prisma.userCrop.deleteMany(),
    prisma.regionCrop.deleteMany(),
    prisma.phoneAccount.updateMany({ data: { activeProfileId: null } }),
    prisma.profile.deleteMany(),
    prisma.phoneAccount.deleteMany(),
    prisma.crop.deleteMany(),
    prisma.region.deleteMany(),
    prisma.country.deleteMany(),
  ]);

  const { regionMap, cropMap } = await loadReferenceData();

  // Everything below is invented sample data.
  // Create market prices
  console.warn('Creating market prices...');
  const recordedAt = new Date('2026-02-15T12:00:00Z');
  let priceCount = 0;
  for (const [countryId, regionCropsMap] of Object.entries(REGION_CROPS)) {
    for (const [regionName, crops] of Object.entries(regionCropsMap)) {
      const regionId = regionMap.get(`${countryId}:${regionName}`);
      if (!regionId) continue;

      for (const cropName of crops) {
        const cropId = cropMap.get(cropName);
        if (!cropId) continue;

        await prisma.marketPrice.create({
          data: {
            cropId,
            regionId,
            pricePerKg: randomPrice(cropName, countryId),
            source: 'Données d\'exemple',
            recordedAt,
          },
        });
        priceCount++;
      }
    }
  }
  console.warn(`  Created ${priceCount} market prices`);

  // Create suppliers
  console.warn('Creating suppliers...');
  let supplierCount = 0;
  for (const s of SUPPLIERS) {
    const regionId = regionMap.get(`${s.countryId}:${s.region}`);
    if (!regionId) continue;

    await prisma.supplier.upsert({
      where: { phoneNumber: s.phoneNumber },
      update: { name: s.name, products: s.products, regionId },
      create: {
        name: s.name,
        phoneNumber: s.phoneNumber,
        regionId,
        products: s.products,
        isActive: true,
      },
    });
    supplierCount++;
  }
  console.warn(`  Created ${supplierCount} suppliers`);

  // Fresh market prices (today — for real-market data)
  console.warn('Creating fresh market prices...');

  interface PriceEntry {
    country: string;
    region: string;
    crop: string;
    price: number;
  }

  const FRESH_DATE = new Date('2026-03-03T08:00:00Z');
  const STALE_DATE = new Date('2026-01-01T08:00:00Z');

  const FRESH_PRICES: PriceEntry[] = [
    // Senegal (XOF/kg)
    { country: 'SN', region: 'Dakar', crop: 'tomate', price: 350 },
    { country: 'SN', region: 'Dakar', crop: 'oignon', price: 250 },
    { country: 'SN', region: 'Dakar', crop: 'piment', price: 800 },
    { country: 'SN', region: 'Dakar', crop: 'gombo', price: 450 },
    { country: 'SN', region: 'Dakar', crop: 'laitue', price: 300 },
    { country: 'SN', region: 'Thiès', crop: 'tomate', price: 300 },
    { country: 'SN', region: 'Thiès', crop: 'oignon', price: 200 },
    { country: 'SN', region: 'Thiès', crop: 'chou', price: 200 },
    { country: 'SN', region: 'Thiès', crop: 'gombo', price: 400 },
    { country: 'SN', region: 'Saint-Louis', crop: 'riz', price: 380 },
    { country: 'SN', region: 'Saint-Louis', crop: 'tomate', price: 420 },
    { country: 'SN', region: 'Saint-Louis', crop: 'oignon', price: 280 },
    { country: 'SN', region: 'Kaolack', crop: 'arachide', price: 425 },
    { country: 'SN', region: 'Kaolack', crop: 'mil', price: 275 },
    { country: 'SN', region: 'Kaolack', crop: 'niébé', price: 500 },
    { country: 'SN', region: 'Ziguinchor', crop: 'riz', price: 350 },
    { country: 'SN', region: 'Ziguinchor', crop: 'anacarde', price: 750 },
    { country: 'SN', region: 'Ziguinchor', crop: 'mangue', price: 200 },
    // Guinea (GNF/kg)
    { country: 'GN', region: 'Conakry', crop: 'tomate', price: 5600 },
    { country: 'GN', region: 'Conakry', crop: 'oignon', price: 4200 },
    { country: 'GN', region: 'Conakry', crop: 'piment', price: 14000 },
    { country: 'GN', region: 'Kindia', crop: 'banane', price: 3000 },
    { country: 'GN', region: 'Kindia', crop: 'mangue', price: 4500 },
    { country: 'GN', region: 'Kindia', crop: 'ananas', price: 7000 },
    { country: 'GN', region: 'Kankan', crop: 'riz', price: 5600 },
    { country: 'GN', region: 'Kankan', crop: 'maïs', price: 4200 },
    { country: 'GN', region: 'Kankan', crop: 'arachide', price: 7000 },
    { country: 'GN', region: 'Labé', crop: 'pomme de terre', price: 7000 },
    { country: 'GN', region: 'Labé', crop: 'oignon', price: 5600 },
    { country: 'GN', region: 'Labé', crop: 'fonio', price: 8400 },
    // Guinea — additional regions (GNF/kg)
    { country: 'GN', region: 'Boffa', crop: 'riz', price: 13000 },
    { country: 'GN', region: 'Boffa', crop: 'palmier à huile', price: 16000 },
    { country: 'GN', region: 'Boffa', crop: 'anacarde', price: 10000 },
    { country: 'GN', region: 'Boffa', crop: 'mangue', price: 5000 },
    { country: 'GN', region: 'Boké', crop: 'riz', price: 14000 },
    { country: 'GN', region: 'Boké', crop: 'arachide', price: 16000 },
    { country: 'GN', region: 'Boké', crop: 'mangue', price: 5500 },
    { country: 'GN', region: 'Boké', crop: 'anacarde', price: 9000 },
    { country: 'GN', region: 'Mamou', crop: 'fonio', price: 9000 },
    { country: 'GN', region: 'Mamou', crop: 'riz', price: 13500 },
    { country: 'GN', region: 'Mamou', crop: 'maïs', price: 8500 },
    { country: 'GN', region: 'Mamou', crop: 'pomme de terre', price: 6500 },
    { country: 'GN', region: 'Faranah', crop: 'riz', price: 12500 },
    { country: 'GN', region: 'Faranah', crop: 'maïs', price: 8000 },
    { country: 'GN', region: 'Faranah', crop: 'arachide', price: 15000 },
    { country: 'GN', region: 'Faranah', crop: 'manioc', price: 4000 },
    { country: 'GN', region: 'Nzérékoré', crop: 'riz', price: 13000 },
    { country: 'GN', region: 'Nzérékoré', crop: 'café', price: 28000 },
    { country: 'GN', region: 'Nzérékoré', crop: 'cacao', price: 18000 },
    { country: 'GN', region: 'Nzérékoré', crop: 'palmier à huile', price: 17000 },
    { country: 'GN', region: 'Siguiri', crop: 'riz', price: 14000 },
    { country: 'GN', region: 'Siguiri', crop: 'maïs', price: 9000 },
    { country: 'GN', region: 'Siguiri', crop: 'mangue', price: 4500 },
    { country: 'GN', region: 'Siguiri', crop: 'arachide', price: 16000 },
    { country: 'GN', region: 'Dalaba', crop: 'pomme de terre', price: 7000 },
    { country: 'GN', region: 'Dalaba', crop: 'tomate', price: 6000 },
    { country: 'GN', region: 'Kissidougou', crop: 'riz', price: 12000 },
    { country: 'GN', region: 'Kissidougou', crop: 'café', price: 27000 },
    { country: 'GN', region: 'Kissidougou', crop: 'cacao', price: 17000 },
    { country: 'GN', region: 'Kissidougou', crop: 'palmier à huile', price: 16000 },
    // Ivory Coast (XOF/kg)
    { country: 'CI', region: 'Abidjan', crop: 'tomate', price: 400 },
    { country: 'CI', region: 'Abidjan', crop: 'oignon', price: 300 },
    { country: 'CI', region: 'Abidjan', crop: 'gombo', price: 500 },
    { country: 'CI', region: 'Bouaké', crop: 'riz', price: 350 },
    { country: 'CI', region: 'Bouaké', crop: 'igname', price: 350 },
    { country: 'CI', region: 'Bouaké', crop: 'maïs', price: 250 },
    { country: 'CI', region: 'Korhogo', crop: 'anacarde', price: 700 },
    { country: 'CI', region: 'Korhogo', crop: 'coton', price: 275 },
    { country: 'CI', region: 'Korhogo', crop: 'mangue', price: 250 },
    { country: 'CI', region: 'San-Pédro', crop: 'cacao', price: 1200 },
    { country: 'CI', region: 'San-Pédro', crop: 'palmier à huile', price: 550 },
  ];

  const STALE_PRICES: PriceEntry[] = [
    // Old prices (>30 days) — for staleness warning tests
    { country: 'SN', region: 'Dakar', crop: 'tomate', price: 280 },
    { country: 'SN', region: 'Saint-Louis', crop: 'riz', price: 340 },
  ];

  let freshPriceCount = 0;
  for (const entry of FRESH_PRICES) {
    const regionId = regionMap.get(`${entry.country}:${entry.region}`);
    const cropId = cropMap.get(entry.crop);
    if (!regionId || !cropId) continue;
    await prisma.marketPrice.create({
      data: { cropId, regionId, pricePerKg: entry.price, source: 'Données d\'exemple', recordedAt: FRESH_DATE },
    });
    freshPriceCount++;
  }

  let stalePriceCount = 0;
  for (const entry of STALE_PRICES) {
    const regionId = regionMap.get(`${entry.country}:${entry.region}`);
    const cropId = cropMap.get(entry.crop);
    if (!regionId || !cropId) continue;
    await prisma.marketPrice.create({
      data: { cropId, regionId, pricePerKg: entry.price, source: 'Données d\'exemple (périmées)', recordedAt: STALE_DATE },
    });
    stalePriceCount++;
  }
  console.warn(`  Created ${freshPriceCount} fresh + ${stalePriceCount} stale market prices`);

  // Test users + DiagnosisEvent fixtures
  console.warn('Creating test users and DiagnosisEvent fixtures...');

  const testUserData = [
    { phone: '221001000001', name: 'Moussa Diallo', countryId: 'SN', regionName: 'Kaolack' },
    { phone: '221001000002', name: 'Fatou Ndiaye', countryId: 'SN', regionName: 'Thiès' },
    { phone: '224001000001', name: 'Ibrahima Bah', countryId: 'GN', regionName: 'Kindia' },
  ];

  const testUsers: Array<{ id: string; phone: string }> = [];
  for (const u of testUserData) {
    const regionId = regionMap.get(`${u.countryId}:${u.regionName}`);
    // One phone line with one profile, as onboarding creates them.
    const account = await prisma.phoneAccount.create({
      data: { phoneNumber: u.phone, countryId: u.countryId },
    });
    const profile = await prisma.profile.create({
      data: {
        accountId: account.id,
        displayName: u.name,
        role: 'farmer',
        language: 'fr',
        onboardingState: 'ACTIVE',
        regionId: regionId ?? null,
      },
    });
    await prisma.phoneAccount.update({
      where: { id: account.id },
      data: { activeProfileId: profile.id },
    });
    testUsers.push({ id: profile.id, phone: u.phone });
  }

  const [moussa, fatou, ibrahima] = testUsers;

  // 4 DiagnosisEvent fixtures covering all scheduler states
  const diagnosisFixtures = [
    {
      // PENDING — due in a week
      profileId: moussa.id,
      diagnosisText: 'Mildiou détecté sur tomate. Traitement recommandé : fongicide cuivrique (bouillie bordelaise), 3 applications à 7 jours d\'intervalle.',
      followUpAt: daysFromNow(7),
      followUpSentAt: null,
      feedbackResult: null,
    },
    {
      // PENDING — due in two weeks
      profileId: fatou.id,
      diagnosisText: 'Doryphore détecté sur pomme de terre. Traitement : Bacillus thuringiensis var. tenebrionis, application en soirée.',
      followUpAt: daysFromNow(14),
      followUpSentAt: null,
      feedbackResult: null,
    },
    {
      // SENT_AWAITING_FEEDBACK — follow-up sent, waiting for user reply
      profileId: moussa.id,
      diagnosisText: 'Cercosporiose du bananier détectée. Retirer les feuilles malades, appliquer fongicide systémique.',
      followUpAt: new Date('2026-02-20T08:00:00Z'),
      followUpSentAt: new Date('2026-02-27T10:00:00Z'),
      feedbackResult: null,
    },
    {
      // COMPLETED — fully resolved
      profileId: ibrahima.id,
      diagnosisText: 'Cercosporiose du bananier. Traitement : enlèvement des feuilles malades et application fongicide.',
      followUpAt: new Date('2026-02-17T08:00:00Z'),
      followUpSentAt: new Date('2026-02-24T09:00:00Z'),
      feedbackResult: 'oui',
    },
  ];

  let diagnosisCount = 0;
  for (const fixture of diagnosisFixtures) {
    const conversation = await prisma.conversation.create({
      data: { profileId: fixture.profileId, state: 'idle' },
    });
    await prisma.diagnosisEvent.create({
      data: {
        profileId: fixture.profileId,
        conversationId: conversation.id,
        diagnosisText: fixture.diagnosisText,
        followUpAt: fixture.followUpAt,
        followUpSentAt: fixture.followUpSentAt,
        feedbackResult: fixture.feedbackResult,
      },
    });
    diagnosisCount++;
  }
  console.warn(`  Created ${testUsers.length} test users + ${diagnosisCount} DiagnosisEvent fixtures`);

  // Summary
  console.warn('\nSeed complete:');
  console.warn(`  Countries:       ${COUNTRIES.length}`);
  console.warn(`  Regions:         ${regionMap.size}`);
  console.warn(`  Crops:           ${cropMap.size}`);
  console.warn(`  RegionCrops:     ${await prisma.regionCrop.count()}`);
  console.warn(`  MarketPrices:    ${priceCount} (base) + ${freshPriceCount} (fresh) + ${stalePriceCount} (stale)`);
  console.warn(`  Suppliers:       ${supplierCount}`);
  console.warn(`  TestUsers:       ${testUsers.length}`);
  console.warn(`  DiagnosisEvents: ${diagnosisCount}`);
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
