import { describe, it, expect } from 'vitest';
import { detectMarketPriceIntent, detectPriceTrendIntent, detectSupplierIntent, detectCreditIntent, detectInsuranceIntent, detectAgentReferralIntent, detectAgentDashboardIntent, detectResetIntent, detectCancelIntent, detectProfileIntent, detectHelpIntent, detectPriceAlertIntent, detectReminderOptOutIntent, detectWeatherAlertOptOutIntent, detectPriceAlertOptOutIntent, detectStopAllIntent, detectPreferencesIntent, detectDeletionIntent, detectWeatherIntent, detectSwitchProfileIntent, detectAddProfileIntent, extractAddProfileName } from '../../src/lib/intent.js';

describe('detectMarketPriceIntent', () => {
  describe('keyword detection', () => {
    it('detects "prix" keyword', () => {
      const result = detectMarketPriceIntent('prix de la tomate');

      expect(result).not.toBeNull();
      expect(result!.crops).toContain('tomate');
    });

    it('detects "combien" keyword', () => {
      const result = detectMarketPriceIntent('combien coute le riz');

      expect(result).not.toBeNull();
      expect(result!.crops).toContain('riz');
    });

    it('detects "tarif" keyword', () => {
      const result = detectMarketPriceIntent('quel est le tarif du mil');

      expect(result).not.toBeNull();
      expect(result!.crops).toContain('mil');
    });

    it('detects "vend" keyword', () => {
      const result = detectMarketPriceIntent('on vend le maïs à combien');

      expect(result).not.toBeNull();
      expect(result!.crops).toContain('maïs');
    });

    it('returns null when no price keyword found', () => {
      const result = detectMarketPriceIntent('Comment traiter les pucerons ?');

      expect(result).toBeNull();
    });

    it('returns null for empty string', () => {
      const result = detectMarketPriceIntent('');

      expect(result).toBeNull();
    });
  });

  describe('crop extraction', () => {
    it('extracts single crop', () => {
      const result = detectMarketPriceIntent('prix du riz');

      expect(result!.crops).toEqual(['riz']);
    });

    it('extracts multiple crops', () => {
      const result = detectMarketPriceIntent('prix du riz et du mil');

      expect(result!.crops).toContain('riz');
      expect(result!.crops).toContain('mil');
      expect(result!.crops).toHaveLength(2);
    });

    it('does not match "riz" inside "prix"', () => {
      const result = detectMarketPriceIntent('prix du marché');

      expect(result).not.toBeNull();
      expect(result!.crops).not.toContain('riz');
    });

    it('matches multi-word crops like "patate douce"', () => {
      const result = detectMarketPriceIntent('prix de la patate douce');

      expect(result!.crops).toContain('patate douce');
    });

    it('returns empty crops when no crop found', () => {
      const result = detectMarketPriceIntent('prix au marché');

      expect(result).not.toBeNull();
      expect(result!.crops).toEqual([]);
    });

    it('handles accented crop names', () => {
      const result = detectMarketPriceIntent('prix du mais');

      expect(result!.crops).toContain('maïs');
    });
  });

  describe('region extraction', () => {
    it('extracts single region', () => {
      const result = detectMarketPriceIntent('prix du riz à Kaolack');

      expect(result!.regions).toEqual(['Kaolack']);
    });

    it('extracts multiple regions', () => {
      const result = detectMarketPriceIntent('prix du riz à Kaolack et Thiès');

      expect(result!.regions).toContain('Kaolack');
      expect(result!.regions).toContain('Thiès');
    });

    it('handles accented region names', () => {
      const result = detectMarketPriceIntent('prix du coton à Kedougou');

      expect(result!.regions).toContain('Kédougou');
    });

    it('handles hyphenated region names', () => {
      const result = detectMarketPriceIntent('prix du riz à Saint-Louis');

      expect(result!.regions).toContain('Saint-Louis');
    });
  });

  describe('comparison detection', () => {
    it('detects comparison with "comparez" keyword', () => {
      const result = detectMarketPriceIntent('comparez les prix du riz');

      expect(result!.type).toBe('comparison');
    });

    it('detects comparison with "entre" keyword', () => {
      const result = detectMarketPriceIntent('prix du riz entre Kaolack et Thiès');

      expect(result!.type).toBe('comparison');
    });

    it('detects comparison when multiple regions present', () => {
      const result = detectMarketPriceIntent('prix du riz à Kaolack et Thiès');

      expect(result!.type).toBe('comparison');
      expect(result!.regions).toHaveLength(2);
    });

    it('returns single_price for simple query', () => {
      const result = detectMarketPriceIntent('prix du riz à Kaolack');

      expect(result!.type).toBe('single_price');
    });
  });

  describe('case insensitivity', () => {
    it('handles uppercase input', () => {
      const result = detectMarketPriceIntent('PRIX DU RIZ');

      expect(result).not.toBeNull();
      expect(result!.crops).toContain('riz');
    });

    it('handles mixed case', () => {
      const result = detectMarketPriceIntent('Prix de la Tomate à Kaolack');

      expect(result!.crops).toContain('tomate');
      expect(result!.regions).toContain('Kaolack');
    });
  });
});

