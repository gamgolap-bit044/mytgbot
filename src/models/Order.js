import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    orderNo: { type: String, required: true, unique: true, index: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    userTelegramId: { type: Number, required: true, index: true },
    username: { type: String, default: '' },
    fullName: { type: String, default: '' },
    priceText: { type: String, default: '' },
    invoiceTxId: { type: String, default: '', index: true },
    status: {
      type: String,
      enum: ['awaiting_txid', 'pending', 'approved', 'rejected', 'cancelled'],
      default: 'awaiting_txid',
      index: true
    },
    deliveredStock: { type: mongoose.Schema.Types.ObjectId, ref: 'StockItem', default: null },
    adminId: { type: Number, default: 0 },
    adminNote: { type: String, default: '' },
    submittedAt: { type: Date, default: null },
    approvedAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

orderSchema.index(
  { invoiceTxId: 1 },
  { unique: true, partialFilterExpression: { invoiceTxId: { $type: 'string', $gt: '' } } }
);

export const Order = mongoose.model('Order', orderSchema);
