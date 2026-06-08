import 'dotenv/config';
import express from 'express';
import { connectDB } from './src/db.js';
import { setupBot } from './src/bot.js';
import { ensureDefaultSettings } from './src/services/settings.js';
import { config } from './src/config.js';

async function main() {
  await connectDB();
  await ensureDefaultSettings();

  const bot = setupBot();
  const app = express();

  app.use(express.json());

  app.get('/', (_req, res) => {
    res.status(200).json({
      ok: true,
      name: config.storeName,
      service: 'telegram-digital-store-bot',
      mode: config.webhookUrl ? 'webhook' : 'polling'
    });
  });

  app.get('/health', (_req, res) => res.status(200).send('OK'));

  if (config.webhookUrl) {
    app.use(bot.webhookCallback(config.webhookPath));
  }

  const server = app.listen(config.port, async () => {
    console.log(`Server running on port ${config.port}`);

    if (config.webhookUrl) {
      const webhookTarget = `${config.webhookUrl.replace(/\/$/, '')}${config.webhookPath}`;
      await bot.telegram.setWebhook(webhookTarget);
      console.log(`Telegram webhook set: ${webhookTarget}`);
    } else {
      await bot.launch();
      console.log('Telegram bot launched in polling mode');
    }
  });

  const stop = async (signal) => {
    console.log(`Received ${signal}. Stopping bot...`);
    await bot.stop(signal);
    server.close(() => process.exit(0));
  };

  process.once('SIGINT', () => stop('SIGINT'));
  process.once('SIGTERM', () => stop('SIGTERM'));
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
