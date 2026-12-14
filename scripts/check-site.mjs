import fs from "node:fs/promises";
import path from "node:path";
import { parseDocument } from "htmlparser2";

const root = path.resolve("_site");
const site = JSON.parse(await fs.readFile("content/site.json", "utf8"));
const origin = new URL(site.canonicalUrl).origin;
const external = new Map();
const documents = new Map();
const errors = [];
const warnings = [];

async function filesIn(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map((entry) => entry.isDirectory() ? filesIn(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
  return files.flat();
}

function walk(node, visit) {
  visit(node);
  for (const child of node.children || []) walk(child, visit);
}

for (const file of (await filesIn(root)).filter((file) => file.endsWith(".html"))) {
  const html = await fs.readFile(file, "utf8");
  const doc = parseDocument(html, { decodeEntities: true });
  const route = "/" + path.relative(root, file).split(path.sep).join("/").replace(/index\.html$/, "");
  const ids = new Set();
  walk(doc, (node) => { if (node.attribs?.id) ids.add(node.attribs.id); });
  documents.set(file, { doc, ids, route });
  if (/TEAMAPP_PRIVATE_ICS_URL|[?&]secret=/.test(html)) errors.push(`${route}: a private calendar value reached the public build.`);
}

for (const [file, { doc, route }] of documents) {
  const refs = [];
  walk(doc, (node) => {
    if (!node.attribs) return;
    if (node.name === "svg" && (node.attribs.class || "").split(/\s+/).includes("icon") && !node.children?.some((child) => child.type === "tag")) {
      errors.push(`${route}: empty icon.`);
    }
    for (const key of ["href", "src", "poster"]) {
      if (node.attribs[key]) refs.push({ value: node.attribs[key], name: node.name, key });
    }
  });
  for (const ref of refs) {
    if (/^(mailto:|tel:|data:)/i.test(ref.value)) continue;
    let url;
    try { url = new URL(ref.value, origin + route); } catch { errors.push(`${route}: invalid ${ref.key}.`); continue; }
    if (!["https:", "http:"].includes(url.protocol)) { errors.push(`${route}: unsupported URL scheme.`); continue; }
    if (url.origin !== origin) {
      if (ref.name === "a" && ref.key === "href") external.set(url.href, route);
      continue;
    }
    let target;
    try { target = path.resolve(root, "." + decodeURIComponent(url.pathname)); } catch { errors.push(`${route}: invalid URL encoding.`); continue; }
    if (target !== root && !target.startsWith(root + path.sep)) { errors.push(`${route}: path escapes the site.`); continue; }
    try {
      const stat = await fs.stat(target);
      if (stat.isDirectory()) target = path.join(target, "index.html");
      await fs.access(target);
    } catch { errors.push(`${route}: missing ${url.pathname}`); continue; }
    if (url.hash && documents.has(target)) {
      let id;
      try { id = decodeURIComponent(url.hash.slice(1)); } catch { id = ""; }
      if (id && !documents.get(target).ids.has(id)) errors.push(`${route}: missing anchor ${url.pathname}${url.hash}`);
    }
  }
}

if (process.argv.includes("--external")) {
  const queue = [...external];
  async function checkExternal() {
    while (queue.length) {
      const [url, from] = queue.shift();
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(15_000), headers: { "User-Agent": "YRD-link-check/1.0 (+https://yarrariverdragons.com.au/)" } });
        await response.body?.cancel();
        if ([404, 410].includes(response.status)) errors.push(`${from}: broken external link (${response.status}) ${url}`);
        else if (!response.ok) warnings.push(`Could not verify (${response.status}) ${url}. Some services require a browser or login.`);
      } catch { warnings.push(`Could not verify ${url}. Network or access check needed.`); }
    }
  }
  await Promise.all([checkExternal(), checkExternal(), checkExternal()]);
}

console.log(`Checked ${documents.size} pages, internal links, assets, anchors and icon content.`);
for (const warning of warnings) console.warn("Warning: " + warning);
for (const error of errors) console.error("Error: " + error);
if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = ["## Site link checks", `${documents.size} pages checked. ${errors.length} errors. ${warnings.length} links need a browser check.`, ...errors.map((error) => "- " + error), ...warnings.map((warning) => "- " + warning)];
  await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
}
if (errors.length) process.exitCode = 1;
