export const LIVE_TITLE_COLOR_BLACK = "#171717";
export const LIVE_TITLE_COLOR_RED = "#a71924";

export function isLiveTitleColor(value) {
  return typeof value === "string"
    && [LIVE_TITLE_COLOR_BLACK, LIVE_TITLE_COLOR_RED].includes(value.toLowerCase());
}

export function normalizeLiveTitleColor(value) {
  return isLiveTitleColor(value) ? value.toLowerCase() : LIVE_TITLE_COLOR_BLACK;
}

export function normalizeLiveQuotes(value) {
  return typeof value === "string"
    ? value.replace(/[«»“”„‟]/g, '"').replace(
      /"([ \t\u00a0\u2009\u202f]*)([^"]*?)([ \t\u00a0\u2009\u202f]*)"/g,
      (_match, _leadingSpace, content) => `"${content}"`,
    )
    : "";
}

export function getLiveTimeMinutes(value) {
  const match = typeof value === "string" ? value.match(/^([01]\d|2[0-3]):([0-5]\d)$/) : null;
  return match ? Number(match[1]) * 60 + Number(match[2]) : -1;
}
