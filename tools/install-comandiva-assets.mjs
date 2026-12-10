/**
 * Instala os ativos de marca da Comandiva em public/brand.
 *
 * Desde o rebrand (Lote K), os ativos nascem da geometria em
 * tools/generate-comandiva-brand.mjs — o ZIP histórico
 * (comandiva-main-ready.zip) não é mais a fonte dos logos; ele segue no
 * repo apenas porque tools/install-storefront-theme-assets.mjs extrai
 * dele os temas visuais das lojas.
 */
import { generateBrand } from "./generate-comandiva-brand.mjs";

await generateBrand();
