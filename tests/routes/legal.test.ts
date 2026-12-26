import { describe, it, expect } from 'vitest';
import { contact } from '../../src/routes/contact.js';
import { legal } from '../../src/routes/legal.js';
import { CONTACT_EMAIL } from '../../src/lib/constants.js';
import { ACCOUNT_DELETION_COMMAND, detectDeletionIntent } from '../../src/lib/intent.js';

async function page(route: typeof legal, path: string): Promise<string> {
  const res = await route.request(path);
  expect(res.status).toBe(200);
  return res.text();
}

const privacyPage = () => page(legal, '/privacy');

// One numbered section of the privacy page, from its heading to the next one.
async function privacySection(number: number): Promise<string> {
  const html = await privacyPage();
  const start = html.indexOf(`<h2>${number}.`);
  expect(start).toBeGreaterThan(-1);
  const end = html.indexOf('<h2>', start + 1);
  return html.slice(start, end === -1 ? undefined : end);
}

describe('GET /privacy', () => {
  describe('deletion', () => {
    it('shows a command that the bot really accepts', async () => {
      expect(detectDeletionIntent(ACCOUNT_DELETION_COMMAND)).toBe(true);
      expect(await privacySection(7)).toContain(`<strong>${ACCOUNT_DELETION_COMMAND}</strong>`);
    });

    it('does not show the bare word the bot ignores', async () => {
      expect(detectDeletionIntent('SUPPRIMER')).toBe(false);
      expect(await privacyPage()).not.toContain('<strong>SUPPRIMER</strong>');
    });

    it('sends everyone who cannot use the command to the contact address', async () => {
      const rights = await privacySection(7);
      for (const situation of ['encore en attente', 'refus\u00e9e', 'retir\u00e9']) {
        expect(rights).toContain(situation);
      }
      expect(rights).toContain(CONTACT_EMAIL);
    });

    it('says what remains after an erasure', async () => {
      expect(await privacySection(6)).toContain('Trace d\'un effacement');
    });
  });

  describe('contact address', () => {
    it('is the one the contact page shows', async () => {
      expect(await privacySection(10)).toContain(CONTACT_EMAIL);
      expect(await page(contact, '/contact')).toContain(`mailto:${CONTACT_EMAIL}`);
    });

    it('no longer uses the address on a domain that receives no mail', async () => {
      expect(await privacyPage()).not.toContain('privacy@agrigui.ai');
    });
  });

  it('lists what the service stores', async () => {
    const collected = await privacySection(2);
    for (const item of [
      'Nom de profil',
      'localit\u00e9',
      'Position partag\u00e9e',
      'code de parrainage',
      'R\u00e9ponses non remises',
    ]) {
      expect(collected).toContain(item);
    }
  });

  it('names every third party that receives data', async () => {
    const thirdParties = await privacySection(4);
    for (const processor of [
      'WhatsApp / Meta',
      'Anthropic',
      'OpenAI',
      'Neon',
      'Render',
      'Open-Meteo',
      'Google Fonts',
    ]) {
      expect(thirdParties).toContain(processor);
    }
  });

  it('says who can see a profile, including the referring agent', async () => {
    const storage = await privacySection(5);
    expect(storage).toContain('administrateur');
    expect(storage).toContain('agent de vulgarisation');
    expect(storage).toContain('quatre derniers chiffres');

    const sharing = await privacySection(8);
    expect(sharing).toContain('agent de');
    expect(sharing).not.toContain('uniquement avec les prestataires');
  });

  it('says what remains in the history after a photo or voice note', async () => {
    const retention = await privacySection(6);
    expect(retention).toContain('ne sont pas conserv\u00e9s');
    expect(retention).toContain('texte transcrit');
    expect(retention).toContain('identifiant WhatsApp de la photo');
    expect(retention).not.toContain('non conserv\u00e9es apr\u00e8s traitement');
  });

  it('does not promise a WhatsApp notification of policy changes', async () => {
    const changes = await privacySection(9);
    expect(changes).not.toContain('inform\u00e9');
    expect(changes).toContain('date de derni\u00e8re mise \u00e0 jour');
  });
});

describe('last-updated dates', () => {
  it('are set per page', async () => {
    expect(await privacyPage()).toContain('Derni\u00e8re mise \u00e0 jour : 26 d\u00e9cembre 2026');
    expect(await page(legal, '/terms')).toContain('Derni\u00e8re mise \u00e0 jour : 19 mars 2026');
  });
});
