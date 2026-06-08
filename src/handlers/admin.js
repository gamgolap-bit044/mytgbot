import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { StockItem } from '../models/StockItem.js';
import { User } from '../models/User.js';
import { isAdmin, config } from '../config.js';
import { escHtml, cleanLines } from '../utils/text.js';
import { inlineKeyboard, button } from '../utils/keyboards.js';
import { setSetting, getSetting } from '../services/settings.js';
import { setState, clearState } from '../services/state.js';
import { addStockLines, getStockCount, reserveOneStock, markStockSold, releaseReservedStock, revealStockContent } from '../services/stocks.js';

function adminOnly(ctx) {
  return isAdmin(ctx.from?.id);
}

async function safeAnswer(ctx, text) {
  try {
    await ctx.answerCbQuery(text || undefined);
  } catch (_) {}
}

export async function showAdminPanel(ctx, edit = false) {
  if (!adminOnly(ctx)) return;
  const pending = await Order.countDocuments({ status: 'pending' });
  const products = await Product.countDocuments({ active: true });
  const available = await StockItem.countDocuments({ status: 'available' });

  const text =
    `⚙️ <b>Admin Panel</b>\n\n` +
    `Products: <b>${products}</b>\n` +
    `Available stock: <b>${available}</b>\n` +
    `Pending orders: <b>${pending}</b>`;

  const rows = [
    [button('➕ Add Product', 'adm:add_product'), button('📦 Add Stock', 'adm:add_stock_choose')],
    [button('📋 Pending Orders', 'adm:pending'), button('📊 Stock List', 'adm:stock')],
    [button('📈 Sales Report', 'adm:sales'), button('✏️ Manage Products', 'adm:products')],
    [button('⚙️ Settings', 'adm:settings'), button('📢 Broadcast', 'adm:broadcast')],
    [button('⬅️ Store Home', 'home')]
  ];

  if (edit && ctx.callbackQuery?.message) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', ...inlineKeyboard(rows) }).catch(() => ctx.reply(text, { parse_mode: 'HTML', ...inlineKeyboard(rows) }));
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', ...inlineKeyboard(rows) });
  }
}

export async function showSettings(ctx) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);

  const uid = await getSetting('binance_pay_uid', '');
  const channel = await getSetting('announcement_channel', '');
  const channelUrl = await getSetting('announcement_channel_url', '');
  const force = await getSetting('force_channel_join', false);
  const threshold = await getSetting('low_stock_threshold', config.lowStockThreshold);

  const text =
    `⚙️ <b>Settings</b>\n\n` +
    `Binance UID: <code>${escHtml(uid || 'Not set')}</code>\n` +
    `Channel: <code>${escHtml(channel || 'Not set')}</code>\n` +
    `Channel URL: <code>${escHtml(channelUrl || 'Not set')}</code>\n` +
    `Force join: <b>${force ? 'ON' : 'OFF'}</b>\n` +
    `Low stock alert: <b>${threshold}</b>\n\n` +
    `Commands:\n` +
    `<code>/setbinanceuid 123456789</code>\n` +
    `<code>/setchannel @channel https://t.me/channel on</code>\n` +
    `<code>/setlowstock 3</code>`;

  await ctx.editMessageText(text, {
    parse_mode: 'HTML',
    ...inlineKeyboard([[button('⬅️ Admin Panel', 'adm:panel')]])
  }).catch(() => ctx.reply(text, { parse_mode: 'HTML' }));
}

