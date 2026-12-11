/**
 * Gera as variantes WebP responsivas dos ativos padrao da vitrine.
 *
 * Uso: node tools/generate-storefront-webp.mjs
 *
 * Os PNGs em tools/storefront-theme-assets/ sao a fonte (o instalador
 * tools/install-storefront-theme-assets.mjs copia tudo para public/).
 * Este script le os PNGs da fonte e escreve as variantes WebP na fonte
 * E em public/, para que `npm run build` (brand:install) as preserve.
 *
 * Larguras:
 * - banners da vitrine: 480 / 768 / 1200 (srcSet responsivo no <img> da capa)
 * - fundos do wizard mobile: 480 / 768 (getter usa 768)
 * - fundos do wizard desktop: 768 / 1200 (getter usa 1200)
 * - logos de tema: 480 (exibidos a no maximo 112px no wizard)
 *
 * Os PNGs originais NAO sao removidos: o banner PNG continua sendo o
 * og:image padrao e a fonte de verdade dos ativos.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.join(root, "tools", "storefront-theme-assets");

const QUALITY = 80;

const jobs = [
  { from: "banners", to: "public/storefront/banners", widths: [480, 768, 1200] },
  { from: "wizard/mobile", to: "public/storefront/wizard/mobile", widths: [480, 768] },
  { from: "wizard/desktop", to: "public/storefront/wizard/desktop", widths: [768, 1200] },
  { from: "logos", to: "public/brand/themes", widths: [480] },
];

let generated = 0;
let totalBytes = 0;

for (const job of jobs) {
  const sourceDir = path.join(sourceRoot, job.from);
  const publicDir = path.join(root, job.to);
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".png")) continue;
    const base = entry.name.slice(0, -".png".length);
    const input = path.join(sourceDir, entry.name);
    for (const width of job.widths) {
      const outName = `${base}-${width}.webp`;
      const buffer = await sharp(input)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: QUALITY })
        .toBuffer();
      for (const dir of [sourceDir, publicDir]) {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, outName), buffer);
      }
      generated += 1;
      totalBytes += buffer.length;
      console.log(`${job.from}/${outName} ${buffer.length} bytes`);
    }
  }
}

console.log(`[storefront-webp] Generated ${generated} variants, ${totalBytes} bytes total (per location).`);