describe('detectSupplierIntent', () => {
  describe('keyword detection', () => {
    it('detects "fournisseur" keyword', () => {
      const result = detectSupplierIntent('fournisseur d\'engrais');

      expect(result).not.toBeNull();
    });

    it('detects "où trouver" keyword', () => {
      const result = detectSupplierIntent('où trouver des engrais');

      expect(result).not.toBeNull();
      expect(result!.products).toContain('engrais');
    });

    it('detects "acheter" keyword', () => {
      const result = detectSupplierIntent('acheter semences');

      expect(result).not.toBeNull();
      expect(result!.products).toContain('semence');
    });

    it('detects "intrant" keyword', () => {
      const result = detectSupplierIntent('je cherche des intrants');

      expect(result).not.toBeNull();
    });

    it('returns null for non-supplier query', () => {
      const result = detectSupplierIntent('Comment traiter les pucerons ?');

      expect(result).toBeNull();
    });

    it('returns null for price query', () => {
      const result = detectSupplierIntent('prix du riz');

      expect(result).toBeNull();
    });

    it('returns null for empty string', () => {
      const result = detectSupplierIntent('');

      expect(result).toBeNull();
    });
  });

  describe('product extraction', () => {
    it('extracts product keywords', () => {
      const result = detectSupplierIntent('fournisseur de semences et engrais');

      expect(result!.products).toContain('semence');
      expect(result!.products).toContain('engrais');
    });

    it('returns empty products when no product keyword found', () => {
      const result = detectSupplierIntent('fournisseur à Kaolack');

      expect(result!.products).toEqual([]);
    });
  });

  describe('region extraction', () => {
    it('extracts region from query', () => {
      const result = detectSupplierIntent('fournisseur à Kaolack');

      expect(result!.regions).toEqual(['Kaolack']);
    });

    it('extracts accented region', () => {
      const result = detectSupplierIntent('acheter engrais a Kedougou');

      expect(result!.regions).toContain('Kédougou');
    });
  });

  describe('accent and case handling', () => {
    it('handles accented input', () => {
      const result = detectSupplierIntent('Où trouver des semences');

      expect(result).not.toBeNull();
      expect(result!.products).toContain('semence');
    });

    it('handles uppercase input', () => {
      const result = detectSupplierIntent('FOURNISSEUR ENGRAIS');

      expect(result).not.toBeNull();
      expect(result!.products).toContain('engrais');
    });
  });
});

