export const LIVE_TITLE_COLOR_BLACK = "#171717";
export const LIVE_TITLE_COLOR_RED = "#a71924";

export function isLiveTitleColor(value) {
  return typeof value === "string"
    && [LIVE_TITLE_COLOR_BLACK, LIVE_TITLE_COLOR_RED].includes(value.toLowerCase());
}

export function normalizeLiveTitleColor(value) {
  return isLiveTitleColor(value) ? value.toLowerCase() : LIVE_TITLE_COLOR_BLACK;
}
