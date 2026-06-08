function parseAdminIds(raw = '') {
  return raw
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => Number(x))
    .filter((x) => Number.isFinite(x));
}

export const config = {
  botToken: process.env.BOT_TOKEN || '',
  mongoUri: process.env.MONGODB_URI || '',
  adminIds: parseAdminIds(process.env.ADMIN_IDS || ''),
  port: Number(process.env.PORT || 10000),
  webhookUrl: process.env.WEBHOOK_URL || '',
  webhookPath: process.env.WEBHOOK_PATH || '/telegram/webhook',
  storeName: process.env.STORE_NAME || 'Digital Store',
  stockSecretKey: process.env.STOCK_SECRET_KEY || process.env.BOT_TOKEN || 'dev-only-secret',
  defaultBinanceUid: process.env.BINANCE_PAY_UID || '',
  lowStockThreshold: Number(process.env.LOW_STOCK_THRESHOLD || 3),
  forceChannelJoin: String(process.env.FORCE_CHANNEL_JOIN || 'false').toLowerCase() === 'true',
  announcementChannel: process.env.ANNOUNCEMENT_CHANNEL || '',
  announcementChannelUrl: process.env.ANNOUNCEMENT_CHANNEL_URL || ''
};

export function validateConfig() {
  const missing = [];
  if (!config.botToken) missing.push('BOT_TOKEN');
  if (!config.mongoUri) missing.push('MONGODB_URI');
  if (!config.adminIds.length) missing.push('ADMIN_IDS');
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

export function isAdmin(id) {
  return config.adminIds.includes(Number(id));
}
