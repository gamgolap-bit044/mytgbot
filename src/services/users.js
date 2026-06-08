import { User } from '../models/User.js';

export async function upsertTelegramUser(from) {
  if (!from?.id) return null;
  return User.updateOne(
    { telegramId: from.id },
    {
      $set: {
        username: from.username || '',
        firstName: from.first_name || '',
        lastName: from.last_name || '',
        lastSeenAt: new Date()
      },
      $setOnInsert: { blocked: false }
    },
    { upsert: true }
  );
}
