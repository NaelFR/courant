import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { readSeoConfig, seoAssets, sitemapXml } from "./seo.mjs";

test("a fresh build without any public environment settings stays noindex", async (t) => {
  const cwd = process.cwd();
  const previous = process.env;
  const folder = await mkdtemp(join(tmpdir(), "courant-no-env-"));
  t.after(async () => {
    process.env = previous;
    process.chdir(cwd);
    await rm(folder, { recursive: true, force: true });
  });
  // Isolate both Vite env files and the shell environment.
  process.chdir(folder);
  process.env = {};
  assert.deepEqual(readSeoConfig(), { site: "https://courant-elec.fr", noindex: true });
});

test("Workers URL never replaces the canonical origin, even when indexing is enabled", (t) => {
  const previous = process.env;
  t.after(() => { process.env = previous; });
  process.env = { ...previous, PUBLIC_SITE_URL: "https://courant.example.workers.dev" };
  delete process.env.WORKERS_CI_BRANCH;
  delete process.env.VERCEL_ENV;
  delete process.env.CONTEXT;
  for (const value of ["true", "", "invalid", "false"]) {
    process.env.PUBLIC_NOINDEX = value;
    assert.deepEqual(readSeoConfig(), {
      site: "https://courant-elec.fr",
      noindex: value !== "false",
    });
  }
  const xml = sitemapXml(readSeoConfig().site, [{ pathname: "/mentions-legales/" }]);
  assert.ok(xml.includes("<loc>https://courant-elec.fr/mentions-legales/</loc>"));
  process.env.WORKERS_CI_BRANCH = "fix/preview";
  assert.equal(readSeoConfig().noindex, true);
  process.env.WORKERS_CI_BRANCH = "main";
  assert.equal(readSeoConfig().noindex, false);
  process.env.VERCEL_ENV = "preview";
  assert.equal(readSeoConfig().noindex, true);
});

test("sitemap includes actual public pages, excludes Studio and 404, deduplicates", () => {
  const xml = sitemapXml("https://example.com", [
    { pathname: "" }, { pathname: "/" }, { pathname: "mentions-legales/" },
    { pathname: "admin/" }, { pathname: "admin/structure/" }, { pathname: "404" }, { pathname: "404.html" },
  ]);
  assert.equal((xml.match(/<url>/g) || []).length, 2);
  assert.ok(xml.includes("https://example.com/mentions-legales/"));
  assert.ok(!xml.includes("admin"));
  assert.ok(!xml.includes("404"));
  assert.ok(!xml.includes("lastmod"));
});

for (const noindex of [false, true]) {
  test(`build output applies correct indexing policy (preview=${noindex})`, async () => {
    const folder = await mkdtemp(join(tmpdir(), "courant-seo-"));
    const dir = pathToFileURL(folder + "/");
    try {
      await mkdir(new URL("admin/", dir));
      await writeFile(new URL("404.html", dir), "<html><head></head><body>404</body></html>");
      await writeFile(new URL("index.html", dir), "<html><head><title>Courant</title></head><body>Public</body></html>");
      await writeFile(new URL("admin/index.html", dir), "<html><head></head><body>Studio</body></html>");
      await seoAssets({ site: "https://example.com", noindex }).hooks["astro:build:done"]({
        dir, pages: [{ pathname: "/" }, { pathname: "admin/" }],
      });
      assert.match(await readFile(new URL("admin/index.html", dir), "utf8"), /noindex/);
      assert.match(await readFile(new URL("404.html", dir), "utf8"), /noindex/);
      const home = await readFile(new URL("index.html", dir), "utf8");
      assert.equal(home.includes("noindex"), noindex);
      assert.ok(home.includes("<body>Public</body>"));
      const robots = await readFile(new URL("robots.txt", dir), "utf8");
      assert.equal(robots.includes("Sitemap:"), !noindex);
      assert.ok(!robots.includes("Disallow"));
      const sitemap = await readFile(new URL("sitemap.xml", dir), "utf8");
      assert.equal(sitemap.includes("<url>"), !noindex);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
}
