"use strict";
// Required original BOCKIS/eDEX fonts. Source archives may omit binaries.
// These are pinned SIL Open Font License assets from google/fonts.
// Integrity is checked against the immutable Git object IDs of this revision.
const REVISION = "5026800714d07231937d92eb4cceabf06e05d74e";
const CORE_FONTS = Object.freeze([
  Object.freeze({ name: "press-start-2p.ttf", family: "pressstart2p", upstream: "PressStart2P-Regular.ttf", gitBlob: "39adf42efa597906e53be689474ac82214112124" }),
  Object.freeze({ name: "rajdhani-500.ttf", family: "rajdhani", upstream: "Rajdhani-Medium.ttf", gitBlob: "a6960c6d7f50f57de0bb117158626f3c31edad9a" }),
  Object.freeze({ name: "rajdhani-600.ttf", family: "rajdhani", upstream: "Rajdhani-SemiBold.ttf", gitBlob: "d43750bd05c130d36c8e7fbeb06ecd7c5d3c3b17" }),
  Object.freeze({ name: "rajdhani-700.ttf", family: "rajdhani", upstream: "Rajdhani-Bold.ttf", gitBlob: "47af15713b45605a5d98241b8211a3409f522b34" }),
  Object.freeze({ name: "share-tech-mono.ttf", family: "sharetechmono", upstream: "ShareTechMono-Regular.ttf", gitBlob: "1611474a4cc94c3cb51664597cae92a6f3c68857" })
]);
const LICENSE_BLOBS = Object.freeze({
  pressstart2p: "22796dfe6e3784d69d255b0bf253e2b16f3281de",
  rajdhani: "6dd809659a8ccace7ccee108d024d33cd4f936da",
  sharetechmono: "2ff09c1b7647c10aaa9c8a1eccd4970b5f1ae177"
});
function upstreamUrl(family, filename) {
  if (!Object.hasOwn(LICENSE_BLOBS, family)) throw new Error(`Unknown font family: ${family}`);
  return `https://raw.githubusercontent.com/google/fonts/${REVISION}/ofl/${family}/${encodeURIComponent(filename)}`;
}
module.exports = { REVISION, CORE_FONTS, LICENSE_BLOBS, upstreamUrl };
