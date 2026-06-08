import { StockItem } from '../models/StockItem.js';
import { Product } from '../models/Product.js';
import { encryptText, decryptText } from '../utils/crypto.js';

export async function getStockCount(productId) {
  return StockItem.countDocuments({ product: productId, status: 'available' });
}

export async function getStockCounts(productIds) {
  const rows = await StockItem.aggregate([
    { $match: { product: { $in: productIds }, status: 'available' } },
    { $group: { _id: '$product', count: { $sum: 1 } } }
  ]);
  const map = new Map(rows.map((row) => [String(row._id), row.count]));
  return map;
}

export async function addStockLines(productId, lines) {
  const product = await Product.findById(productId);
  if (!product) throw new Error('Product not found');

  const docs = lines.map((line) => ({
    product: product._id,
    contentEnc: encryptText(line),
    status: 'available'
  }));
  if (!docs.length) return 0;
  await StockItem.insertMany(docs);
  return docs.length;
}

export async function reserveOneStock(productId, orderNo) {
  return StockItem.findOneAndUpdate(
    { product: productId, status: 'available' },
    { $set: { status: 'reserved', reservedForOrder: orderNo } },
    { sort: { createdAt: 1 }, new: true }
  );
}

export async function markStockSold(stockId, userId) {
  return StockItem.findByIdAndUpdate(
    stockId,
    { $set: { status: 'sold', soldToUserId: userId, soldAt: new Date() } },
    { new: true }
  );
}

export async function releaseReservedStock(stockId) {
  return StockItem.findByIdAndUpdate(
    stockId,
    { $set: { status: 'available', reservedForOrder: '' } },
    { new: true }
  );
}

export function revealStockContent(stockItem) {
  return decryptText(stockItem.contentEnc);
}
