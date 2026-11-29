"use strict";
// The font files are NOT distributed in BOCKIS source archives.
// Users may opt in to obtain them from the Google Fonts repository (SIL OFL).
// Pin the repository revision so a later upstream change cannot silently change builds.
const REVISION = "5026800714d07231937d92eb4cceabf06e05d74e";
const FAMILY_FILES = Object.freeze({
  orbitron: "Orbitron[wght].ttf",
  oxanium: "Oxanium[wght].ttf",
  exo2: "Exo2[wght].ttf",
  chakrapetch: "ChakraPetch-Regular.ttf",
  electrolize: "Electrolize-Regular.ttf",
  titilliumweb: "TitilliumWeb-Regular.ttf",
  firamono: "FiraMono-Regular.ttf",
  jetbrainsmono: "JetBrainsMono[wght].ttf",
  ibmplexmono: "IBMPlexMono-Regular.ttf",
  sourcecodepro: "SourceCodePro[wght].ttf",
  spacemono: "SpaceMono-Regular.ttf"
});
function sourceUrl(family, name) {
  if (!Object.prototype.hasOwnProperty.call(FAMILY_FILES, family)) throw new Error("Unknown font family");
  return `https://raw.githubusercontent.com/google/fonts/${REVISION}/ofl/${family}/${encodeURIComponent(name)}`;
}
module.exports = { REVISION, FAMILY_FILES, sourceUrl };
