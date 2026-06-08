import { customAlphabet } from 'nanoid';
import { Order } from '../models/Order.js';
import { nowOrderDate } from '../utils/text.js';

const nano = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 5);

export function makeOrderNo() {
  return `ORD-${nowOrderDate()}-${nano()}`;
}

export async function createOrder({ product, user, priceText }) {
  const order = await Order.create({
    orderNo: makeOrderNo(),
    product: product._id,
    userTelegramId: user.id,
    username: user.username || '',
    fullName: [user.first_name, user.last_name].filter(Boolean).join(' '),
    priceText: priceText || product.priceText || '',
    status: 'awaiting_txid'
  });
  return order;
}

export async function txidAlreadyUsed(txid) {
  if (!txid) return false;
  const exists = await Order.exists({ invoiceTxId: txid, status: { $in: ['pending', 'approved'] } });
  return Boolean(exists);
}
