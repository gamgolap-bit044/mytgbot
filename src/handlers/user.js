import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { isAdmin, config } from '../config.js';
import { escHtml } from '../utils/text.js';
import { inlineKeyboard, button, urlButton } from '../utils/keyboards.js';
import { getSetting } from '../services/settings.js';
import { getStockCount, getStockCounts } from '../services/stocks.js';
import { createOrder, txidAlreadyUsed } from '../services/orders.js';
import { setState, clearState } from '../services/state.js';

async function safeAnswer(ctx, text) {
  try {
    await ctx.answerCbQuery(text || undefined);
  } catch (_) {
    // Callback may already be answered.
  }
}

export async function isChannelJoined(ctx) {
  const force = await getSetting('force_channel_join', false);
  const channel = await getSetting('announcement_channel', '');
  if (!force || !channel || isAdmin(ctx.from?.id)) return true;

  try {
    const member = await ctx.telegram.getChatMember(channel, ctx.from.id);
    return ['creator', 'administrator', 'member'].includes(member.status);
  } catch (_err) {
    return false;
  }
}

export async function showJoinRequired(ctx) {
  const channelUrl = await getSetting('announcement_channel_url', '');
  const channel = await getSetting('announcement_channel', '');
  const rows = [];
  if (channelUrl) rows.push([urlButton('📢 Join Stock Announcement Channel', channelUrl)]);
  rows.push([button('✅ I Joined', 'check_join')]);

  const text =
    `📢 <b>Join Required</b>\n\n` +
    `Please join our stock announcement channel first.\n` +
    `${channel ? `Channel: <b>${escHtml(channel)}</b>\n` : ''}\n` +
    `After joining, click <b>I Joined</b>.`;

  await ctx.reply(text, { parse_mode: 'HTML', ...inlineKeyboard(rows) });
}

export async function showHome(ctx, edit = false) {
  if (!(await isChannelJoined(ctx))) {
    await showJoinRequired(ctx);
    return;
  }

  const storeName = await getSetting('store_name', config.storeName);
  const channelUrl = await getSetting('announcement_channel_url', '');
  const products = await Product.find({ active: true }).sort({ sortOrder: 1, createdAt: 1 }).lean();
  const counts = await getStockCounts(products.map((p) => p._id));

  const text =
    `🛍 <b>${escHtml(storeName)}</b>\n\n` +
    `📢 <b>Stock Announcement</b>\n` +
    `Join our stock announcement channel to get the latest stock updates.\n\n` +
    `👇 <b>Choose a product:</b>`;

  const rows = [];
  if (channelUrl) rows.push([urlButton('📢 Join Stock Announcement Channel', channelUrl)]);

  for (const product of products) {
    const count = counts.get(String(product._id)) || 0;
    const status = count > 0 ? `🟢 ${product.logoEmoji || '📦'} ${product.name} — Stock: ${count}` : `🔴 ${product.logoEmoji || '📦'} ${product.name} — Out of stock`;
    rows.push([button(status.slice(0, 64), `product:${product._id}`)]);
  }

  if (!products.length) rows.push([button('No products available yet', 'noop')]);
  if (isAdmin(ctx.from?.id)) rows.push([button('⚙️ Admin Panel', 'adm:panel')]);

  const options = { parse_mode: 'HTML', ...inlineKeyboard(rows) };

  if (edit && ctx.callbackQuery?.message) {
    await ctx.editMessageText(text, options).catch(() => ctx.reply(text, options));
  } else {
    await ctx.reply(text, options);
  }
}

export async function showProduct(ctx, productId) {
  await safeAnswer(ctx);

  if (!(await isChannelJoined(ctx))) {
    await showJoinRequired(ctx);
    return;
  }

  const product = await Product.findById(productId).lean();
  if (!product || !product.active) {
    await ctx.reply('Product not found.');
    return;
  }

  const stock = await getStockCount(product._id);
  const status = stock > 0 ? `🟢 In stock: ${stock}` : '🔴 Out of stock';
  const text =
    `${product.logoEmoji || '📦'} <b>${escHtml(product.name)}</b>\n\n` +
    `💰 <b>Price:</b> ${escHtml(product.priceText || 'Ask admin')}\n` +
    `🛡 <b>Warranty:</b> ${escHtml(product.warranty || 'N/A')}\n` +
    `📦 <b>Status:</b> ${escHtml(status)}\n\n` +
    `${escHtml(product.description || 'No description added.')}`;

  const rows = [];
  if (stock > 0) rows.push([button('🛒 Buy Now', `buy:${product._id}`)]);
  else {
    const channelUrl = await getSetting('announcement_channel_url', '');
    if (channelUrl) rows.push([urlButton('📢 Join Restock Channel', channelUrl)]);
  }
  rows.push([button('⬅️ Back', 'home')]);

  const options = { parse_mode: 'HTML', ...inlineKeyboard(rows) };

  if (product.imageUrl) {
    await ctx.replyWithPhoto(product.imageUrl, { caption: text, parse_mode: 'HTML', ...inlineKeyboard(rows) }).catch(() => ctx.reply(text, options));
  } else if (ctx.callbackQuery?.message) {
    await ctx.editMessageText(text, options).catch(() => ctx.reply(text, options));
  } else {
    await ctx.reply(text, options);
  }
}

