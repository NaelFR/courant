import { getGlobalCliClient } from "@sanity/cli-core";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  connect,
  sanityHooks,
  cloudflareHooks,
} from "../scripts/connect-sanity.mjs";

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

test("only explicit targets, preview does not touch main, retries are idempotent", async () => {
  const api = fixture();
  await assert.rejects(() => connect(undefined, api));
  await assert.rejects(() => connect("main", api));
  await connect("preview", api);
  await connect("preview", api);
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

test("production switches just the URL and refuses to switch back silently", async () => {
  const api = fixture();
  await connect("preview", api);
  const initial = { ...api.hooks[0] };
  await connect("production", api);
  await connect("production", api);
  assert.equal(api.hooks.length, 1);
  assert.equal(api.deploys[1].branch, "main");
  assert.ok(api.hooks[0].url.endsWith(api.deploys[1].deploy_hook_uuid));
  assert.deepEqual({ ...api.hooks[0], url: initial.url }, initial);
  await assert.rejects(() => connect("preview", api));
});

test("failed Sanity write is detected, next run reuses the Cloudflare hook", async () => {
  const api = fixture();
  await assert.rejects(
    () => connect("preview", { ...api, save() {} }),
    /non confirmé/,
  );
  await connect("preview", api);
  assert.equal(api.deploys.length, 1);
  assert.equal(api.hooks.length, 1);
});

test("conflicting branch, disabled webhook or another integration stops the setup", async () => {
  const api = fixture();
  api.createHook("main", "courant-sanity-preview");
  await assert.rejects(() => connect("preview", api));
  assert.equal(api.hooks.length, 0);
  api.deploys.length = 0;
  await connect("preview", api);
  api.hooks[0].isDisabledByUser = true;
  await assert.rejects(() => connect("preview", api));
  api.hooks[0].name = "Another integration";
  await assert.rejects(() => connect("production", api));
  assert.equal(api.deploys.length, 1);
});

// Exercise the Sanity CLI client's HTTP transport without using a real account.
function localSanity(handler) {
  return sanityHooks(() =>
    getGlobalCliClient({
      apiVersion: "v2025-08-04",
      requireUser: true,
      token: "offline-test",
      resolveFetch: () => handler,
    }),
  );
}

test("Sanity client sends authenticated GET, POST and PATCH to the CLI hooks endpoint", async () => {
  const calls = [];
  const hooks = [];
  const api = fixture();
  const client = localSanity(async (url, init) => {
    const req = new Request(url, init);
    const path = new URL(url);
    calls.push([
      req.method,
      path.origin + path.pathname,
      req.headers.get("authorization"),
    ]);
    if (req.method === "GET") return Response.json(hooks);
    const data = await req.json();
    if (req.method === "POST") hooks.push({ ...data, id: "hook-id" });
    if (req.method === "PATCH") Object.assign(hooks[0], data);
    return Response.json(hooks[0]);
  });
  const commands = { ...api, ...client };
  await connect("preview", commands);
  await connect("production", commands);
  const base = "https://api.sanity.io/v2025-08-04/hooks/projects/aly50hmg";
  assert.deepEqual(
    calls,
    ["GET", "POST", "GET", "GET", "PATCH", "GET"].map((method) => [
      method,
      method === "PATCH" ? base + "/hook-id" : base,
      "Bearer offline-test",
    ]),
  );
});

test("Sanity rejects session or access before Cloudflare, without disclosing response details", async () => {
  for (const status of [401, 403, 404]) {
    const api = localSanity(async () =>
      Response.json(
        {
          error: "Access denied",
          message: "private-url-here",
          statusCode: status,
        },
        { status },
      ),
    );
    await assert.rejects(
      () => connect("preview", api),
      (error) => {
        assert.match(error.message, new RegExp("lecture.*HTTP " + status));
        assert.doesNotMatch(error.message, /private-url-here/);
        return true;
      },
    );
  }
});

test("writing a webhook reports its own failure, distinct from listing", async () => {
  const api = localSanity(async () =>
    Response.json(
      { statusCode: 403, error: "Forbidden", message: "test" },
      { status: 403 },
    ),
  );
  await assert.rejects(() => api.save({}), /création.*HTTP 403/);
  await assert.rejects(() => api.save({}, "hook-id"), /mise à jour.*HTTP 403/);
});

test("an authenticated account can get a 401 for a missing project or grant", async () => {
  for (const [projects, message] of [
    [{ unrelated: {} }, /projet absent/],
    [{ aly50hmg: {} }, /droit read .*manque/],
    [
      {
        aly50hmg: {
          "sanity.project.webhooks": [{ grants: [{ name: "read" }] }],
        },
      },
      /droit read confirmés/,
    ],
  ]) {
    const client = localSanity(async (url) =>
      new URL(url).pathname.endsWith("/users/me/grants")
        ? Response.json({ projects })
        : Response.json(
            { statusCode: 401, error: "Unauthorized" },
            { status: 401 },
          ),
    );
    await assert.rejects(() => client.readSanity(), message);
  }
});

test("npm cache rename failure retries the read with an isolated cache for the entire setup", () => {
  const calls = [];
  const original = process.env.npm_config_cache;
  const cf = cloudflareHooks((bin, args, options) => {
    calls.push({ args, cache: options.env.npm_config_cache });
    if (calls.length === 1)
      return {
        status: 1,
        stderr:
          "npm error code EEXIST\nnpm error EACCES: rename /user/.npm/_cacache/tmp/file",
      };
    if (calls.length === 2)
      return {
        status: 1,
        stderr: '{"error":{"message":"No authentication token found"}}',
      };
    if (args.includes("login")) return { status: 0 };
    return { status: 0, stdout: args.includes("list") ? "[]" : "{}" };
  }, true);
  assert.deepEqual(cf.readCloudflare(), []);
  cf.createHook("preview", "test");
  assert.equal(calls.length, 5);
  assert.ok(calls[2].args.includes("login"));
  assert.match(calls[1].cache, /courant-npm$/);
  for (const call of calls.slice(1)) assert.equal(call.cache, calls[1].cache);
  assert.equal(process.env.npm_config_cache, original);
});

test("permissions, account selection and npm errors have distinct safe diagnostics", () => {
  for (const [stderr, expected] of [
    [
      '{"error":{"status":403,"message":"private-url"}}',
      /HTTP 403.*Workers CI Write/,
    ],
    ["More than one account available: private-url", /CLOUDFLARE_ACCOUNT_ID/],
    ["npm error code ENETUNREACH private-url", /npm .*ENETUNREACH/],
    [
      "npm error code EACCES /user/.npm/_cacache/private-url",
      /cache utilisateur/,
    ],
  ]) {
    let calls = 0;
    const cf = cloudflareHooks(() => {
      calls++;
      return { status: 1, stderr };
    }, false);
    assert.throws(
      () => cf.createHook("preview", "test"),
      (error) => {
        assert.match(error.message, expected);
        assert.doesNotMatch(error.message, /private-url/);
        return true;
      },
    );
    assert.equal(calls, 1);
  }
});