export async function listProductsAdmin(ctx) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);

  const products = await Product.find().sort({ sortOrder: 1, createdAt: 1 }).lean();
  if (!products.length) {
    return ctx.reply('No products yet. Use Add Product.');
  }

  const rows = [];
  let text = '✏️ <b>Manage Products</b>\n\n';
  for (const p of products) {
    const stock = await getStockCount(p._id);
    text += `${p.active ? '✅' : '🚫'} ${p.logoEmoji || '📦'} <b>${escHtml(p.name)}</b> — Stock: ${stock}\n`;
    rows.push([button(`${p.logoEmoji || '📦'} ${p.name}`.slice(0, 60), `adm:product:${p._id}`)]);
  }
  rows.push([button('⬅️ Admin Panel', 'adm:panel')]);

  await ctx.editMessageText(text, { parse_mode: 'HTML', ...inlineKeyboard(rows) }).catch(() => ctx.reply(text, { parse_mode: 'HTML', ...inlineKeyboard(rows) }));
}

export async function showProductAdmin(ctx, productId) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);

  const p = await Product.findById(productId).lean();
  if (!p) return ctx.reply('Product not found.');
  const stock = await getStockCount(p._id);
  const sold = await StockItem.countDocuments({ product: p._id, status: 'sold' });

  const text =
    `${p.logoEmoji || '📦'} <b>${escHtml(p.name)}</b>\n\n` +
    `Price: <b>${escHtml(p.priceText || '')}</b>\n` +
    `Warranty: <b>${escHtml(p.warranty || '')}</b>\n` +
    `Active: <b>${p.active ? 'Yes' : 'No'}</b>\n` +
    `Available stock: <b>${stock}</b>\n` +
    `Sold: <b>${sold}</b>\n\n` +
    `${escHtml(p.description || '')}`;

  await ctx.editMessageText(text, {
    parse_mode: 'HTML',
    ...inlineKeyboard([
      [button('📦 Add Stock', `adm:addstock:${p._id}`)],
      [button(p.active ? '🚫 Disable' : '✅ Enable', `adm:toggleproduct:${p._id}`)],
      [button('🗑 Delete', `adm:deleteproduct:${p._id}`)],
      [button('⬅️ Products', 'adm:products')]
    ])
  }).catch(() => ctx.reply(text, { parse_mode: 'HTML' }));
}

export async function startAddProduct(ctx) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);
  await setState(ctx.from.id, 'admin_add_product', 'name', {});
  await ctx.reply('➕ Send product name. Example: ChatGPT Plus Gmail Account\n\n/cancel to stop');
}

export async function handleAdminAddProduct(ctx, state) {
  const text = ctx.message.text.trim();
  const data = state.data || {};

  if (state.step === 'name') {
    data.name = text;
    await setState(ctx.from.id, 'admin_add_product', 'logo', data);
    return ctx.reply('Send product logo emoji. Example: 🤖');
  }
  if (state.step === 'logo') {
    data.logoEmoji = text.slice(0, 8) || '📦';
    await setState(ctx.from.id, 'admin_add_product', 'price', data);
    return ctx.reply('Send product price text. Example: 10 USDT or $10');
  }
  if (state.step === 'price') {
    data.priceText = text;
    await setState(ctx.from.id, 'admin_add_product', 'warranty', data);
    return ctx.reply('Send warranty text. Example: 5 Days Warranty');
  }
  if (state.step === 'warranty') {
    data.warranty = text;
    await setState(ctx.from.id, 'admin_add_product', 'description', data);
    return ctx.reply('Send product description.');
  }
  if (state.step === 'description') {
    data.description = text;
    await setState(ctx.from.id, 'admin_add_product', 'imageUrl', data);
    return ctx.reply('Send product image URL or type skip.');
  }
  if (state.step === 'imageUrl') {
    data.imageUrl = /^https?:\/\//i.test(text) ? text : '';
    const product = await Product.create({
      name: data.name,
      logoEmoji: data.logoEmoji || '📦',
      priceText: data.priceText || '',
      warranty: data.warranty || '',
      description: data.description || '',
      imageUrl: data.imageUrl || '',
      createdBy: ctx.from.id
    });
    await clearState(ctx.from.id);
    await ctx.reply(`✅ Product added: ${product.logoEmoji} ${product.name}`);
    return showProductAdmin(ctx, product._id);
  }
}

