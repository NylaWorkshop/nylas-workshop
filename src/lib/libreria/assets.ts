import { hashString } from "./rng";

export type ShopImages = {
  bg: HTMLImageElement;
  nyla: HTMLImageElement;
  elowen: HTMLImageElement;
  tsuki: HTMLImageElement;
  cat: HTMLImageElement;
  visitors: HTMLImageElement[];
};

export type ShopAssetUrls = {
  bg: string;
  nyla: string;
  elowen: string;
  tsuki: string;
  cat: string;
  visitors: string[];
  layout: string;
};

export async function loadShopImages(urls: ShopAssetUrls): Promise<ShopImages> {
  const [bg, nyla, elowen, tsuki, cat, ...visitors] = await Promise.all([
    loadImage(urls.bg),
    loadImage(urls.nyla),
    loadImage(urls.elowen),
    loadImage(urls.tsuki),
    loadImage(urls.cat),
    ...urls.visitors.map((url) => loadImage(url)),
  ]);
  return { bg, nyla, elowen, tsuki, cat, visitors };
}

export function visitorSpriteIndex(id: string, username: string): number {
  return hashString(`${id}:${username.toLowerCase()}`) % 6;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    image.src = src;
  });
}
