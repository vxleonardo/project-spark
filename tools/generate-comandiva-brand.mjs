/**
 * Comandiva — geração de todos os ativos de marca (rebrand 2026, Lote K).
 *
 * Uso: npm run brand:generate  (também roda via brand:install a cada build)
 *
 * Sistema:
 * - 1 cor de marca: Laranja-chama Comandiva #FF4D00 (cor própria, saturada,
 *   usada como preenchimento pleno); tinta quase-preta #171216;
 *   off-white #FAF7F8. Sem gradiente, sem segunda cor de marca.
 * - Símbolo: um "C" de prato (anel aberto) com o ponto do pedido no centro —
 *   1 forma geométrica, válida em preto puro e em 16 px.
 * - Wordmark: "comandiva" em Inter Bold com tracking fechado, sempre em
 *   contornos vetoriais (tools/brand/wordmark-paths.mjs) — sem depender de
 *   fonte instalada na máquina que renderiza.
 * - Nenhum PNG é editado manualmente: tudo nasce da geometria daqui.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import pngToIco from "png-to-ico";
import { WORDMARK, TAGLINE } from "./brand/wordmark-paths.mjs";

export const BRAND = {
  primary: "#FF4D00",
  primaryStrong: "#D63E00",
  ink: "#171216",
  paper: "#FFFFFF",
  offwhite: "#FAF7F8",
};

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const brandDir = path.join(root, "public", "brand");
const publicDir = path.join(root, "public");

/* ------------------------------------------------------------------ */
/* Símbolo — anel aberto (C/prato) + ponto central                     */
/* ------------------------------------------------------------------ */

const SYMBOL_VIEWBOX = "0 0 64 64";

function arcPath(cx, cy, r, gapDeg) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const x0 = cx + r * Math.cos(rad(gapDeg / 2));
  const y0 = cy + r * Math.sin(rad(gapDeg / 2));
  const x1 = cx + r * Math.cos(rad(-gapDeg / 2));
  const y1 = cy + r * Math.sin(rad(-gapDeg / 2));
  const large = 360 - gapDeg > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export function symbolMarkup(color) {
  return (
    `<path d="${arcPath(32, 32, 19.5, 84)}" fill="none" stroke="${color}" ` +
    `stroke-width="11" stroke-linecap="round"/>` +
    `<circle cx="32" cy="32" r="5.4" fill="${color}"/>`
  );
}

function symbolSvg(color) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SYMBOL_VIEWBOX}" role="img" aria-label="Comandiva">${symbolMarkup(color)}</svg>\n`;
}

/** Símbolo branco dentro do container arredondado na cor primária (lição Nubank). */
function containerSvg({ radius = 14.5, inset = 0.19, background = BRAND.primary, foreground = "#FFFFFF" } = {}) {
  const s = 1 - inset * 2;
  const offset = (64 * (1 - s)) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SYMBOL_VIEWBOX}" role="img" aria-label="Comandiva">` +
    `<rect width="64" height="64" rx="${radius}" fill="${background}"/>` +
    `<g transform="translate(${offset.toFixed(2)} ${offset.toFixed(2)}) scale(${s.toFixed(3)})">${symbolMarkup(foreground)}</g></svg>\n`
  );
}

/* ------------------------------------------------------------------ */
/* Wordmark e tagline em contornos                                     */
/* ------------------------------------------------------------------ */

function outlinedGroup(data, color) {
  return data.glyphs
    .map((g) => `<path transform="translate(${g.x} 0)" d="${g.d}"/>`)
    .join("");
}

/** Grupo reutilizável: posicione com translate(x, baselineY) scale(s, -s). */
function wordmarkGroup(color, x, baselineY, scale) {
  return `<g transform="translate(${x} ${baselineY}) scale(${scale} ${-scale})" fill="${color}">${outlinedGroup(WORDMARK, color)}</g>`;
}

const WM_TOP = 1590; // topo óptico (haste do "d" + overshoot), unidades de fonte
const WM_BOTTOM = -40; // overshoot abaixo da baseline

function wordmarkSvg(color) {
  const h = WM_TOP - WM_BOTTOM;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${-WM_TOP} ${WORDMARK.advance} ${h}" role="img" aria-label="Comandiva">` +
    `<g transform="scale(1 -1)" fill="${color}">${outlinedGroup(WORDMARK, color)}</g></svg>\n`
  );
}

/* ------------------------------------------------------------------ */
/* Lockups                                                             */
/* ------------------------------------------------------------------ */

