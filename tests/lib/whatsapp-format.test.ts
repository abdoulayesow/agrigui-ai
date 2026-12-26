import { describe, it, expect } from 'vitest';
import { formatForWhatsApp } from '../../src/lib/whatsapp-format.js';

describe('formatForWhatsApp', () => {
  it('converts ## headers to bold', () => {
    expect(formatForWhatsApp('## Diagnostic')).toContain('*Diagnostic*');
  });

  it('converts ### headers to bold', () => {
    expect(formatForWhatsApp('### Traitement')).toContain('*Traitement*');
  });

  it('converts **bold** to *bold*', () => {
    expect(formatForWhatsApp('Utilisez **Decis** pour le traitement.'))
      .toBe('Utilisez *Decis* pour le traitement.');
  });

  it('leaves already-correct *bold* unchanged (idempotent)', () => {
    expect(formatForWhatsApp('Utilisez *Decis* pour le traitement.'))
      .toBe('Utilisez *Decis* pour le traitement.');
  });

  it('converts markdown links to plain text', () => {
    expect(formatForWhatsApp('Consultez [ANCAR](https://ancar.sn) pour plus d\'infos.'))
      .toBe('Consultez ANCAR (https://ancar.sn) pour plus d\'infos.');
  });

  it('converts dash bullets to dot bullets', () => {
    expect(formatForWhatsApp('- Arrosez régulièrement\n- Désherbez'))
      .toBe('• Arrosez régulièrement\n• Désherbez');
  });

  it('strips triple backtick code blocks', () => {
    const input = '```bash\nnpm install\n```';
    expect(formatForWhatsApp(input)).toBe('npm install\n');
  });

  it('collapses excessive newlines', () => {
    expect(formatForWhatsApp('Ligne 1\n\n\n\nLigne 2'))
      .toBe('Ligne 1\n\nLigne 2');
  });

  it('handles combined realistic advisory response', () => {
    const input = [
      '## Diagnostic de vos arachides',
      '',
      '**Cercosporiose** détectée sur les feuilles.',
      '',
      '### Traitement recommandé',
      '',
      '- Appliquez du **Mancozèbe** à 2,5 g/L',
      '- Traitez tous les 14 jours',
      '- Consultez [ANCAR](https://ancar.sn)',
    ].join('\n');

    const result = formatForWhatsApp(input);

    expect(result).toContain('*Diagnostic de vos arachides*');
    expect(result).toContain('*Cercosporiose* détectée');
    expect(result).toContain('*Traitement recommandé*');
    expect(result).toContain('• Appliquez du *Mancozèbe* à 2,5 g/L');
    expect(result).toContain('• Traitez tous les 14 jours');
    expect(result).toContain('ANCAR (https://ancar.sn)');
    expect(result).not.toContain('##');
    expect(result).not.toContain('**');
    expect(result).not.toContain('[ANCAR]');
  });

  it('passes plain text through unchanged', () => {
    const text = 'Bonjour Moussa, vos cultures se portent bien.';
    expect(formatForWhatsApp(text)).toBe(text);
  });

  it('passes WhatsApp-formatted text through unchanged', () => {
    const text = '🌱 *Conseil*\n\n• Arrosez le matin\n• Désherbez régulièrement';
    expect(formatForWhatsApp(text)).toBe(text);
  });
});
