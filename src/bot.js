import { Telegraf } from 'telegraf';
import { config, isAdmin } from './config.js';
import { upsertTelegramUser } from './services/users.js';
import { getState, clearState } from './services/state.js';
import {
  showHome,
  showProduct,
  startBuy,
  askForTxid,
  cancelOrder,
  receiveTxid,
  showJoinRequired,
  isChannelJoined
} from './handlers/user.js';
import {
  showAdminPanel,
  showSettings,
  listProductsAdmin,
  showProductAdmin,
  startAddProduct,
  handleAdminAddProduct,
  chooseProductForStock,
  startAddStock,
  handleAdminAddStock,
  listStock,
  showSalesReport,
  showPendingOrders,
  approveOrder,
  rejectOrder,
  toggleProduct,
  deleteProduct,
  handleSetBinanceUid,
  handleSetChannel,
  handleSetLowStock,
  startBroadcast,
  handleBroadcast,
  seedDemo
} from './handlers/admin.js';

async function safeAnswer(ctx, text) {
  try {
    await ctx.answerCbQuery(text || undefined);
  } catch (_) {}
}

export function setupBot() {
  const bot = new Telegraf(config.botToken);

  bot.use(async (ctx, next) => {
    if (ctx.from) await upsertTelegramUser(ctx.from).catch(() => {});
    return next();
  });

  bot.catch(async (err, ctx) => {
    console.error('Bot error:', err);
    if (ctx?.reply) {
      await ctx.reply('Something went wrong. Please try again or contact admin.').catch(() => {});
    }
  });

  bot.start(async (ctx) => showHome(ctx));
  bot.command('help', async (ctx) => {
    const text =
      `Commands:\n` +
      `/start - Open store\n` +
      `/help - Help\n` +
      (isAdmin(ctx.from.id)
        ? `\nAdmin:\n/admin\n/sales\n/addproduct\n/setbinanceuid UID\n/setchannel @channel https://t.me/channel on\n/setlowstock 3\n/seed\n/cancel`
        : '');
    await ctx.reply(text);
  });

  bot.command('admin', async (ctx) => showAdminPanel(ctx));
  bot.command('sales', async (ctx) => showSalesReport(ctx));
  bot.command('addproduct', async (ctx) => startAddProduct(ctx));
  bot.command('setbinanceuid', async (ctx) => handleSetBinanceUid(ctx));
  bot.command('setchannel', async (ctx) => handleSetChannel(ctx));
  bot.command('setlowstock', async (ctx) => handleSetLowStock(ctx));
  bot.command('seed', async (ctx) => seedDemo(ctx));
  bot.command('cancel', async (ctx) => {
    await clearState(ctx.from.id);
    await ctx.reply('Cancelled.');
  });

  bot.action('noop', async (ctx) => safeAnswer(ctx));
  bot.action('home', async (ctx) => {
    await safeAnswer(ctx);
    await showHome(ctx, true);
  });
  bot.action('check_join', async (ctx) => {
    await safeAnswer(ctx, 'Checking...');
    if (await isChannelJoined(ctx)) return showHome(ctx, true);
    return showJoinRequired(ctx);
  });

  bot.action(/^product:([a-f\d]{24})$/i, async (ctx) => showProduct(ctx, ctx.match[1]));
  bot.action(/^buy:([a-f\d]{24})$/i, async (ctx) => startBuy(ctx, ctx.match[1]));
  bot.action(/^paid:(ORD-[\dA-Z-]+)$/i, async (ctx) => askForTxid(ctx, ctx.match[1]));
  bot.action(/^cancel:(ORD-[\dA-Z-]+)$/i, async (ctx) => cancelOrder(ctx, ctx.match[1]));

  bot.action('adm:panel', async (ctx) => {
    await safeAnswer(ctx);
    await showAdminPanel(ctx, true);
  });
  bot.action('adm:add_product', async (ctx) => startAddProduct(ctx));
  bot.action('adm:add_stock_choose', async (ctx) => chooseProductForStock(ctx));
  bot.action('adm:pending', async (ctx) => showPendingOrders(ctx));
  bot.action('adm:stock', async (ctx) => listStock(ctx));
  bot.action('adm:sales', async (ctx) => showSalesReport(ctx));
  bot.action('adm:products', async (ctx) => listProductsAdmin(ctx));
  bot.action('adm:settings', async (ctx) => showSettings(ctx));
  bot.action('adm:broadcast', async (ctx) => startBroadcast(ctx));
  bot.action(/^adm:product:([a-f\d]{24})$/i, async (ctx) => showProductAdmin(ctx, ctx.match[1]));
  bot.action(/^adm:addstock:([a-f\d]{24})$/i, async (ctx) => startAddStock(ctx, ctx.match[1]));
  bot.action(/^adm:toggleproduct:([a-f\d]{24})$/i, async (ctx) => toggleProduct(ctx, ctx.match[1]));
  bot.action(/^adm:deleteproduct:([a-f\d]{24})$/i, async (ctx) => deleteProduct(ctx, ctx.match[1]));

  bot.action(/^ord:approve:(ORD-[\dA-Z-]+)$/i, async (ctx) => approveOrder(ctx, ctx.match[1]));
  bot.action(/^ord:reject:(ORD-[\dA-Z-]+)$/i, async (ctx) => rejectOrder(ctx, ctx.match[1]));

  bot.on('text', async (ctx) => {
    const state = await getState(ctx.from.id);
    if (!state) {
      if (ctx.message.text.startsWith('/')) return;
      return ctx.reply('Use /start to open the store.');
    }

    if (state.flow === 'submit_txid') return receiveTxid(ctx, state);
    if (state.flow === 'admin_add_product') return handleAdminAddProduct(ctx, state);
    if (state.flow === 'admin_add_stock') return handleAdminAddStock(ctx, state);
    if (state.flow === 'admin_broadcast') return handleBroadcast(ctx, state);

    await clearState(ctx.from.id);
    return ctx.reply('Unknown state cleared. Use /start.');
  });

  return bot;
}