/** Horizontal: símbolo 64 + wordmark ao lado. Altura total 64. */
function horizontalLockupSvg({ symbolColor = BRAND.primary, wordColor = BRAND.ink } = {}) {
  const scale = 0.03;
  const wmWidth = WORDMARK.advance * scale;
  const wmX = 64 + 24;
  const width = Math.ceil(wmX + wmWidth);
  // baseline: centro óptico do wordmark (x-height/2 ≈ 512 un.) no centro do símbolo (32)
  const baseline = 32 + 512 * scale;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 64" role="img" aria-label="Comandiva">` +
    symbolMarkup(symbolColor) +
    wordmarkGroup(wordColor, wmX, baseline.toFixed(2), scale) +
    `</svg>\n`
  );
}

/** Empilhado: símbolo centrado sobre o wordmark. */
function stackedLockupSvg({ symbolColor = BRAND.primary, wordColor = BRAND.ink } = {}) {
  const scale = 0.021;
  const wmWidth = WORDMARK.advance * scale;
  const width = Math.ceil(Math.max(64, wmWidth));
  const symbolX = (width - 64) / 2;
  const wmX = (width - wmWidth) / 2;
  const baseline = 64 + 18 + 1490 * scale; // topo do wordmark logo abaixo do símbolo
  const height = Math.ceil(baseline + 40 * scale);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Comandiva">` +
    `<g transform="translate(${symbolX.toFixed(2)} 0)">${symbolMarkup(symbolColor)}</g>` +
    wordmarkGroup(wordColor, wmX.toFixed(2), baseline.toFixed(2), scale) +
    `</svg>\n`
  );
}

/** OG/Twitter: lockup horizontal + tagline, centrados em 1200×630. */
function ogSvg() {
  const lockupUnits = 64 + 24 + WORDMARK.advance * 0.03; // largura do lockup em unidades próprias
  const lockupScale = 736 / lockupUnits; // lockup com ~736 px de largura no canvas de 1200
  const lockupX = (1200 - 736) / 2;
  const lockupY = 176;
  const tagScale = 0.0138;
  const tagWidth = TAGLINE.advance * tagScale;
  const tagX = (1200 - tagWidth) / 2;
  const tagBaseline = 448;
  const lockupInner = horizontalLockupSvg({});
  const inner = lockupInner
    .replace(/<svg[^>]*>/, "")
    .replace("</svg>", "")
    .trim();
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">` +
    `<rect width="1200" height="630" fill="${BRAND.offwhite}"/>` +
    `<g transform="translate(${lockupX.toFixed(1)} ${lockupY}) scale(${lockupScale})">${inner}</g>` +
    `<g transform="translate(${tagX.toFixed(1)} ${tagBaseline}) scale(${tagScale} ${-tagScale})" fill="#4A4248">${outlinedGroup(TAGLINE)}</g>` +
    `</svg>\n`
  );
}

/** Splash/social: lockup horizontal centrado sobre fundo sólido. */
function splashSvg(width, height, background, wordColor) {
  const lockupInner = horizontalLockupSvg({ wordColor })
    .replace(/<svg[^>]*>/, "")
    .replace("</svg>", "")
    .trim();
  const lockupWidth = 64 + 24 + WORDMARK.advance * 0.03;
  const s = (width * 0.62) / lockupWidth;
  const x = (width - lockupWidth * s) / 2;
  const y = (height - 64 * s) / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="${background}"/>` +
    `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})">${lockupInner}</g></svg>\n`
  );
}

/* ------------------------------------------------------------------ */
/* Renderização                                                        */
/* ------------------------------------------------------------------ */

const written = [];

function writeText(file, contents) {
  fs.writeFileSync(file, contents);
  written.push(path.relative(root, file));
}

function viewBoxWidth(svg) {
  const match = svg.match(/viewBox="([^"]+)"/);
  if (!match) return 64;
  const parts = match[1].trim().split(/\s+/).map(Number);
  return parts.length === 4 && parts[2] > 0 ? parts[2] : 64;
}

async function writePng(file, svg, width, height) {
  // Density proporcional ao alvo: SVGs com viewBox enorme (wordmark em
  // unidades de fonte) rasterizam perto do tamanho final, sem estourar
  // o limite de pixels do sharp.
  const vbWidth = viewBoxWidth(svg);
  const targetWidth = width ?? vbWidth;
  const density = Math.min(1152, Math.max(48, Math.ceil((72 * targetWidth) / vbWidth)));
  let pipeline = sharp(Buffer.from(svg), { density });
  if (width && height) pipeline = pipeline.resize(width, height, { fit: "fill" });
  else if (width) pipeline = pipeline.resize(width, null);
  const buffer = await pipeline.png({ compressionLevel: 9 }).toBuffer();
  fs.writeFileSync(file, buffer);
  written.push(path.relative(root, file));
  return buffer;
}

