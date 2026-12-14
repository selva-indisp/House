import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { summary } from './summary.js';

const logger = new Logger('Trace');
const requestId = new AsyncLocalStorage<string>();

const log = (line: string) => logger.log(`[${requestId.getStore() ?? 'no-request'}] ${line}`);

function timer() {
  const start = performance.now();
  return () => `${Math.round(performance.now() - start)} ms`;
}

/**
 * Logs every request and its response. The lines in between, from `traceCall`, carry the same ID.
 * It is middleware because interceptors don't see requests that a guard refuses.
 */
export function traceRequest(req: Request, res: Response, next: NextFunction): void {
  const took = timer();
  const name = `${req.method} ${req.originalUrl.slice(0, 300)}`;
  let body: unknown;
  const json = res.json.bind(res);
  res.json = (value) => {
    body = value;
    return json(value);
  };

  requestId.run(randomUUID().slice(0, 8), () => {
    log(`Request ${name}${summary(req.body)}`);
    // These events run outside this request's context, so they need to be given it.
    const id = requestId.getStore() as string;
    res.once('close', () =>
      requestId.run(id, () => {
        if (!res.writableFinished)
          return log(`Response ${name} cut off by the caller in ${took()}`);
        const details = res.statusCode >= 400 ? errorCode(body) : summary(body);
        log(`Response ${name} ${res.statusCode} in ${took()}${details}`);
      }),
    );
    next();
  });
}

/** Our own error codes, such as `wrong_code`. Not to be confused with the code a customer types. */
function errorCode(body: unknown): string {
  const code = (body as { code?: unknown } | undefined)?.code;
  return typeof code === 'string' ? ` ${JSON.stringify({ code })}` : '';
}

/**
 * Logs a call to another service before it starts and after it ends, with how long it took.
 * `describe` picks what to log from the answer, which is hidden unless `summary` knows it is safe.
 */
export async function traceCall<T>(
  name: string,
  call: () => Promise<T>,
  { sent, describe }: { sent?: object; describe?: (answer: T) => object } = {},
): Promise<T> {
  log(`Calling ${name}${summary(sent)}`);
  const took = timer();
  try {
    const answer = await call();
    log(`${name} answered in ${took()}${summary(describe?.(answer))}`);
    return answer;
  } catch (error) {
    // Only the kind of error: its message may hold private details.
    const details = {
      error: error instanceof Error ? error.name : 'unknown',
      awsRequestId: (error as { $metadata?: { requestId?: string } } | null)?.$metadata?.requestId,
    };
    log(`${name} failed in ${took()}${summary(details)}`);
    throw error;
  }
}
