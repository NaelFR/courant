import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@sanity/client";
import { originalCards, serviceImport } from "../sanity/import-services.ts";
import { serviceIcons } from "../src/data/site-types.ts";

// Build and inspect the real client transaction without sending it.
const client = createClient({
  projectId: "test",
  dataset: "test",
  apiVersion: "2026-03-01",
  useCdn: false,
});
const initial = originalCards.map(([name, _rev], i) => ({
  name,
  _rev,
  _id: "old-" + i,
}));

test("preserves six IDs with revision checks and adds seven ordered services", () => {
  const ops = serviceImport(client, [...initial].reverse()).serialize();
  assert.equal(ops.length, 13);
  const items = ops.map(({ patch, create }, i) => {
    if (i < 6) {
      assert.equal(patch.id, initial[i]._id);
      assert.equal(patch.ifRevisionID, initial[i]._rev);
      return patch.set;
    }
    assert.equal(create._type, "service");
    return create;
  });
  assert.equal(new Set(items.slice(6).map((item) => item._id)).size, 7);
  assert.equal(new Set(items.map((item) => item.name)).size, 13);
  assert.equal(items.flatMap((item) => item.exemples).length, 94);
  items.forEach((item, i) => {
    assert.equal(item.order, 10 * (i + 1));
    assert.ok(serviceIcons.some((icon) => icon.value === item.icon));
    assert.ok(item.name && item.description && item.exemples.length);
  });
  assert.deepEqual(
    items.slice(0, 6).map((item) => item.name),
    [
      "Installation électrique",
      "Rénovation électrique",
      "Dépannage électrique",
      "Tableau électrique",
      "Éclairage intérieur et extérieur",
      "Électricité pour les professionnels",
    ],
  );
});

test("refuses a second import, missing or edited cards and pending changes", () => {
  for (const documents of [
    [...initial, { _id: "service-courant-70" }],
    initial.slice(1),
    [{ ...initial[0], _rev: "new" }, ...initial.slice(1)],
    [...initial, { _id: "drafts.old-0" }],
    [...initial, { _id: "versions.release.old-1" }],
  ])
    assert.throws(
      () => serviceImport(client, documents),
      /catalogue|brouillon/,
    );
});
