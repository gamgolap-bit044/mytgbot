export function inlineKeyboard(rows) {
  return { reply_markup: { inline_keyboard: rows.filter(Boolean).map((row) => row.filter(Boolean)) } };
}

export function button(text, callbackData) {
  return { text, callback_data: callbackData };
}

export function urlButton(text, url) {
  return { text, url };
}
