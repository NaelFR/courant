import test from "node:test";
import assert from "node:assert/strict";
import { getHeroPhoto, heroWidths } from "../src/data/hero-photo.ts";

const photo = {
  asset: { _ref: "image-abcdef-2000x1500-jpg" },
  src: "https://cdn.sanity.io/images/demo/production/abcdef-2000x1500.jpg",
  alt: "  Cédric sur un chantier  ",
};

test("missing and unresolved Sanity photos select the local Sable portrait", () => {
  assert.equal(getHeroPhoto(null), null);
  assert.equal(getHeroPhoto({ ...photo, src: null }), null);
  assert.equal(getHeroPhoto({ ...photo, asset: null }), null);
});

test("Sanity renders the hero at 14:13 with the supplied alternative text", () => {
  const result = getHeroPhoto(photo);
  assert.equal(result.alt, "Cédric sur un chantier");
  assert.ok(result.src.startsWith(photo.src + "?"));
  assert.equal(getHeroPhoto({ ...photo, alt: " " }).alt, "Courant, artisan électricien");
  const variants = result.srcset.split(", ");
  assert.equal(variants.length, heroWidths.length);
  for (const [i, variant] of variants.entries()) {
    const [url, descriptor] = variant.split(" ");
    const params = new URL(url).searchParams;
    assert.equal(descriptor, heroWidths[i] + "w");
    assert.equal(Number(params.get("w")), heroWidths[i]);
    assert.equal(Number(params.get("h")), Math.round(heroWidths[i] * 13 / 14));
    assert.equal(params.get("auto"), "format");
  }
});

test("the crop respects the position of the Sanity hotspot and crop bounds", () => {
  const rect = (x) => {
    const result = getHeroPhoto({
      ...photo,
      crop: { left: 0.1, right: 0.1, top: 0.1, bottom: 0.1 },
      hotspot: { x, y: 0.5, width: 0.1, height: 0.1 },
    });
    return new URL(result.src).searchParams.get("rect").split(",").map(Number);
  };
  const left = rect(0.2);
  const right = rect(0.8);
  assert.ok(left[0] < right[0]);
  assert.ok(left[0] >= 200 && right[0] + right[2] <= 1800);
  assert.equal(right[1], 150);
});
