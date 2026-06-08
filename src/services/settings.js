import { Settings } from '../models/Settings.js';
import { config } from '../config.js';

const defaults = {
  binance_pay_uid: config.defaultBinanceUid,
  payment_note: 'Send payment using Binance Pay, then submit your Binance Pay Order ID / Transaction ID.',
  announcement_channel: config.announcementChannel,
  announcement_channel_url: config.announcementChannelUrl,
  force_channel_join: config.forceChannelJoin,
  low_stock_threshold: config.lowStockThreshold,
  store_name: config.storeName
};

export async function ensureDefaultSettings() {
  for (const [key, value] of Object.entries(defaults)) {
    await Settings.updateOne({ key }, { $setOnInsert: { value } }, { upsert: true });
  }
}

export async function getSetting(key, fallback = null) {
  const item = await Settings.findOne({ key }).lean();
  return item ? item.value : fallback;
}

export async function setSetting(key, value) {
  await Settings.updateOne({ key }, { $set: { value } }, { upsert: true });
  return value;
}
