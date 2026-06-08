import { UserState } from '../models/UserState.js';

export async function setState(telegramId, flow, step = '', data = {}) {
  await UserState.updateOne(
    { telegramId },
    { $set: { flow, step, data } },
    { upsert: true }
  );
}

export async function getState(telegramId) {
  return UserState.findOne({ telegramId }).lean();
}

export async function clearState(telegramId) {
  await UserState.deleteOne({ telegramId });
}
