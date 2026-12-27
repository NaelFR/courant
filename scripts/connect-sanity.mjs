import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const branches = {
  preview: "seo/domaine-canonique-et-services",
  production: "main",
};
const name = "Courant - Sanity vers Cloudflare";
const endpoint =
  "https://aly50hmg.api.sanity.io/v2025-08-04/hooks/projects/aly50hmg";
const prefix =
  "https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/";
const rule = {
  on: ["create", "update", "delete"],
  filter:
    'coalesce(after()._type, before()._type) in ["siteSettings", "service", "testimony", "realisation", "legalPage"]',
  projection: '{"source": "courant"}',
};

// Keep the deploy hook URL out of command arguments, error output and files.
function cli(program, args, input) {
  const result = spawnSync(program, args, { input, encoding: "utf8" });
  if (result.status !== 0) return null;
  try {
    return JSON.parse(result.stdout);
  } catch {
    return null;
  }
}

function authenticatedRead(command, args, login, label) {
  let data = cli(command, args);
  if (!data && process.stdin.isTTY) {
    console.log(`Connexion à ${label}…`);
    if (spawnSync(command, login, { stdio: "inherit" }).status === 0)
      data = cli(command, args);
  }
  if (!data)
    throw new Error(
      `Accès à ${label} impossible. Vérifiez le compte et ses droits.`,
    );
  return data;
}

const cf = ["--yes", "cf@1.4.0"];
const api = {
  readSanity: () =>
    authenticatedRead("sanity", ["api", endpoint], ["login"], "Sanity"),
  readCloudflare: () =>
    authenticatedRead(
      "npx",
      [...cf, "builds", "deploy-hooks", "list", "--worker", "courant"],
      [
        ...cf,
        "auth",
        "login",
        "--scopes",
        "account:read",
        "user:read",
        "workers_builds:read",
        "workers_builds:write",
      ],
      "Cloudflare",
    ),
  createHook: (branch, label) =>
    cli("npx", [
      ...cf,
      "builds",
      "deploy-hooks",
      "create",
      "courant",
      "--branch",
      branch,
      "--deploy-hook-name",
      label,
    ]),
  save: (body, id) =>
    cli(
      "sanity",
      [
        "api",
        id ? endpoint + "/" + encodeURIComponent(id) : endpoint,
        "-X",
        id ? "PATCH" : "POST",
        "-H",
        "Content-Type:application/json",
        "--input",
        "-",
      ],
      JSON.stringify(body),
    ),
};

function hookUrl(hook, branch) {
  if (
    hook?.branch !== branch ||
    !/^[a-f0-9-]{36}$/i.test(hook?.deploy_hook_uuid)
  )
    throw new Error(
      "Branche ou identifiant Cloudflare inattendu. Vérifiez les Deploy Hooks de courant.",
    );
  return prefix + hook.deploy_hook_uuid;
}

function matches(hook, url) {
  return (
    hook?.url === url &&
    hook.type === "document" &&
    hook.dataset === "production" &&
    hook.httpMethod === "POST" &&
    !hook.includeDrafts &&
    !hook.includeAllVersions &&
    !hook.isDisabledByUser &&
    hook.rule?.filter === rule.filter &&
    hook.rule.projection === rule.projection &&
    rule.on.every((op) => hook.rule.on?.includes(op))
  );
}

export function connect(target, client = api) {
  if (!Object.hasOwn(branches, target))
    throw new Error("Indiquez preview ou production.");
  const branch = branches[target];
  const hooks = client.readSanity();
  const response = client.readCloudflare();
  const deploys = response?.result ?? response;
  if (!Array.isArray(hooks) || !Array.isArray(deploys))
    throw new Error("Liste des webhooks indisponible.");

  const label = "courant-sanity-" + target;
  const candidates = deploys.filter((h) => h.deploy_hook_name === label);
  const related = hooks.filter(
    (h) =>
      h.name === name ||
      deploys.some(
        (d) =>
          h.url === prefix + d.deploy_hook_uuid &&
          [branch, branches.preview].includes(d.branch),
      ),
  );
  const existing = related[0];
  const conflict = new Error(
    "Configuration existante différente. Vérifiez les webhooks avant de continuer.",
  );
  if (
    candidates.length > 1 ||
    related.length > 1 ||
    (existing && existing.name !== name)
  )
    throw conflict;
  if (existing) {
    if (candidates.length && matches(existing, hookUrl(candidates[0], branch)))
      return "Déjà configuré";
    // Only allow the explicit transition from our preview to main.
    const preview = deploys.find(
      (d) => d.deploy_hook_name === "courant-sanity-preview",
    );
    if (
      target !== "production" ||
      !existing.id ||
      !preview ||
      !matches(existing, hookUrl(preview, branches.preview))
    )
      throw conflict;
  }
  const created = candidates[0] ?? client.createHook(branch, label);
  const url = hookUrl(created?.result ?? created, branch);
  client.save(
    existing
      ? { url }
      : {
          type: "document",
          name,
          url,
          dataset: "production",
          apiVersion: "v2025-08-04",
          httpMethod: "POST",
          includeDrafts: false,
          includeAllVersions: false,
          rule,
        },
    existing?.id,
  );
  if (!client.readSanity().some((h) => h.name === name && matches(h, url)))
    throw new Error(
      "Webhook Sanity non confirmé. Vérifiez les droits du projet et relancez la commande.",
    );
  return "Connexion enregistrée";
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const target = process.argv[2];
  try {
    console.log(
      `${connect(target)} pour courant sur ${branches[target]}. Vérifiez la prochaine publication dans Cloudflare.`,
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
