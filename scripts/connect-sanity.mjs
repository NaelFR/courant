import { getGlobalCliClient } from "@sanity/cli-core";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const branches = {
  preview: "seo/domaine-canonique-et-services",
  production: "main",
};
const name = "Courant - Sanity vers Cloudflare";
const projectId = "aly50hmg";
const endpoint = "/hooks/projects/" + projectId;
const prefix =
  "https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/";
const rule = {
  on: ["create", "update", "delete"],
  filter:
    'coalesce(after()._type, before()._type) in ["siteSettings", "service", "testimony", "realisation", "legalPage"]',
  projection: '{"source": "courant"}',
};

// Use the same authenticated client and endpoint as Sanity's "hooks list".
// Never print raw API errors: they can include the private Deploy Hook URL.
async function openSanity() {
  const options = { apiVersion: "v2025-08-04", requireUser: true };
  try {
    return await getGlobalCliClient(options);
  } catch (error) {
    if (!/must login first/i.test(error.message) || !process.stdin.isTTY)
      throw new Error(
        "Session Sanity indisponible. Exécutez npx sanity login.",
      );
    console.log("Connexion à Sanity…");
    if (spawnSync("sanity", ["login"], { stdio: "inherit" }).status !== 0)
      throw new Error("Connexion à Sanity interrompue.");
    return getGlobalCliClient(options).catch(() => {
      throw new Error(
        "Session Sanity introuvable après connexion. Vérifiez la configuration locale.",
      );
    });
  }
}

// A 401 can also indicate a valid login without access to this project.
// Only check grants on denial, never log account details or other projects.
async function accessHint(session, method) {
  let grants;
  try {
    grants = await session.request({
      url: "/users/me/grants",
      timeout: 8000,
      maxRetries: 0,
    });
  } catch (error) {
    if (error.statusCode === 401)
      return process.env.SANITY_AUTH_TOKEN
        ? "Session refusée. Vérifiez SANITY_AUTH_TOKEN, prioritaire sur la connexion locale."
        : "Session également refusée par Sanity pour le compte. Vérifiez la connexion avec npx sanity projects list.";
    return "Droits non vérifiés. Consultez le projet dans Sanity Manage.";
  }
  if (!grants?.projects)
    return "Droits non vérifiés. Consultez le projet dans Sanity Manage.";
  const project = grants.projects[projectId];
  if (!project)
    return "Session valide, projet absent des droits du compte. Utilisez le même compte et le même mode de connexion que dans le Studio.";
  const permission = method === "GET" ? "read" : "create";
  const allowed = project["sanity.project.webhooks"]?.some((resource) =>
    resource.grants?.some((grant) => grant.name === permission),
  );
  if (!allowed)
    return (
      "Session valide. Le droit " +
      permission +
      " sur les webhooks du projet manque. Vérifiez le rôle dans Sanity Manage."
    );
  return (
    "Session et droit " +
    permission +
    " confirmés. Vérifiez le webhook dans Sanity Manage → API → Webhooks."
  );
}

export function sanityHooks(open = openSanity) {
  let session;
  async function request(method, body, id) {
    session ??= await open();
    const url = id ? endpoint + "/" + encodeURIComponent(id) : endpoint;
    try {
      return await session.request({ method, url, body });
    } catch (error) {
      const status = error.statusCode ?? error.response?.statusCode;
      const operation = {
        GET: "lecture",
        POST: "création",
        PATCH: "mise à jour",
      }[method];
      const step = "Sanity " + projectId + " — " + operation + " des webhooks";
      if (
        status === 401 ||
        status === 403 ||
        (status === 400 && /valid session/i.test(error.message))
      ) {
        const advice = await accessHint(session, method);
        throw new Error(step + " (HTTP " + status + "). " + advice);
      }
      if (status === 404)
        throw new Error(
          step + " (HTTP 404). Projet ou webhook introuvable pour ce compte.",
        );
      if (Number.isInteger(status))
        throw new Error(
          step +
            " (HTTP " +
            status +
            "). Vérifiez le projet dans Sanity Manage → API → Webhooks.",
        );
      throw new Error(
        step + ". Requête sans réponse HTTP. Vérifiez la connexion réseau.",
      );
    }
  }
  return {
    readSanity: () => request("GET"),
    save: (body, id) => request(id ? "PATCH" : "POST", body, id),
  };
}

