export interface ServiceErrorMessages {
  abort: string;
  rateLimit: string;
  generic: string;
}

const HELP_HINT = '\n\nTapez « aide » pour voir mes commandes.';

const DEFAULT_MESSAGES: ServiceErrorMessages = {
  abort: `Désolé, le service est temporairement lent. Veuillez réessayer dans quelques instants.${HELP_HINT}`,
  rateLimit: `Le service est très sollicité en ce moment. Veuillez réessayer dans une minute.${HELP_HINT}`,
  generic: `Une erreur est survenue. Veuillez réessayer.${HELP_HINT}`,
};

export function isAbortError(err: unknown): boolean {
  if (err instanceof Error) {
    return err.name === 'AbortError' || err.message.includes('aborted');
  }
  return false;
}

// Prisma P2025: the row an update/delete targeted is already gone (e.g. a
// double-tapped deletion button racing the first erasure).
export function isPrismaNotFound(err: unknown): boolean {
  return (err as { code?: string } | null)?.code === 'P2025';
}

export function handleServiceError(
  err: unknown,
  serviceName: string,
  messages?: Partial<ServiceErrorMessages>,
): string {
  const msgs = { ...DEFAULT_MESSAGES, ...messages };

  if (err instanceof Error && err.name === 'CircuitBreakerOpenError') {
    return `Le service IA est temporairement indisponible. Veuillez réessayer dans une minute.${HELP_HINT}`;
  }

  if (err instanceof Error && err.name === 'ClaudeRefusalError') {
    console.warn(`${serviceName}: ${err.message}`);
    return `Je ne peux pas répondre à cette demande. Reformulez votre question sur vos cultures, ou contactez votre agent de vulgarisation.${HELP_HINT}`;
  }

  if (isAbortError(err)) {
    return msgs.abort;
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    (err as Record<string, unknown>).status === 429
  ) {
    return msgs.rateLimit;
  }

  console.error(`${serviceName} error:`, err);
  return msgs.generic;
}
