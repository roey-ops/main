import { createClient } from 'redis';
import { InMemoryRedis } from './inMemoryRedis.js';

export async function createRedis(url) {
  if (url.startsWith('memory://')) {
    return new InMemoryRedis();
  }

  const client = createClient({ url });
  client.on('error', (err) => {
    console.error(JSON.stringify({ level: 'error', msg: 'redis_error', err: err.message }));
  });
  await client.connect();
  return client;
}
