import mongoose from 'mongoose';

const stockItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    contentEnc: { type: String, required: true },
    status: {
      type: String,
      enum: ['available', 'reserved', 'sold'],
      default: 'available',
      index: true
    },
    reservedForOrder: { type: String, default: '' },
    soldToUserId: { type: Number, default: 0 },
    soldAt: { type: Date, default: null }
  },
  { timestamps: true }
);

stockItemSchema.index({ product: 1, status: 1, createdAt: 1 });

export const StockItem = mongoose.model('StockItem', stockItemSchema);