export async function chooseProductForStock(ctx) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);

  const products = await Product.find({ active: true }).sort({ sortOrder: 1, createdAt: 1 }).lean();
  if (!products.length) return ctx.reply('No active products. Add product first.');

  const rows = products.map((p) => [button(`${p.logoEmoji || '📦'} ${p.name}`.slice(0, 60), `adm:addstock:${p._id}`)]);
  rows.push([button('⬅️ Admin Panel', 'adm:panel')]);
  await ctx.reply('Select product for stock:', inlineKeyboard(rows));
}

export async function startAddStock(ctx, productId) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);
  const product = await Product.findById(productId).lean();
  if (!product) return ctx.reply('Product not found.');

  await setState(ctx.from.id, 'admin_add_stock', 'lines', { productId: String(product._id) });
  await ctx.reply(
    `📦 Add stock for: <b>${escHtml(product.name)}</b>\n\n` +
    `Send one stock item per line. Example:\n` +
    `<code>email1@gmail.com | password | recovery</code>\n` +
    `<code>email2@gmail.com | password | recovery</code>\n\n` +
    `/cancel to stop`,
    { parse_mode: 'HTML' }
  );
}

export async function handleAdminAddStock(ctx, state) {
  const lines = cleanLines(ctx.message.text);
  if (!lines.length) return ctx.reply('No valid stock lines found. Send one item per line.');

  const count = await addStockLines(state.data.productId, lines);
  await clearState(ctx.from.id);
  const current = await getStockCount(state.data.productId);
  await ctx.reply(`✅ ${count} stock item(s) added. Current stock: ${current}`);
}

export async function listStock(ctx) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);

  const products = await Product.find().sort({ sortOrder: 1, createdAt: 1 }).lean();
  let text = '📊 <b>Stock List</b>\n\n';
  for (const p of products) {
    const available = await StockItem.countDocuments({ product: p._id, status: 'available' });
    const sold = await StockItem.countDocuments({ product: p._id, status: 'sold' });
    text += `${p.logoEmoji || '📦'} <b>${escHtml(p.name)}</b>\nAvailable: ${available} | Sold: ${sold}\n\n`;
  }
  await ctx.reply(text || 'No stock.', { parse_mode: 'HTML', ...inlineKeyboard([[button('⬅️ Admin Panel', 'adm:panel')]]) });
}

export async function showSalesReport(ctx) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const totalSales = await Order.countDocuments({ status: 'approved' });
  const todaySales = await Order.countDocuments({ status: 'approved', approvedAt: { $gte: startOfToday } });
  const pending = await Order.countDocuments({ status: 'pending' });
  const rejected = await Order.countDocuments({ status: 'rejected' });

  const products = await Product.find().sort({ sortOrder: 1, createdAt: 1 }).lean();

  let text =
    `📈 <b>Sales Report</b>\n\n` +
    `Total sold until now: <b>${totalSales}</b>\n` +
    `Sold today: <b>${todaySales}</b>\n` +
    `Pending orders: <b>${pending}</b>\n` +
    `Rejected orders: <b>${rejected}</b>\n\n` +
    `<b>Product-wise sales:</b>\n`;

  if (!products.length) {
    text += `No products found.`;
  } else {
    for (const p of products) {
      const sold = await Order.countDocuments({ product: p._id, status: 'approved' });
      const soldToday = await Order.countDocuments({ product: p._id, status: 'approved', approvedAt: { $gte: startOfToday } });
      const available = await StockItem.countDocuments({ product: p._id, status: 'available' });
      text += `\n${p.logoEmoji || '📦'} <b>${escHtml(p.name)}</b>\nSold: <b>${sold}</b> | Today: <b>${soldToday}</b> | Stock: <b>${available}</b>\n`;
    }
  }

  await ctx.reply(text, {
    parse_mode: 'HTML',
    ...inlineKeyboard([[button('🔄 Refresh', 'adm:sales')], [button('⬅️ Admin Panel', 'adm:panel')]])
  });
}

