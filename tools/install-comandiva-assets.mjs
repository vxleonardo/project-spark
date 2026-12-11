/**
 * Instala os ativos de marca da Comandiva em public/brand.
 *
 * Desde o rebrand (Lote K), os ativos nascem da geometria em
 * tools/generate-comandiva-brand.mjs. Os ZIPs históricos da raiz foram
 * removidos no F1; os temas visuais das lojas vivem versionados como
 * arquivos normais em tools/storefront-theme-assets/.
 */
import { generateBrand } from "./generate-comandiva-brand.mjs";

await generateBrand();
