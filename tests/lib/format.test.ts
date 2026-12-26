import { describe, it, expect } from 'vitest';
import { formatCFA, formatCFAPerKg, formatCurrency, formatCurrencyPerKg, formatPhoneNumber, redactPhoneNumber, pathForLog, hashPhoneForStorage } from '../../src/lib/format.js';

describe('formatCFA', () => {
  it('formats amount with CFA currency', () => {
    const result = formatCFA(1500);
    expect(result).toContain('1');
    expect(result).toContain('500');
    expect(result).toContain('CFA');
  });

  it('formats zero', () => {
    const result = formatCFA(0);
    expect(result).toContain('0');
    expect(result).toContain('CFA');
  });

  it('formats large amounts', () => {
    const result = formatCFA(150000);
    expect(result).toContain('150');
    expect(result).toContain('000');
  });
});

describe('formatCFAPerKg', () => {
  it('appends /kg to CFA format', () => {
    const result = formatCFAPerKg(350);
    expect(result).toContain('350');
    expect(result).toContain('/kg');
  });
});

describe('formatPhoneNumber', () => {
  it('formats Senegalese phone number', () => {
    expect(formatPhoneNumber('221771234567')).toBe('+221 77 123 45 67');
  });

  it('formats with country code prefix', () => {
    expect(formatPhoneNumber('+221771234567')).toBe('+221 77 123 45 67');
  });

  it('returns cleaned number for non-Senegalese format', () => {
    expect(formatPhoneNumber('12025551234')).toBe('+12025551234');
  });

  it('formats Guinea phone number (+224)', () => {
    expect(formatPhoneNumber('+224621000101')).toBe('+224 621 00 01 01');
  });

  it('formats Ivory Coast phone number (+225)', () => {
    expect(formatPhoneNumber('+2250101000101')).toBe('+225 01 01 00 01 01');
  });
});

describe('formatCurrency', () => {
  it('formats XOF for Senegal', () => {
    const result = formatCurrency(1500, 'SN');
    expect(result).toContain('1');
    expect(result).toContain('500');
    expect(result).toContain('CFA');
  });

  it('formats XOF for Ivory Coast', () => {
    const result = formatCurrency(1500, 'CI');
    expect(result).toContain('1');
    expect(result).toContain('500');
    expect(result).toContain('CFA');
  });

  it('formats GNF for Guinea', () => {
    const result = formatCurrency(12000, 'GN');
    expect(result).toContain('12');
    expect(result).toContain('000');
    expect(result).toContain('FG');
  });

  it('defaults to SN (XOF) when no country specified', () => {
    const result = formatCurrency(500);
    expect(result).toContain('CFA');
  });
});

describe('formatCurrencyPerKg', () => {
  it('appends /kg to GNF format', () => {
    const result = formatCurrencyPerKg(5000, 'GN');
    expect(result).toContain('5');
    expect(result).toContain('000');
    expect(result).toContain('/kg');
    expect(result).toContain('FG');
  });
});

describe('redactPhoneNumber', () => {
  it('redacts middle digits', () => {
    expect(redactPhoneNumber('221771234567')).toBe('221***567');
  });

  it('handles short numbers', () => {
    expect(redactPhoneNumber('123')).toBe('***');
  });
});

describe('pathForLog', () => {
  it.each([
    ['/admin/users/221771234567/messages', '/admin/users/[redacted]/messages'],
    ['/admin/users/+221771234567', '/admin/users/+[redacted]'],
    ['/admin/users/%2B221%2077%20123%2045%2067/reset', '/admin/users/%2B[redacted]/reset'],
    ['/admin/users/221-77-123-45-67', '/admin/users/[redacted]'],
    ['/admin/access-requests/cm1abc23def/approve', '/admin/access-requests/cm1abc23def/approve'],
    ['/marketplace', '/marketplace'],
  ])('turns %s into %s', (path, expected) => {
    expect(pathForLog(path)).toBe(expected);
  });

  it('keeps a path on one line, without terminal control codes', () => {
    expect(pathForLog('/nope\n[admin]\u0085 User\u2028reset (full)\r\u001b[31m')).toBe('/nope [admin] User reset (full) [31m');
  });

  it('cuts a very long path', () => {
    expect(pathForLog(`/${'a'.repeat(10_000)}`).length).toBeLessThanOrEqual(300);
  });
});

describe('hashPhoneForStorage', () => {
  const SECRET = 'test-secret';

  it('returns a full-length irreversible HMAC hex with no cleartext digits', () => {
    const result = hashPhoneForStorage('221771234567', SECRET);
    expect(result).toMatch(/^[a-f0-9]{64}$/);
    expect(result).not.toContain('4567');
  });

  it('is deterministic', () => {
    expect(hashPhoneForStorage('221771234567', SECRET)).toBe(hashPhoneForStorage('221771234567', SECRET));
  });

  it('produces different hashes for different numbers', () => {
    expect(hashPhoneForStorage('221771234567', SECRET)).not.toBe(hashPhoneForStorage('224620098676', SECRET));
  });

  it('strips non-digit characters', () => {
    expect(hashPhoneForStorage('+221 77 123 45 67', SECRET)).toBe(hashPhoneForStorage('221771234567', SECRET));
  });

  it('throws when no secret is configured', () => {
    const prev = process.env.WHATSAPP_APP_SECRET;
    delete process.env.WHATSAPP_APP_SECRET;
    try {
      expect(() => hashPhoneForStorage('221771234567')).toThrow();
    } finally {
      if (prev !== undefined) process.env.WHATSAPP_APP_SECRET = prev;
    }
  });
});
