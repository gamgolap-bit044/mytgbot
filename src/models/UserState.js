import mongoose from 'mongoose';

const userStateSchema = new mongoose.Schema(
  {
    telegramId: { type: Number, required: true, unique: true, index: true },
    flow: { type: String, required: true },
    step: { type: String, default: '' },
    data: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  { timestamps: true }
);

export const UserState = mongoose.model('UserState', userStateSchema);
