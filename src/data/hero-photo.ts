import { createImageUrlBuilder } from "@sanity/image-url";
import type { HeroPhoto } from "./site-types";

export const heroWidths = [360, 600, 840, 1200, 1400];

export function getHeroPhoto(photo: HeroPhoto | null) {
  // A deleted or unpublished asset has no URL. Render the local portrait instead.
  if (!photo?.src || !photo.asset) return null;

  const [, , projectId, dataset] = new URL(photo.src).pathname.split("/");
  const image = createImageUrlBuilder({ projectId, dataset })
    .image(photo)
    .fit("crop")
    .auto("format");
  const url = (width: number) =>
    image.width(width).height(Math.round((width * 13) / 14)).url();

  return {
    src: url(600),
    srcset: heroWidths.map((width) => `${url(width)} ${width}w`).join(", "),
    alt: photo.alt?.trim() || "Courant, artisan électricien",
  };
}
