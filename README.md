# Telegram Digital Store Bot

Node.js + Telegraf + MongoDB bot for selling digital products with manual Binance Pay verification.

## Features

- `/start` store home with stock announcement channel join button
- Product list with emoji/logo, green/red stock status using 🟢/🔴 text
- Product details with optional image URL, price, warranty, description, stock
- Binance Pay UID payment instruction
- User submits Binance Pay Order ID / Transaction ID
- Admin receives pending order with Approve / Reject buttons
- Approve automatically delivers one available stock item to the user
- Stock auto decreases after delivery
- Duplicate Transaction ID protection
- Admin product add, stock add, stock list, pending orders, settings, broadcast
- Optional force-join channel check
- Low stock alert
- Stock content encrypted in MongoDB using `STOCK_SECRET_KEY`
- Webhook mode for Render; polling mode for local test

## Important Telegram limit

Telegram inline keyboard buttons do not allow custom background colors. This bot uses 🟢 and 🔴 in the button text. If you need full green/red card design like a website, build a Telegram WebApp later using the same MongoDB.

## Environment variables

Copy `.env.example` to `.env` for local testing.

Required:

```env
BOT_TOKEN=123456789:YOUR_TELEGRAM_BOT_TOKEN
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.example.mongodb.net/tg_store?retryWrites=true&w=majority
ADMIN_IDS=123456789,987654321
STOCK_SECRET_KEY=change-this-to-a-long-random-secret
```

Render webhook:

```env
WEBHOOK_URL=https://your-service-name.onrender.com
WEBHOOK_PATH=/telegram/webhook
PORT=10000
```

Optional defaults:

```env
STORE_NAME=Shimul Digital Store
BINANCE_PAY_UID=your-binance-pay-uid
LOW_STOCK_THRESHOLD=3
FORCE_CHANNEL_JOIN=false
ANNOUNCEMENT_CHANNEL=@your_channel_username
ANNOUNCEMENT_CHANNEL_URL=https://t.me/your_channel_username
```

## Local run

```bash
npm install
npm run dev
```

If `WEBHOOK_URL` is empty, the bot runs with polling mode locally.

## Render deploy

1. Push this folder to GitHub.
2. Render Dashboard > New > Web Service.
3. Connect the GitHub repository.
4. Runtime: Node.
5. Build Command: `npm install`
6. Start Command: `npm start`
7. Add environment variables from `.env.example`.
8. After Render gives your URL, set `WEBHOOK_URL=https://your-service-name.onrender.com`.
9. Redeploy.

## MongoDB Atlas setup

1. Create a free/shared cluster.
2. Create a database user and password.
3. Network Access: allow Render IP or for simple start use `0.0.0.0/0`.
4. Connect > Drivers > Node.js and copy the connection string.
5. Replace username/password/db name and put it in `MONGODB_URI`.

## BotFather setup

1. Open Telegram `@BotFather`.
2. `/newbot` and create your bot.
3. Copy token to `BOT_TOKEN`.
4. Open your own bot and press Start.
5. Get your Telegram numeric ID from a user info bot, then put it in `ADMIN_IDS`.

## Admin commands

```text
/admin
/addproduct
/setbinanceuid 123456789
/setchannel @your_channel https://t.me/your_channel on
/setlowstock 3
/seed
/cancel
```

## First setup flow

1. `/setbinanceuid YOUR_BINANCE_UID`
2. `/setchannel @yourchannel https://t.me/yourchannel off`
3. `/addproduct`
4. `/admin` > Add Stock
5. Test buying from another Telegram account
6. Approve order from admin message

## Force channel join

Use:

```text
/setchannel @yourchannel https://t.me/yourchannel on
```

Then add your bot as admin in that channel. Telegram requires the bot to access membership status for reliable join checking.

## Stock format

One item per line:

```text
email1@gmail.com | password | recovery info
email2@gmail.com | password | recovery info
```

The exact text line will be delivered to the buyer after approval.

## Safety note

Only sell products/accounts/licenses that you are legally allowed to sell and that do not violate the original service's rules. Do not store real customer secrets unless you have permission.
