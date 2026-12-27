import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { connect } from "../scripts/connect-sanity.mjs";

function fixture() {
  const hooks = [];
  const deploys = [];
  return {
    hooks,
    deploys,
    readSanity: () => hooks,
    readCloudflare: () => deploys,
    createHook(branch, deploy_hook_name) {
      const item = { branch, deploy_hook_name, deploy_hook_uuid: randomUUID() };
      deploys.push(item);
      return item;
    },
    save(body, id) {
      if (id)
        Object.assign(
          hooks.find((h) => h.id === id),
          body,
        );
      else hooks.push({ ...body, id: randomUUID() });
    },
  };
}

test("only explicit targets, preview does not touch main, retries are idempotent", () => {
  const api = fixture();
  assert.throws(() => connect(undefined, api));
  assert.throws(() => connect("main", api));
  connect("preview", api);
  connect("preview", api);
  assert.equal(api.deploys.length, 1);
  assert.equal(api.deploys[0].branch, "seo/domaine-canonique-et-services");
  assert.equal(api.hooks.length, 1);
  const [hook] = api.hooks;
  assert.equal(
    hook.url,
    "https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/" +
      api.deploys[0].deploy_hook_uuid,
  );
  assert.equal(hook.includeDrafts, false);
  assert.equal(hook.includeAllVersions, false);
  assert.equal(hook.dataset, "production");
  assert.deepEqual(hook.rule.on, ["create", "update", "delete"]);
  assert.deepEqual(JSON.parse(hook.rule.projection), { source: "courant" });
});

test("production switches just the URL and refuses to switch back silently", () => {
  const api = fixture();
  connect("preview", api);
  const initial = { ...api.hooks[0] };
  connect("production", api);
  connect("production", api);
  assert.equal(api.hooks.length, 1);
  assert.equal(api.deploys[1].branch, "main");
  assert.ok(api.hooks[0].url.endsWith(api.deploys[1].deploy_hook_uuid));
  assert.deepEqual({ ...api.hooks[0], url: initial.url }, initial);
  assert.throws(() => connect("preview", api));
});

test("failed Sanity write is detected, next run reuses the Cloudflare hook", () => {
  const api = fixture();
  assert.throws(
    () => connect("preview", { ...api, save() {} }),
    /non confirmé/,
  );
  connect("preview", api);
  assert.equal(api.deploys.length, 1);
  assert.equal(api.hooks.length, 1);
});

test("conflicting branch, disabled webhook or another integration stops the setup", () => {
  const api = fixture();
  api.createHook("main", "courant-sanity-preview");
  assert.throws(() => connect("preview", api));
  assert.equal(api.hooks.length, 0);
  api.deploys.length = 0;
  connect("preview", api);
  api.hooks[0].isDisabledByUser = true;
  assert.throws(() => connect("preview", api));
  api.hooks[0].name = "Another integration";
  assert.throws(() => connect("production", api));
  assert.equal(api.deploys.length, 1);
});
