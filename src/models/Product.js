import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    logoEmoji: { type: String, default: '📦' },
    imageUrl: { type: String, default: '' },
    priceText: { type: String, default: '' },
    warranty: { type: String, default: '' },
    description: { type: String, default: '' },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 100 },
    createdBy: { type: Number, default: 0 }
  },
  { timestamps: true }
);

productSchema.index({ active: 1, sortOrder: 1, createdAt: 1 });

export const Product = mongoose.model('Product', productSchema);