// Keep npx errors separate from Cloudflare API errors. Never print raw CLI
// output: even an error can contain account details or a deploy hook URL.
export function cloudflareHooks(
  run = spawnSync,
  interactive = process.stdin.isTTY,
) {
  const cf = ["--yes", "cf@1.4.0"];
  let env = process.env;
  const cache = join(
    homedir(),
    process.platform === "darwin" ? "Library/Caches" : ".cache",
    "courant-npm",
  );

  function execute(args, loginAllowed = false) {
    const result = run("npx", [...cf, "builds", "deploy-hooks", ...args], {
      encoding: "utf8",
      env,
    });
    if (result.status === 0) {
      try {
        return JSON.parse(result.stdout);
      } catch {
        throw new Error(
          "Cloudflare — réponse JSON illisible pour deploy-hooks " +
            args[0] +
            ".",
        );
      }
    }

    const output = [result.stderr, result.stdout].join("\n");
    if (result.error?.code === "ENOENT")
      throw new Error("npx introuvable. Vérifiez l’installation de npm.");
    if (
      /npm (?:error|ERR!)/i.test(output) &&
      /EACCES|EEXIST|EPERM/.test(output) &&
      /_cacache|_npx/.test(output)
    ) {
      // Retry only the initial read. Reuse this cache for login and creation.
      if (args[0] === "list" && env.npm_config_cache !== cache) {
        console.log(
          "Cache npm inaccessible. Nouvelle tentative avec un cache séparé pour Courant…",
        );
        env = { ...process.env, npm_config_cache: cache };
        return execute(args, loginAllowed);
      }
      throw new Error(
        "npm ne peut pas écrire dans son cache. Vérifiez les permissions du cache utilisateur.",
      );
    }
    const npmCode = output.match(/npm (?:error|ERR!) code ([A-Z0-9_]+)/i)?.[1];
    if (npmCode)
      throw new Error("Échec du lancement de cf par npm (" + npmCode + ").");
    if (/No authentication token|cf auth login/i.test(output)) {
      if (!loginAllowed || !interactive)
        throw new Error(
          "Connexion Cloudflare requise. Exécutez npx --yes cf@1.4.0 auth login.",
        );
      console.log("Connexion à Cloudflare…");
      const login = run(
        "npx",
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
        { stdio: "inherit", env },
      );
      if (login.status !== 0)
        throw new Error("Connexion à Cloudflare interrompue.");
      return execute(args);
    }
    if (/CLOUDFLARE_ACCOUNT_ID|More than one account/i.test(output))
      throw new Error(
        "Sélectionnez le compte Cloudflare du Worker courant avec CLOUDFLARE_ACCOUNT_ID.",
      );
    const status = output.match(/"status"\s*:\s*([45]\d\d)\b/)?.[1];
    const hint =
      status === "403"
        ? " Vérifiez le compte et la permission Workers CI Write."
        : "";
    throw new Error(
      "Cloudflare — deploy-hooks " +
        args[0] +
        " en échec" +
        (status ? " (HTTP " + status + ")" : "") +
        "." +
        hint,
    );
  }

  return {
    readCloudflare: () => execute(["list", "--worker", "courant"], true),
    createHook: (branch, label) =>
      execute([
        "create",
        "courant",
        "--branch",
        branch,
        "--deploy-hook-name",
        label,
      ]),
  };
}

const api = { ...sanityHooks(), ...cloudflareHooks() };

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

export async function connect(target, client = api) {
  if (!Object.hasOwn(branches, target))
    throw new Error("Indiquez preview ou production.");
  const branch = branches[target];
  const hooks = await client.readSanity();
  if (!Array.isArray(hooks))
    throw new Error(
      "Sanity — réponse inattendue pendant la lecture des webhooks.",
    );
  const response = client.readCloudflare();
  const deploys = response?.result ?? response;
  if (!Array.isArray(deploys))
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
  await client.save(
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
  if (
    !(await client.readSanity()).some((h) => h.name === name && matches(h, url))
  )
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
      `${await connect(target)} pour courant sur ${branches[target]}. Vérifiez la prochaine publication dans Cloudflare.`,
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
