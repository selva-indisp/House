import { BadGatewayException, Logger } from '@nestjs/common';

const logger = new Logger('Contentful');

/** Runs a Contentful read. On failure, logs the cause and sends the caller a 502 without it. */
export async function readContentful<T>(what: string, read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    logger.error(`Could not read ${what} from Contentful: ${error}`);
    throw new BadGatewayException(`Could not read ${what} from Contentful`);
  }
}