export async function generateBrand() {
  fs.mkdirSync(brandDir, { recursive: true });

  /* 1. SVGs oficiais */
  writeText(path.join(brandDir, "comandiva-symbol.svg"), symbolSvg(BRAND.primary));
  writeText(path.join(brandDir, "comandiva-symbol-black.svg"), symbolSvg(BRAND.ink));
  writeText(path.join(brandDir, "comandiva-symbol-white.svg"), symbolSvg("#FFFFFF"));
  writeText(path.join(brandDir, "comandiva-wordmark.svg"), wordmarkSvg(BRAND.ink));
  writeText(path.join(brandDir, "comandiva-wordmark-white.svg"), wordmarkSvg("#FFFFFF"));
  writeText(path.join(brandDir, "comandiva-logo-horizontal.svg"), horizontalLockupSvg({}));
  writeText(
    path.join(brandDir, "comandiva-logo-horizontal-white.svg"),
    horizontalLockupSvg({ wordColor: "#FFFFFF" }),
  );
  writeText(path.join(brandDir, "comandiva-logo-stacked.svg"), stackedLockupSvg({}));

  /* 2. PNGs de logo (mesmos nomes que o BrandLogo consome) */
  await writePng(path.join(brandDir, "comandiva-symbol.png"), symbolSvg(BRAND.primary), 1024, 1024);
  await writePng(path.join(brandDir, "comandiva-wordmark.png"), wordmarkSvg(BRAND.ink), 2172, null);
  await writePng(path.join(brandDir, "comandiva-logo-horizontal.png"), horizontalLockupSvg({}), 2072, null);
  await writePng(path.join(brandDir, "comandiva-logo-stacked.png"), stackedLockupSvg({}), 1140, null);
  await writePng(path.join(brandDir, "comandiva-app-icon.png"), containerSvg({}), 512, 512);

  /* 3. Ícones de plataforma a partir do container */
  const fullBleed = containerSvg({ radius: 0, inset: 0.16 });
  const faviconBuffers = [];
  for (const size of [16, 32, 48, 64]) {
    const file = path.join(brandDir, `favicon-${size}x${size}.png`);
    const buffer = await writePng(file, containerSvg({ radius: 12, inset: 0.14 }), size, size);
    if (size <= 48) faviconBuffers.push(buffer);
  }
  await writePng(path.join(brandDir, "apple-touch-icon-180x180.png"), fullBleed, 180, 180);
  await writePng(path.join(brandDir, "ios-app-icon-1024x1024.png"), fullBleed, 1024, 1024);
  await writePng(path.join(brandDir, "android-icon-512x512.png"), fullBleed, 512, 512);
  await writePng(path.join(brandDir, "pwa-icon-192x192.png"), containerSvg({}), 192, 192);
  await writePng(path.join(brandDir, "pwa-icon-512x512.png"), containerSvg({}), 512, 512);
  await writePng(
    path.join(brandDir, "pwa-maskable-512x512.png"),
    containerSvg({ radius: 0, inset: 0.26 }),
    512,
    512,
  );
  await writePng(
    path.join(brandDir, "android-adaptive-foreground-432x432.png"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SYMBOL_VIEWBOX}"><g transform="translate(10.24 10.24) scale(0.68)">${symbolMarkup("#FFFFFF")}</g></svg>\n`,
    432,
    432,
  );
  await writePng(
    path.join(brandDir, "android-adaptive-background-432x432.png"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${BRAND.primary}"/></svg>\n`,
    432,
    432,
  );
  await writePng(
    path.join(brandDir, "android-monochrome-432x432.png"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${SYMBOL_VIEWBOX}"><g transform="translate(10.24 10.24) scale(0.68)">${symbolMarkup("#FFFFFF")}</g></svg>\n`,
    432,
    432,
  );

  /* 4. Favicon do site */
  writeText(path.join(publicDir, "favicon.svg"), containerSvg({ radius: 14.5, inset: 0.17 }));
  fs.writeFileSync(path.join(publicDir, "favicon.ico"), await pngToIco(faviconBuffers));
  written.push(path.relative(root, path.join(publicDir, "favicon.ico")));

  /* 5. Social / OG / splash */
  const og = ogSvg();
  await writePng(path.join(brandDir, "og-image-1200x630.png"), og, 1200, 630);
  await writePng(path.join(brandDir, "twitter-card-1200x600.png"), og, 1200, 600);
  await writePng(
    path.join(brandDir, "social-square-1080x1080.png"),
    splashSvg(1080, 1080, BRAND.offwhite, BRAND.ink),
    1080,
    1080,
  );
  await writePng(
    path.join(brandDir, "splash-light-1080x1920.png"),
    splashSvg(1080, 1920, BRAND.offwhite, BRAND.ink),
    1080,
    1920,
  );
  await writePng(
    path.join(brandDir, "splash-dark-1080x1920.png"),
    splashSvg(1080, 1920, BRAND.ink, "#FFFFFF"),
    1080,
    1920,
  );

  console.log(`[brand] ${written.length} ativos da nova identidade gerados.`);
  return written;
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  await generateBrand();
}
