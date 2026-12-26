import { describe, it, expect, vi, beforeEach } from 'vitest';
import { handleServiceError } from '../../src/lib/error-handler.js';
import { ClaudeRefusalError } from '../../src/services/claude.js';

describe('handleServiceError', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns abort message for AbortError with aide hint', () => {
    const err = new Error('The operation was aborted');
    err.name = 'AbortError';

    const result = handleServiceError(err, 'TestService');

    expect(result).toContain('temporairement lent');
    expect(result).toContain('réessayer');
    expect(result).toContain('aide');
  });

  it('returns rate limit message for 429 status', () => {
    const err = new Error('Rate limited');
    (err as Record<string, unknown>).status = 429;

    const result = handleServiceError(err, 'TestService');

    expect(result).toContain('très sollicité');
    expect(result).toContain('une minute');
  });

  it('returns a French decline message for a Claude refusal, without the generic error log', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = handleServiceError(new ClaudeRefusalError('bio'), 'Advisory');

    expect(result).toContain('Je ne peux pas répondre');
    expect(result).toContain('aide');
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('returns generic message for unknown errors', () => {
    const result = handleServiceError(new Error('Unknown'), 'TestService');

    expect(result).toContain('erreur est survenue');
  });

  it('logs generic errors with service name via console.error', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new Error('DB down');

    handleServiceError(err, 'Advisory');

    expect(errorSpy).toHaveBeenCalledWith('Advisory error:', err);
    errorSpy.mockRestore();
  });

  it('does not log AbortError', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new Error('Aborted');
    err.name = 'AbortError';

    handleServiceError(err, 'TestService');

    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('does not log 429 errors', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new Error('Rate limited');
    (err as Record<string, unknown>).status = 429;

    handleServiceError(err, 'TestService');

    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('allows custom abort message', () => {
    const err = new Error('Aborted');
    err.name = 'AbortError';

    const result = handleServiceError(err, 'Photo', {
      abort: 'L\'analyse prend trop de temps.',
    });

    expect(result).toBe('L\'analyse prend trop de temps.');
  });

  it('allows custom rate limit message', () => {
    const err = new Error('Rate limited');
    (err as Record<string, unknown>).status = 429;

    const result = handleServiceError(err, 'Photo', {
      rateLimit: 'Trop de requêtes.',
    });

    expect(result).toBe('Trop de requêtes.');
  });

  it('allows custom generic message', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = handleServiceError(new Error('fail'), 'Photo', {
      generic: 'Erreur d\'analyse.',
    });

    expect(result).toBe('Erreur d\'analyse.');
  });

  it('handles non-Error objects', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = handleServiceError('string error', 'TestService');

    expect(result).toContain('erreur est survenue');
  });

  it('handles null error', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = handleServiceError(null, 'TestService');

    expect(result).toContain('erreur est survenue');
  });
});
