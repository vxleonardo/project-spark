/**
 * Instala os assets visuais dos temas da vitrine em public/.
 *
 * F1: a fonte deixou de ser os ZIPs versionados na raiz do repo (removidos).
 * Os assets extraidos vivem como arquivos normais em
 * tools/storefront-theme-assets/ e este instalador apenas os copia:
 *   wizard/mobile/  -> public/storefront/wizard/mobile/
 *   wizard/desktop/ -> public/storefront/wizard/desktop/
 *   logos/          -> public/brand/themes/
 *   banners/        -> public/storefront/banners/
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceRoot = path.join(root, "tools", "storefront-theme-assets");

const copies = [
  ["wizard/mobile", "public/storefront/wizard/mobile"],
  ["wizard/desktop", "public/storefront/wizard/desktop"],
  ["logos", "public/brand/themes"],
  ["banners", "public/storefront/banners"],
];

let installed = 0;
for (const [sourceDir, targetDir] of copies) {
  const source = path.join(sourceRoot, sourceDir);
  if (!fs.existsSync(source)) {
    console.log(`[storefront-theme] ${sourceDir} not found; keeping existing assets.`);
    continue;
  }
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const target = path.join(root, targetDir, entry.name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(source, entry.name), target);
    installed += 1;
  }
}

console.log(`[storefront-theme] Installed ${installed} storefront theme assets.`);
