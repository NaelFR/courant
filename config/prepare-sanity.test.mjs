import { test } from "node:test";
import assert from "node:assert/strict";
import { prepare, prepareDrafts } from "../scripts/prepare-sanity.mjs";

const settings = { _id: "siteSettings", phone: "06 14 81 27 13" };
const legal = {
  _id: "mentions", _type: "legalPage", _rev: "cATlFJnNRJCcLgaPw8ygUM",
  slug: "mentions-legales",
  content: "courantabc.fr 06 14 81 27 19\nLe site est hébergé par :\nOVH SAS\nhttps://www.ovhcloud.com/\nTout litige relève de la compétence exclusive des tribunaux du ressort du siège social du Prestataire.",
};
const work = {
  _id: "photo", _type: "realisation", _rev: "U6AwZWUkiXmCettCSC24u9",
  titre: "Cuisine", photo: { asset: { _ref: "original" } },
};

test("only reviewed revisions can become drafts, preserving photos and published text", () => {
  const [page, image] = prepareDrafts([settings, legal, work], "2026-12-27");
  assert.equal(page._id, "drafts.mentions");
  assert.equal(page._rev, undefined);
  assert.match(page.content, /courant-elec.fr 06 14 81 27 13/);
  assert.match(page.content, /Cloudflare/);
  assert.match(page.content, /À COMPLÉTER/);
  assert.doesNotMatch(page.content, /OVH|compétence exclusive/);
  assert.equal(page.lastUpdated, "2026-12-27");
  assert.match(legal.content, /OVH/);
  assert.equal(image._id, "drafts.photo");
  assert.deepEqual(image.photo, work.photo);
});

test("existing drafts, subsequent edits and changed contact details are protected", () => {
  const edited = { ...legal, _rev: "new" };
  assert.deepEqual(prepareDrafts([settings, edited, work, { _id: "drafts.photo" }]), []);
  assert.throws(() => prepareDrafts([legal]), /téléphone/);
});

test("dry run performs no mutations, writes only use create on draft IDs", async () => {
  const writes = [];
  const client = {
    async fetch(query, params, options) {
      assert.equal(options.perspective, "raw");
      return [settings, legal, work];
    },
    transaction: () => ({
      create(doc) { writes.push(doc._id); },
      async commit() { writes.push("commit"); },
    }),
  };
  await prepare(client, false);
  assert.deepEqual(writes, []);
  await prepare(client, true);
  assert.deepEqual(writes, ["drafts.mentions", "drafts.photo", "commit"]);
});
