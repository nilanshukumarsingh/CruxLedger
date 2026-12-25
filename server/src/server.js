import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

async function start() {
  await connectDB(env.mongodbUri);
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`CruxLedger API listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

start().catch((err) => {
  console.error('Failed to start CruxLedger API:', err);
  process.exit(1);
});
