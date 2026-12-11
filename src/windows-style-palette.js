(function (global) {
  "use strict";

  function luminance(hex) {
    const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
      .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  }

  function contrastRatio(foreground, background) {
    const first = luminance(foreground);
    const second = luminance(background);
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
  }

  function readableBackground(text, preferred) {
    if (contrastRatio(text, preferred) >= 4.5) return preferred;
    return contrastRatio(text, "#000000") >= contrastRatio(text, "#ffffff") ? "#000000" : "#ffffff";
  }

  function mixColors(from, to, amount) {
    return "#" + [1, 3, 5].map(index => {
      const base = parseInt(from.slice(index, index + 2), 16);
      const color = parseInt(to.slice(index, index + 2), 16);
      return Math.round(base + (color - base) * amount).toString(16).padStart(2, "0");
    }).join("");
  }

  function tintedBackground(background, accent, text, amount) {
    const tint = mixColors(background, accent, amount);
    const readable = readableBackground(text, tint);
    return readable === tint ? tint : mixColors(background, readable, amount);
  }

  function paletteFor(choice, defaults) {
    const { text, background: preferred, accent } = choice.mode === "custom" ? choice : defaults;
    const background = readableBackground(text, preferred);
    const surface = tintedBackground(background, accent, text, 0.12);
    const hover = tintedBackground(background, accent, text, 0.23);
    const selected = tintedBackground(background, accent, text, 0.34);
    const highlight = [background, surface, hover, selected].every(color => contrastRatio(accent, color) >= 3)
      ? accent : text;
    return { text, background, accent, surface, hover, selected, highlight, fallback: background !== preferred };
  }

  const api = { contrastRatio, paletteFor };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (global) global.BockisWindowsStylePalette = api;
})(typeof window !== "undefined" ? window : null);