describe('detectCreditIntent', () => {
  it('detects "crédit" keyword', () => {
    expect(detectCreditIntent('comment obtenir un crédit agricole ?')).toBe(true);
  });

  it('detects "credit" without accent', () => {
    expect(detectCreditIntent('credit agricole')).toBe(true);
  });

  it('detects "financement" keyword', () => {
    expect(detectCreditIntent('je cherche un financement')).toBe(true);
  });

  it('detects "microfinance" keyword', () => {
    expect(detectCreditIntent('microfinance pour agriculteurs')).toBe(true);
  });

  it('detects "prêt" keyword', () => {
    expect(detectCreditIntent('comment avoir un prêt')).toBe(true);
  });

  it('detects "pret" without accent', () => {
    expect(detectCreditIntent('pret agricole')).toBe(true);
  });

  it('detects "emprunt" keyword', () => {
    expect(detectCreditIntent('faire un emprunt')).toBe(true);
  });

  it('detects "emprunter" keyword', () => {
    expect(detectCreditIntent('je veux emprunter')).toBe(true);
  });

  it('detects "financer" keyword', () => {
    expect(detectCreditIntent('comment financer ma campagne')).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(detectCreditIntent('CRÉDIT AGRICOLE')).toBe(true);
  });

  it('returns false for farming question', () => {
    expect(detectCreditIntent('Comment traiter les pucerons ?')).toBe(false);
  });

  it('returns false for price query', () => {
    expect(detectCreditIntent('prix du riz')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(detectCreditIntent('')).toBe(false);
  });
});

describe('detectInsuranceIntent', () => {
  it('detects "assurance agricole"', () => {
    expect(detectInsuranceIntent('comment souscrire une assurance agricole ?')).toBe(true);
  });

  it('detects "assurance récolte"', () => {
    expect(detectInsuranceIntent('je veux une assurance récolte')).toBe(true);
  });

  it('detects "CNAAS"', () => {
    expect(detectInsuranceIntent('parlez-moi de la CNAAS')).toBe(true);
  });

  it('detects "indemnisation"', () => {
    expect(detectInsuranceIntent('comment obtenir une indemnisation après la sécheresse ?')).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(detectInsuranceIntent('ASSURANCE AGRICOLE')).toBe(true);
  });

  it('excludes health insurance ("assurance maladie")', () => {
    expect(detectInsuranceIntent('je cherche une assurance maladie')).toBe(false);
  });

  it('returns false for bare "assurance" without an agricultural qualifier', () => {
    expect(detectInsuranceIntent('assurance auto')).toBe(false);
  });

  it('returns false for a credit query', () => {
    expect(detectInsuranceIntent('je cherche un crédit agricole')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(detectInsuranceIntent('')).toBe(false);
  });
});

describe('detectAgentReferralIntent', () => {
  it('detects an agent asking for their referral link/count', () => {
    expect(detectAgentReferralIntent('ma référence')).toBe(true);
    expect(detectAgentReferralIntent('mon lien de parrainage')).toBe(true);
    expect(detectAgentReferralIntent('combien de filleuls')).toBe(true);
  });

  it('returns false for unrelated text', () => {
    expect(detectAgentReferralIntent('prix du riz')).toBe(false);
    expect(detectAgentReferralIntent('')).toBe(false);
  });

  it('does not hijack unrelated "code"/"parrainage" mentions', () => {
    expect(detectAgentReferralIntent('j\'ai oublié mon code')).toBe(false);
    expect(detectAgentReferralIntent('comment fonctionne le parrainage des fournisseurs ?')).toBe(false);
  });
});

describe('detectAgentDashboardIntent', () => {
  it('detects an agent asking for their dashboard link', () => {
    expect(detectAgentDashboardIntent('mon tableau de bord')).toBe(true);
    expect(detectAgentDashboardIntent('mon dashboard')).toBe(true);
    expect(detectAgentDashboardIntent('mon espace agent')).toBe(true);
    expect(detectAgentDashboardIntent('tableau de bord agent')).toBe(true);
  });

  it('does not hijack a bare "tableau de bord" in an advisory question', () => {
    expect(detectAgentDashboardIntent('comment lire le tableau de bord des prix ?')).toBe(false);
  });

  it('returns false for unrelated text', () => {
    expect(detectAgentDashboardIntent('prix du riz')).toBe(false);
    expect(detectAgentDashboardIntent('ma référence')).toBe(false);
    expect(detectAgentDashboardIntent('')).toBe(false);
  });
});

describe('detectPriceTrendIntent', () => {
  it('detects "tendance" and extracts crop + region', () => {
    const result = detectPriceTrendIntent('tendance du prix du riz à Saint-Louis', 'SN');
    expect(result).not.toBeNull();
    expect(result?.crops).toContain('riz');
    expect(result?.regions).toContain('Saint-Louis');
  });

  it('detects "évolution des prix"', () => {
    expect(detectPriceTrendIntent('évolution des prix de la tomate')).not.toBeNull();
  });

  it('detects "historique des prix"', () => {
    expect(detectPriceTrendIntent('historique des prix du mil')).not.toBeNull();
  });

  it('returns null for a point-in-time price query (no trend keyword)', () => {
    expect(detectPriceTrendIntent('prix du riz à Kaolack', 'SN')).toBeNull();
  });

  it('returns null for an unrelated message', () => {
    expect(detectPriceTrendIntent('comment traiter les pucerons ?')).toBeNull();
  });
});

describe('detectCancelIntent', () => {
  it('detects common cancel phrases', () => {
    expect(detectCancelIntent('annuler')).toBe(true);
    expect(detectCancelIntent('laisse tomber')).toBe(true);
    expect(detectCancelIntent('je veux arrêter')).toBe(true);
    expect(detectCancelIntent('retour')).toBe(true);
  });

  it('does not fire on unrelated text', () => {
    expect(detectCancelIntent('Kaolack')).toBe(false);
    expect(detectCancelIntent('riz, arachide, mil')).toBe(false);
  });
});

describe('detectResetIntent', () => {
  it('detects "nouveau sujet"', () => {
    expect(detectResetIntent('nouveau sujet')).toBe(true);
  });

  it('detects "nouvelle question"', () => {
    expect(detectResetIntent('nouvelle question')).toBe(true);
  });

  it('detects "autre question"', () => {
    expect(detectResetIntent('autre question')).toBe(true);
  });

  it('detects "recommencer"', () => {
    expect(detectResetIntent('je veux recommencer')).toBe(true);
  });

  it('detects "réinitialiser" with accent', () => {
    expect(detectResetIntent('réinitialiser')).toBe(true);
  });

  it('detects "reinitialiser" without accent', () => {
    expect(detectResetIntent('reinitialiser')).toBe(true);
  });

  it('detects "reset"', () => {
    expect(detectResetIntent('reset')).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(detectResetIntent('NOUVEAU SUJET')).toBe(true);
  });

  it('returns false for farming question', () => {
    expect(detectResetIntent('Comment planter du riz ?')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(detectResetIntent('')).toBe(false);
  });
});

describe('detectProfileIntent', () => {
  describe('change_region', () => {
    it('detects "changer ma région"', () => {
      expect(detectProfileIntent('changer ma région')).toBe('change_region');
    });

    it('detects "changer ma region" without accent', () => {
      expect(detectProfileIntent('changer ma region')).toBe('change_region');
    });

    it('detects "modifier ma région"', () => {
      expect(detectProfileIntent('modifier ma région')).toBe('change_region');
    });

    it('detects region change in a sentence', () => {
      expect(detectProfileIntent('je veux changer ma région')).toBe('change_region');
    });

    it('detects "/region" command', () => {
      expect(detectProfileIntent('/region')).toBe('change_region');
    });
  });

  describe('change_crops', () => {
    it('detects "changer mes cultures"', () => {
      expect(detectProfileIntent('changer mes cultures')).toBe('change_crops');
    });

    it('detects "modifier mes cultures"', () => {
      expect(detectProfileIntent('modifier mes cultures')).toBe('change_crops');
    });
  });

  describe('change_profile', () => {
    it('detects "changer mon profil"', () => {
      expect(detectProfileIntent('changer mon profil')).toBe('change_profile');
    });

    it('detects "modifier mon profil"', () => {
      expect(detectProfileIntent('modifier mon profil')).toBe('change_profile');
    });

    it('detects "mettre à jour mon profil"', () => {
      expect(detectProfileIntent('mettre à jour mon profil')).toBe('change_profile');
    });

    it('detects "mettre a jour mon profil" without accent', () => {
      expect(detectProfileIntent('mettre a jour mon profil')).toBe('change_profile');
    });
  });

  describe('view_profile', () => {
    it('detects "mon profil"', () => {
      expect(detectProfileIntent('mon profil')).toBe('view_profile');
    });

    it('detects "voir mon profil"', () => {
      expect(detectProfileIntent('voir mon profil')).toBe('view_profile');
    });
  });

  describe('priority', () => {
    it('matches "changer mon profil" as change_profile, not view_profile', () => {
      expect(detectProfileIntent('changer mon profil')).toBe('change_profile');
    });

    it('matches "changer ma région" before "mon profil"', () => {
      expect(detectProfileIntent('changer ma région')).toBe('change_region');
    });
  });

  describe('non-matches', () => {
    it('returns null for farming question', () => {
      expect(detectProfileIntent('Comment planter du riz ?')).toBeNull();
    });

    it('returns null for price query', () => {
      expect(detectProfileIntent('prix du riz')).toBeNull();
    });

    it('returns null for empty string', () => {
      expect(detectProfileIntent('')).toBeNull();
    });
  });

  describe('case insensitivity', () => {
    it('handles uppercase', () => {
      expect(detectProfileIntent('CHANGER MA RÉGION')).toBe('change_region');
    });

    it('handles mixed case', () => {
      expect(detectProfileIntent('Mon Profil')).toBe('view_profile');
    });
  });
});

describe('detectHelpIntent', () => {
  it('detects "aide"', () => {
    expect(detectHelpIntent('aide')).toBe(true);
  });

  it('detects "help"', () => {
    expect(detectHelpIntent('help')).toBe(true);
  });

  it('detects "menu"', () => {
    expect(detectHelpIntent('menu')).toBe(true);
  });

  it('detects "commandes"', () => {
    expect(detectHelpIntent('commandes')).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(detectHelpIntent('AIDE')).toBe(true);
  });

  it('returns false for farming question', () => {
    expect(detectHelpIntent('Comment planter du riz ?')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(detectHelpIntent('')).toBe(false);
  });

  it('returns false for "aide" in a long farming question', () => {
    expect(detectHelpIntent('j\'ai besoin d\'aide pour mes cultures')).toBe(false);
  });

  it('detects "aide" in short message', () => {
    expect(detectHelpIntent('besoin d\'aide')).toBe(true);
  });

  it('detects "aide svp"', () => {
    expect(detectHelpIntent('aide svp')).toBe(true);
  });

  it('detects "/aide" slash command', () => {
    expect(detectHelpIntent('/aide')).toBe(true);
  });

  it('returns false for "aider" (different word)', () => {
    expect(detectHelpIntent('pouvez-vous m\'aider')).toBe(false);
  });

  it('returns false for "aidez-moi" (different word)', () => {
    expect(detectHelpIntent('aidez-moi')).toBe(false);
  });
});

describe('detectPriceAlertIntent', () => {
  it('stays fast on pathological whitespace (no catastrophic backtracking)', () => {
    // Unfixed, 4096 spaces took ~8s; the generous bound keeps this stable on slow CI.
    for (const space of [' ', '\u00A0', '\u2003']) {
      const start = performance.now();
      expect(detectPriceAlertIntent(`quand${space.repeat(4096)}riz`)).toBeNull();
      expect(performance.now() - start).toBeLessThan(1000);
    }
  });

  it('keeps the full threshold after long context (no truncation)', () => {
    const intent = detectPriceAlertIntent(`${'Bonjour, voici ma situation. '.repeat(10)}préviens-moi quand le riz dépasse 350 000`);
    expect(intent).toMatchObject({ type: 'create', targetPrice: 350000 });
  });


  describe('create intent', () => {
    it('detects "préviens-moi quand le riz dépasse 300"', () => {
      const result = detectPriceAlertIntent('préviens-moi quand le riz dépasse 300');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('create');
      expect(result!.cropName).toBe('riz');
      expect(result!.targetPrice).toBe(300);
      expect(result!.direction).toBe('above');
    });

    it('detects "préviens-moi quand riz descend sous 200"', () => {
      const result = detectPriceAlertIntent('préviens-moi quand riz descend sous 200');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('create');
      expect(result!.cropName).toBe('riz');
      expect(result!.targetPrice).toBe(200);
      expect(result!.direction).toBe('below');
    });

    it('detects "alerte quand le tomate dépasse 500"', () => {
      const result = detectPriceAlertIntent('alerte quand le tomate dépasse 500');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('create');
      expect(result!.cropName).toBe('tomate');
      expect(result!.targetPrice).toBe(500);
      expect(result!.direction).toBe('above');
    });

    it('handles prices with spaces like "1 500"', () => {
      const result = detectPriceAlertIntent('préviens-moi quand le riz dépasse 1 500');

      expect(result).not.toBeNull();
      expect(result!.targetPrice).toBe(1500);
    });

    it('detects "alerter quand le mil descend 250"', () => {
      const result = detectPriceAlertIntent('alerter quand le mil descend 250');

      expect(result).not.toBeNull();
      expect(result!.direction).toBe('below');
    });
  });

  describe('list intent', () => {
    it('detects "mes alertes"', () => {
      const result = detectPriceAlertIntent('mes alertes');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('list');
    });

    it('detects "voir mes alertes"', () => {
      const result = detectPriceAlertIntent('voir mes alertes');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('list');
    });
  });

  describe('cancel intent', () => {
    it('detects "annuler alerte"', () => {
      const result = detectPriceAlertIntent('annuler alerte');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('cancel');
    });

    it('detects "arrêter les alertes" as cancel_all', () => {
      const result = detectPriceAlertIntent('arrêter les alertes');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('cancel_all');
    });

    it('detects "annuler toutes les alertes" as cancel_all', () => {
      const result = detectPriceAlertIntent('annuler toutes les alertes');

      expect(result).not.toBeNull();
      expect(result!.type).toBe('cancel_all');
    });
  });

  describe('non-matches', () => {
    it('returns null for farming question', () => {
      expect(detectPriceAlertIntent('Comment traiter les pucerons ?')).toBeNull();
    });

    it('returns null for simple price query', () => {
      expect(detectPriceAlertIntent('prix du riz')).toBeNull();
    });

    it('returns null for empty string', () => {
      expect(detectPriceAlertIntent('')).toBeNull();
    });
  });
});

describe('detectReminderOptOutIntent', () => {
  describe('opt_out', () => {
    it('detects "stop rappels"', () => {
      expect(detectReminderOptOutIntent('stop rappels')).toBe('opt_out');
    });

    it('detects "arrêter rappels"', () => {
      expect(detectReminderOptOutIntent('arrêter rappels')).toBe('opt_out');
    });

    it('detects "arreter rappels" without accent', () => {
      expect(detectReminderOptOutIntent('arreter rappels')).toBe('opt_out');
    });

    it('detects "désactiver rappels"', () => {
      expect(detectReminderOptOutIntent('désactiver rappels')).toBe('opt_out');
    });
  });

  describe('opt_in', () => {
    it('detects "activer rappels"', () => {
      expect(detectReminderOptOutIntent('activer rappels')).toBe('opt_in');
    });

    it('detects "activer les rappels"', () => {
      expect(detectReminderOptOutIntent('activer les rappels')).toBe('opt_in');
    });

    it('detects "recevoir rappels"', () => {
      expect(detectReminderOptOutIntent('recevoir rappels')).toBe('opt_in');
    });
  });

  describe('non-matches', () => {
    it('returns null for farming question', () => {
      expect(detectReminderOptOutIntent('Comment traiter les pucerons ?')).toBeNull();
    });

    it('returns null for empty string', () => {
      expect(detectReminderOptOutIntent('')).toBeNull();
    });
  });
});

describe('detectDeletionIntent', () => {
  it('detects "supprimer mon compte"', () => {
    expect(detectDeletionIntent('supprimer mon compte')).toBe(true);
  });

  it('detects "effacer mes données"', () => {
    expect(detectDeletionIntent('effacer mes données')).toBe(true);
  });

  it('detects "supprime-moi"', () => {
    expect(detectDeletionIntent('supprime-moi')).toBe(true);
  });

  it('detects "delete my account"', () => {
    expect(detectDeletionIntent('delete my account')).toBe(true);
  });

  it('handles accent-stripped input', () => {
    expect(detectDeletionIntent('effacer mes donnees')).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(detectDeletionIntent('SUPPRIMER MON COMPTE')).toBe(true);
  });

  it('does not match bare "supprimer"', () => {
    expect(detectDeletionIntent('supprimer')).toBe(false);
  });

  it('does not match "supprimer alerte"', () => {
    expect(detectDeletionIntent('supprimer alerte')).toBe(false);
  });

  it('does not match unrelated text', () => {
    expect(detectDeletionIntent('Comment traiter les pucerons ?')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(detectDeletionIntent('')).toBe(false);
  });
});

describe('detectWeatherIntent', () => {
  it('detects "météo"', () => {
    expect(detectWeatherIntent('météo')).toBe(true);
  });

  it('detects "meteo" without accent', () => {
    expect(detectWeatherIntent('meteo')).toBe(true);
  });

  it('detects "quelle est la météo ?"', () => {
    expect(detectWeatherIntent('quelle est la météo ?')).toBe(true);
  });

  it('detects "prévisions"', () => {
    expect(detectWeatherIntent('prévisions pour demain')).toBe(true);
  });

  it('detects "température"', () => {
    expect(detectWeatherIntent('quelle température fait-il ?')).toBe(true);
  });

  it('detects "temps qu\'il fait"', () => {
    expect(detectWeatherIntent('quel temps qu\'il fait ?')).toBe(true);
  });

  it('is case-insensitive', () => {
    expect(detectWeatherIntent('MÉTÉO')).toBe(true);
  });

  it('does not match unrelated text', () => {
    expect(detectWeatherIntent('prix du riz à Kaolack')).toBe(false);
  });

  it('does not match "met" as partial', () => {
    expect(detectWeatherIntent('met du paillis sur les tomates')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(detectWeatherIntent('')).toBe(false);
  });
});

describe('detectWeatherAlertOptOutIntent', () => {
  it('detects "stop météo"', () => {
    expect(detectWeatherAlertOptOutIntent('stop météo')).toBe('opt_out');
  });

  it('detects "stop meteo" without accent', () => {
    expect(detectWeatherAlertOptOutIntent('stop meteo')).toBe('opt_out');
  });

  it('detects "désactiver alertes météo"', () => {
    expect(detectWeatherAlertOptOutIntent('désactiver alertes météo')).toBe('opt_out');
  });

  it('detects "arrêter alertes météo"', () => {
    expect(detectWeatherAlertOptOutIntent('arrêter alertes météo')).toBe('opt_out');
  });

  it('detects opt-in "activer alertes météo"', () => {
    expect(detectWeatherAlertOptOutIntent('activer alertes météo')).toBe('opt_in');
  });

  it('detects opt-in "recevoir alertes meteo"', () => {
    expect(detectWeatherAlertOptOutIntent('recevoir alertes meteo')).toBe('opt_in');
  });

  it('is case-insensitive', () => {
    expect(detectWeatherAlertOptOutIntent('STOP MÉTÉO')).toBe('opt_out');
  });

  it('returns null for unrelated text', () => {
    expect(detectWeatherAlertOptOutIntent('quelle météo demain ?')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(detectWeatherAlertOptOutIntent('')).toBeNull();
  });
});

describe('detectPriceAlertOptOutIntent', () => {
  it('detects opt-out and opt-in', () => {
    expect(detectPriceAlertOptOutIntent('stop alertes prix')).toBe('opt_out');
    expect(detectPriceAlertOptOutIntent('désactiver alertes prix')).toBe('opt_out');
    expect(detectPriceAlertOptOutIntent('activer alertes prix')).toBe('opt_in');
  });

  it('returns null for unrelated text', () => {
    expect(detectPriceAlertOptOutIntent('prix du riz')).toBeNull();
  });
});

describe('detectStopAllIntent', () => {
  it('treats a bare "stop" as a global opt-out', () => {
    expect(detectStopAllIntent('stop')).toBe('opt_out');
    expect(detectStopAllIntent('STOP')).toBe('opt_out');
  });

  it('detects multi-word global opt-out and opt-in phrases', () => {
    expect(detectStopAllIntent('ne plus rien recevoir')).toBe('opt_out');
    expect(detectStopAllIntent('tout désactiver')).toBe('opt_out');
    expect(detectStopAllIntent('tout activer')).toBe('opt_in');
  });

  it('does NOT fire on "stop" embedded in another word', () => {
    expect(detectStopAllIntent('comment stopper les pucerons ?')).toBeNull();
  });

  it('does NOT swallow channel-specific stops (still distinguishable by order)', () => {
    // "stop rappels" contains no global multi-word phrase and isn't a bare "stop"
    expect(detectStopAllIntent('stop rappels')).toBeNull();
  });
});

describe('detectPreferencesIntent', () => {
  it('detects preference queries', () => {
    expect(detectPreferencesIntent('mes préférences')).toBe(true);
    expect(detectPreferencesIntent('gérer notifications')).toBe(true);
    expect(detectPreferencesIntent('paramètres')).toBe(true);
  });

  it('returns false for unrelated text', () => {
    expect(detectPreferencesIntent('prix du riz')).toBe(false);
  });
});

// Farmer questions that used to be captured by a command or a non-advisory intent.
// D1–D5 are the known-issue baseline in docs/testing/smoke-test/README.md.
describe('false positives: farming questions stay with the advisor', () => {
  it.each([
    'Combien de temps faut-il pour que le mil germe ?', // D1
    'Combien de sacs de semence par hectare pour le riz ?',
    'Ma pompe ne marche pas, que faire pour arroser les tomates ?',
    'Je vends mes oignons au marché, comment bien les conserver ?',
    'Il y a combien de variétés de maïs ?',
    'À combien de centimètres semer le riz ?',
    'À combien d\'écart planter les manguiers ?',
  ])('no market-price intent: %s', (text) => {
    expect(detectMarketPriceIntent(text)).toBeNull();
  });

  it.each([
    'Quelle dose d\'engrais pour le maïs ?', // D2
    'Quand appliquer l\'herbicide sur le riz ?',
    'Comment conserver les oignons dans le magasin ?',
    'Le pesticide n\'a pas marché sur les chenilles',
    'Mes tomates ont besoin de quel engrais ?',
    'Je cherche comment réussir l\'ensemencement du riz',
  ])('no supplier intent: %s', (text) => {
    expect(detectSupplierIntent(text)).toBeNull();
  });

  it.each([
    'Mon maïs est-il prêt à récolter ?', // D3
    'Les arachides sont prêtes ?',
    'Comment interpréter les taches sur les feuilles ?',
  ])('no credit intent: %s', (text) => {
    expect(detectCreditIntent(text)).toBe(false);
  });

  it.each([
    'J\'ai une autre question : comment planter le manioc ?',
    'nouveau sujet : mes oignons pourrissent',
    'Faut-il recommencer le semis après la pluie ?',
  ])('no reset intent: %s', (text) => {
    expect(detectResetIntent(text)).toBe(false);
  });

  it.each([
    'Il y a un nouveau membre dans mon groupement',
    'Comment ajouter un profil de sol riche en compost ?',
  ])('no add-profile intent: %s', (text) => {
    expect(detectAddProfileIntent(text)).toBe(false);
  });

  it.each([
    'Le vent va basculer les tiges de maïs ?',
  ])('no switch-profile intent: %s', (text) => {
    expect(detectSwitchProfileIntent(text)).toBe(false);
  });

  it.each([
    'Je ne reçois plus de messages, pourquoi ?',
    'Pourquoi je n\'ai plus de notifications de prix ?',
    'Comment tout activer sur la pompe solaire ?',
    'Je voudrais plus de notifications', // asks for MORE
  ])('no global STOP intent: %s', (text) => {
    expect(detectStopAllIntent(text)).toBeNull();
  });

  it.each([
    'Pourquoi stop rappels ne marche pas ?',
    'J\'ai tapé désactiver rappels mais je les reçois encore',
  ])('no reminder toggle: %s', (text) => {
    expect(detectReminderOptOutIntent(text)).toBeNull();
  });

  it('no preferences menu: Quels paramètres du sol pour le riz ?', () => {
    expect(detectPreferencesIntent('Quels paramètres du sol pour le riz ?')).toBe(false);
  });

  it('no profile view: Mon profil de sol est argileux, que planter ?', () => {
    expect(detectProfileIntent('Mon profil de sol est argileux, que planter ?')).toBeNull();
  });

  it.each([
    'Comment annuler alerte si je vends mon riz ?',
    'Faut-il arrêter les alertes de semis pendant la pluie ?',
  ])('no price-alert cancel: %s', (text) => {
    expect(detectPriceAlertIntent(text)).toBeNull();
  });
});

describe('commands still fire when they are the whole message', () => {
  it.each([
    'nouveau sujet',
    'Nouvelle question !',
    'je veux recommencer',
    'Bonjour, autre sujet svp',
    'reset',
  ])('reset: %s', (text) => {
    expect(detectResetIntent(text)).toBe(true);
  });

  it.each([
    'ajouter un profil',
    'Je voudrais ajouter un membre',
    'nouveau profil svp',
    'ajouter un profil pour ma femme',
  ])('add profile: %s', (text) => {
    expect(detectAddProfileIntent(text)).toBe(true);
  });

  it.each([
    '/switch',
    'changer de profil',
    'Changer d’utilisateur',
    'basculer',
    'changer de profil pour Fatou',
  ])('switch profile: %s', (text) => {
    expect(detectSwitchProfileIntent(text)).toBe(true);
  });

  it.each([
    'stop',
    'STOP.',
    'je ne veux plus de messages',
    'je ne veux plus de notifications svp',
    'je ne veux plus rien recevoir',
  ])('global STOP opt-out: %s', (text) => {
    expect(detectStopAllIntent(text)).toBe('opt_out');
  });
});

describe('real price, supplier and credit questions', () => {
  it.each([
    ['prix des tomates', ['tomate']], // D4
    ['À combien le kilo d\'oignons ?', ['oignon']],
    ['Combien coûtent les mangues à Labé ?', ['mangue']],
    ['tarif des choux', ['chou']],
    ['prix des pommes de terre', ['pomme de terre']],
    ['prix des patates douces', ['patate douce']],
    ['prix du maïs', ['maïs']],
    ['Le riz à combien ?', ['riz']],
  ])('market price: %s', (text, crops) => {
    expect(detectMarketPriceIntent(text)?.crops).toEqual(crops);
  });

  it.each([
    'Où acheter de l\'engrais ?',
    'Qui vend des semences de riz à Kankan ?',
    'Je cherche de l\'engrais NPK',
    'Je cherche des intrants',
    'boutique d\'intrants à Thiès',
  ])('supplier: %s', (text) => {
    expect(detectSupplierIntent(text)).not.toBeNull();
  });

  it.each([
    'Je veux un prêt pour la campagne',
    'Comment avoir mon prêt ?',
    'prêt agricole',
    'Comment obtenir des crédits agricoles ?',
    'Les financements pour les femmes',
    'J\'ai emprunté pour la campagne, que faire ?',
  ])('credit: %s', (text) => {
    expect(detectCreditIntent(text)).toBe(true);
  });
});

describe('extractAddProfileName', () => {
  it.each([
    ['ajouter un profil pour Fatou', 'Fatou'],
    ['Ajouter un profil pour fatou svp', 'Fatou'],
    ['nouveau profil pour ma femme !', 'Ma femme'],
    ['ajouter un profil pour Mamadou Diallo.', 'Mamadou Diallo'],
    ['ajouter un profil pour Fatou s’il vous plaît', 'Fatou'],
  ])('%s → %s', (text, name) => {
    expect(extractAddProfileName(text)).toBe(name);
  });

  it.each(['ajouter un profil', 'ajouter un profil svp', 'ajouter un profil pour svp'])('%s → no name', (text) => {
    expect(extractAddProfileName(text)).toBeUndefined();
  });
});
