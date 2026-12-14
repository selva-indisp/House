/** Fields that are safe to log as they are. Anything not listed here is hidden. */
const SAFE = new Set([
  'codeLength',
  'expiresAt',
  'items',
  'error',
  'awsRequestId',
  'challenge',
  'sentBy',
]);

const MAX_FIELDS = 10;

/**
 * A short version of a payload that is safe to log: it keeps the field names, but hides the values,
 * which may be codes, sessions or customer details. Phone numbers keep their last four digits.
 */
export function summary(payload: unknown): string {
  if (Array.isArray(payload)) return ` [${payload.length} items]`;
  if (typeof payload !== 'object' || payload === null) return '';
  const fields = Object.entries(payload)
    .filter(([, value]) => value !== undefined)
    .slice(0, MAX_FIELDS)
    .map(([name, value]) => [name.slice(0, 40), safeValue(name, value)]);
  return fields.length ? ` ${JSON.stringify(Object.fromEntries(fields))}` : '';
}

function safeValue(name: string, value: unknown): unknown {
  if (value === null || typeof value === 'boolean') return value;
  // Callers choose what they send, so keep even safe fields short.
  if (SAFE.has(name)) return typeof value === 'number' ? value : String(value).slice(0, 100);
  if (Array.isArray(value)) return `[${value.length} items]`;
  if (name === 'phone' && typeof value === 'string' && /^\+?\d{8,15}$/.test(value)) {
    return `…${value.slice(-4)}`;
  }
  return '[hidden]';
}
