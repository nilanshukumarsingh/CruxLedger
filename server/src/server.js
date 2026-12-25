import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

const app = createApp();

// Start standalone HTTP server for local dev and non-serverless hosts.
// On Vercel, the runtime invokes the exported Express `app` directly.
if (!process.env.VERCEL) {
  connectDB(env.mongodbUri)
    .then(() => {
      app.listen(env.port, () => {
        console.log(`CruxLedger API listening on http://localhost:${env.port} (${env.nodeEnv})`);
      });
    })
    .catch((err) => {
      console.error('Failed to start CruxLedger API:', err);
      process.exit(1);
    });
}

export default app;
