import { secureLog } from '@/security/secureLogger';

interface LogContext {
  correlationId?: string;
  [key: string]: unknown;
}

/**
 * Backwards-compatible facade over the redacting secure logger. Previous
 * implementation wrote directly to `console`, bypassing PII redaction and
 * never forwarding anywhere.
 */
export const clientLogger = {
  error(message: string, context?: LogContext): void {
    const { correlationId, ...rest } = context ?? {};
    secureLog.error(message, { correlationId, ...rest });
  },

  warn(message: string, context?: Record<string, unknown>): void {
    secureLog.warn(message, context);
  },
};