export async function showPendingOrders(ctx) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);

  const orders = await Order.find({ status: 'pending' }).populate('product').sort({ submittedAt: 1 }).limit(10).lean();
  if (!orders.length) return ctx.reply('No pending orders.');

  for (const order of orders) {
    const text =
      `📋 <b>Pending Order</b>\n\n` +
      `Order ID: <code>${escHtml(order.orderNo)}</code>\n` +
      `Product: <b>${escHtml(order.product?.name || 'Unknown')}</b>\n` +
      `Price: <b>${escHtml(order.priceText || '')}</b>\n` +
      `User: ${order.username ? '@' + escHtml(order.username) : escHtml(order.fullName || '')}\n` +
      `Telegram ID: <code>${order.userTelegramId}</code>\n` +
      `Binance TxID: <code>${escHtml(order.invoiceTxId)}</code>`;

    await ctx.reply(text, {
      parse_mode: 'HTML',
      ...inlineKeyboard([[button('✅ Approve', `ord:approve:${order.orderNo}`), button('❌ Reject', `ord:reject:${order.orderNo}`)]])
    });
  }
}

async function notifyLowStock(ctx, productId) {
  const threshold = Number(await getSetting('low_stock_threshold', config.lowStockThreshold));
  const count = await getStockCount(productId);
  if (count <= threshold) {
    const p = await Product.findById(productId).lean();
    const msg = `⚠️ Low stock alert: ${p?.name || 'Product'} only ${count} left.`;
    for (const adminId of config.adminIds) {
      await ctx.telegram.sendMessage(adminId, msg).catch(() => {});
    }
  }
}

export async function approveOrder(ctx, orderNo) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx, 'Approving...');

  const order = await Order.findOne({ orderNo }).populate('product');
  if (!order) return ctx.reply('Order not found.');
  if (order.status !== 'pending') return ctx.reply(`Order is already ${order.status}.`);

  const stock = await reserveOneStock(order.product._id, order.orderNo);
  if (!stock) return ctx.reply('No stock available for this product. Add stock first.');

  try {
    const content = revealStockContent(stock);
    await markStockSold(stock._id, order.userTelegramId);

    order.status = 'approved';
    order.deliveredStock = stock._id;
    order.adminId = ctx.from.id;
    order.approvedAt = new Date();
    await order.save();

    const userText =
      `✅ <b>Payment Verified</b>\n\n` +
      `Order ID: <code>${escHtml(order.orderNo)}</code>\n` +
      `Product: <b>${escHtml(order.product.name)}</b>\n\n` +
      `🔐 <b>Your Product Details:</b>\n` +
      `<pre>${escHtml(content)}</pre>\n` +
      `🛡 Warranty: <b>${escHtml(order.product.warranty || 'N/A')}</b>\n\n` +
      `Thank you.`;

    await ctx.telegram.sendMessage(order.userTelegramId, userText, { parse_mode: 'HTML' });
    await ctx.reply(`✅ Approved and delivered. Order: ${order.orderNo}`);
    await notifyLowStock(ctx, order.product._id);
  } catch (err) {
    await releaseReservedStock(stock._id);
    await ctx.reply(`Delivery failed: ${err.message}`);
  }
}

export async function rejectOrder(ctx, orderNo) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx, 'Rejected');
  const order = await Order.findOne({ orderNo }).populate('product');
  if (!order) return ctx.reply('Order not found.');
  if (!['pending', 'awaiting_txid'].includes(order.status)) return ctx.reply(`Order is already ${order.status}.`);

  order.status = 'rejected';
  order.adminId = ctx.from.id;
  order.rejectedAt = new Date();
  await order.save();

  await ctx.telegram.sendMessage(
    order.userTelegramId,
    `❌ Your order <code>${escHtml(order.orderNo)}</code> was rejected. Please contact admin if payment was sent correctly.`,
    { parse_mode: 'HTML' }
  ).catch(() => {});
  await ctx.reply(`❌ Rejected. Order: ${order.orderNo}`);
}