export async function startBuy(ctx, productId) {
  await safeAnswer(ctx);

  if (!(await isChannelJoined(ctx))) {
    await showJoinRequired(ctx);
    return;
  }

  const product = await Product.findById(productId);
  if (!product || !product.active) return ctx.reply('Product not found.');

  const stock = await getStockCount(product._id);
  if (stock < 1) {
    return ctx.reply('Sorry, this product is out of stock right now.');
  }

  const order = await createOrder({ product, user: ctx.from, priceText: product.priceText });
  const uid = await getSetting('binance_pay_uid', '');
  const note = await getSetting('payment_note', 'Send payment using Binance Pay, then submit your Binance Pay Order ID / Transaction ID.');

  const text =
    `🧾 <b>Order Created</b>\n\n` +
    `Order ID: <code>${escHtml(order.orderNo)}</code>\n` +
    `Product: <b>${escHtml(product.name)}</b>\n` +
    `Price: <b>${escHtml(product.priceText || 'Ask admin')}</b>\n\n` +
    `💳 <b>Payment Method: Binance Pay</b>\n` +
    `UID: <code>${escHtml(uid || 'ADMIN_UID_NOT_SET')}</code>\n\n` +
    `${escHtml(note)}\n\n` +
    `After completing payment, click <b>I Paid</b> and send your Binance Pay Order ID / Transaction ID.`;

  await ctx.reply(text, {
    parse_mode: 'HTML',
    ...inlineKeyboard([
      [button('✅ I Paid', `paid:${order.orderNo}`)],
      [button('❌ Cancel', `cancel:${order.orderNo}`)]
    ])
  });
}

export async function askForTxid(ctx, orderNo) {
  await safeAnswer(ctx);
  const order = await Order.findOne({ orderNo, userTelegramId: ctx.from.id });
  if (!order) return ctx.reply('Order not found.');
  if (!['awaiting_txid', 'pending'].includes(order.status)) return ctx.reply(`This order is already ${order.status}.`);

  await setState(ctx.from.id, 'submit_txid', 'waiting', { orderNo });
  await ctx.reply(
    `Please send your <b>Binance Pay Order ID / Transaction ID</b> for order <code>${escHtml(orderNo)}</code>.`,
    { parse_mode: 'HTML' }
  );
}

export async function cancelOrder(ctx, orderNo) {
  await safeAnswer(ctx, 'Cancelled');
  const order = await Order.findOne({ orderNo, userTelegramId: ctx.from.id });
  if (!order) return ctx.reply('Order not found.');
  if (order.status === 'awaiting_txid') {
    order.status = 'cancelled';
    await order.save();
    await clearState(ctx.from.id);
    return ctx.reply('Order cancelled.');
  }
  return ctx.reply('This order cannot be cancelled now.');
}

export async function receiveTxid(ctx, state) {
  const txid = ctx.message.text.trim();
  if (txid.length < 4 || txid.length > 120) {
    await ctx.reply('Invalid Transaction ID. Please send the correct Binance Pay Order ID / Transaction ID.');
    return;
  }

  const order = await Order.findOne({ orderNo: state.data.orderNo, userTelegramId: ctx.from.id }).populate('product');
  if (!order) {
    await clearState(ctx.from.id);
    await ctx.reply('Order not found. Please start again with /start.');
    return;
  }

  if (await txidAlreadyUsed(txid)) {
    await ctx.reply('This Transaction ID was already submitted. Please send a different valid ID.');
    return;
  }

  order.invoiceTxId = txid;
  order.status = 'pending';
  order.submittedAt = new Date();
  await order.save();
  await clearState(ctx.from.id);

  await ctx.reply(
    `✅ Payment information submitted.\n\nOrder ID: <code>${escHtml(order.orderNo)}</code>\nStatus: <b>Pending admin approval</b>.`,
    { parse_mode: 'HTML' }
  );

  const adminText =
    `🆕 <b>New Order Pending</b>\n\n` +
    `Order ID: <code>${escHtml(order.orderNo)}</code>\n` +
    `Product: <b>${escHtml(order.product?.name || 'Unknown')}</b>\n` +
    `Price: <b>${escHtml(order.priceText || '')}</b>\n` +
    `User: ${order.username ? '@' + escHtml(order.username) : escHtml(order.fullName || '')}\n` +
    `Telegram ID: <code>${order.userTelegramId}</code>\n` +
    `Binance TxID: <code>${escHtml(txid)}</code>`;

  for (const adminId of config.adminIds) {
    await ctx.telegram.sendMessage(adminId, adminText, {
      parse_mode: 'HTML',
      ...inlineKeyboard([
        [button('✅ Approve', `ord:approve:${order.orderNo}`), button('❌ Reject', `ord:reject:${order.orderNo}`)]
      ])
    }).catch(() => {});
  }
}
