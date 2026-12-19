// scripts/generate-icons.js
// Generates app icons from SVG design.
// Run: node scripts/generate-icons.js

const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const assetsDir = path.join(__dirname, '..', 'assets');

// ── SVG definitions ───────────────────────────────────────────────

// Main icon: full bleed purple bg, centered "m", sparkle top-right
// Used for: iOS icon, general icon (Apple applies rounded corners)
const iconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#5B52D8"/>
  <text
    x="818" y="206"
    font-size="215"
    font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
    font-weight="500"
    fill="#2ECFB0"
    text-anchor="middle"
    dominant-baseline="middle"
  >✦</text>
  <text
    x="512" y="552"
    font-size="594"
    font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
    font-weight="500"
    fill="#ffffff"
    text-anchor="middle"
    dominant-baseline="middle"
  >m</text>
</svg>`;

// Adaptive icon: same design but with extra padding (Android crops to circle/squircle)
// Content should be within center 66% of canvas
const adaptiveIconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#5B52D8"/>
  <text
    x="760" y="260"
    font-size="175"
    font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
    font-weight="500"
    fill="#2ECFB0"
    text-anchor="middle"
    dominant-baseline="middle"
  >✦</text>
  <text
    x="512" y="540"
    font-size="480"
    font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
    font-weight="500"
    fill="#ffffff"
    text-anchor="middle"
    dominant-baseline="middle"
  >m</text>
</svg>`;

// Splash screen: dark bg, centered logo mark with rounded corners
const splashSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1284" height="2778" viewBox="0 0 1284 2778">
  <rect width="1284" height="2778" fill="#0F0E17"/>
  <rect x="492" y="1189" width="300" height="300" rx="79.5" fill="#5B52D8"/>
  <text
    x="638" y="1319"
    font-size="174"
    font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
    font-weight="500"
    fill="#ffffff"
    text-anchor="middle"
    dominant-baseline="middle"
  >m</text>
  <text
    x="745" y="1225"
    font-size="63"
    font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif"
    font-weight="500"
    fill="#2ECFB0"
    text-anchor="middle"
    dominant-baseline="middle"
  >✦</text>
</svg>`;

// ── Generate ──────────────────────────────────────────────────────

async function generate(svgString, outputPath, width, height) {
  await sharp(Buffer.from(svgString))
    .resize(width, height)
    .png()
    .toFile(outputPath);
  console.log(`✓  ${path.basename(outputPath)} (${width}×${height})`);
}

(async () => {
  console.log('Generating app icons...\n');
  await generate(iconSvg,         path.join(assetsDir, 'icon.png'),          1024, 1024);
  await generate(adaptiveIconSvg, path.join(assetsDir, 'adaptive-icon.png'), 1024, 1024);
  await generate(splashSvg,       path.join(assetsDir, 'splash.png'),        1284, 2778);
  console.log('\nDone! Icons saved to assets/');
})();