export async function toggleProduct(ctx, productId) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);
  const p = await Product.findById(productId);
  if (!p) return ctx.reply('Product not found.');
  p.active = !p.active;
  await p.save();
  await showProductAdmin(ctx, productId);
}

export async function deleteProduct(ctx, productId) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);
  const stockCount = await StockItem.countDocuments({ product: productId, status: { $ne: 'sold' } });
  if (stockCount > 0) {
    await Product.findByIdAndUpdate(productId, { $set: { active: false } });
    return ctx.reply('Product has unsold stock, so it was disabled instead of deleted.');
  }
  await Product.findByIdAndDelete(productId);
  await ctx.reply('Product deleted.');
}

export async function handleSetBinanceUid(ctx) {
  if (!adminOnly(ctx)) return;
  const uid = ctx.message.text.split(' ').slice(1).join(' ').trim();
  if (!uid) return ctx.reply('Usage: /setbinanceuid 123456789');
  await setSetting('binance_pay_uid', uid);
  await ctx.reply(`✅ Binance Pay UID set: ${uid}`);
}

export async function handleSetChannel(ctx) {
  if (!adminOnly(ctx)) return;
  const parts = ctx.message.text.split(' ').slice(1);
  const channel = parts[0] || '';
  const url = parts[1] || '';
  const force = (parts[2] || '').toLowerCase();
  if (!channel || !url) return ctx.reply('Usage: /setchannel @channel https://t.me/channel on\nUse off instead of on to disable force join.');
  await setSetting('announcement_channel', channel);
  await setSetting('announcement_channel_url', url);
  await setSetting('force_channel_join', force === 'on' || force === 'true');
  await ctx.reply(`✅ Channel settings updated. Force join: ${force === 'on' || force === 'true' ? 'ON' : 'OFF'}\nMake sure bot is admin in this channel if force join is ON.`);
}

export async function handleSetLowStock(ctx) {
  if (!adminOnly(ctx)) return;
  const n = Number(ctx.message.text.split(' ')[1]);
  if (!Number.isFinite(n) || n < 0) return ctx.reply('Usage: /setlowstock 3');
  await setSetting('low_stock_threshold', n);
  await ctx.reply(`✅ Low stock threshold set: ${n}`);
}

export async function startBroadcast(ctx) {
  if (!adminOnly(ctx)) return;
  await safeAnswer(ctx);
  await setState(ctx.from.id, 'admin_broadcast', 'message', {});
  await ctx.reply('📢 Send broadcast message. /cancel to stop');
}

export async function handleBroadcast(ctx) {
  const message = ctx.message.text;
  const users = await User.find({ blocked: false }).lean();
  let sent = 0;
  let failed = 0;
  for (const user of users) {
    try {
      await ctx.telegram.sendMessage(user.telegramId, message);
      sent++;
    } catch (_) {
      failed++;
    }
  }
  await clearState(ctx.from.id);
  await ctx.reply(`📢 Broadcast done. Sent: ${sent}, failed: ${failed}`);
}

export async function seedDemo(ctx) {
  if (!adminOnly(ctx)) return;
  const count = await Product.countDocuments();
  if (count > 0) return ctx.reply('Products already exist. Seed skipped.');
  await Product.insertMany([
    { name: 'ChatGPT Plus Gmail Account', logoEmoji: '🤖', priceText: '10 USDT', warranty: '5 Days', description: 'Gmail registered account. Delivery after payment approval.' },
    { name: 'Claude AI Premium Seat', logoEmoji: '🧠', priceText: '8 USDT', warranty: 'Full Warranty', description: 'Premium seat. Delivery after payment approval.' },
    { name: 'Gemini Pro 18M Active Mail', logoEmoji: '💎', priceText: '6 USDT', warranty: 'No Warranty', description: 'Gemini Pro active on your mail.' }
  ]);
  await ctx.reply('✅ Demo products added. Now use Admin Panel > Add Stock.');
}
