import { BadGatewayException, Logger } from '@nestjs/common';
import { traceCall } from '../logging/trace.js';

const logger = new Logger('Contentful');

/** Runs a Contentful read. On failure, logs the cause and sends the caller a 502 without it. */
export async function readContentful<T>(what: string, read: () => Promise<T>): Promise<T> {
  try {
    return await traceCall(`Contentful ${what}`, read, { describe: countItems });
  } catch (error) {
    logger.error(`Could not read ${what} from Contentful: ${error}`);
    throw new BadGatewayException(`Could not read ${what} from Contentful`);
  }
}

const countItems = (answer: unknown) => {
  const items = (answer as { items?: unknown } | undefined)?.items;
  return Array.isArray(items) ? { items: items.length } : {};
};
