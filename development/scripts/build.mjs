import { createHash } from "node:crypto";
import { access, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { deflateSync } from "node:zlib";
import { build, transform } from "esbuild";
import { BUSINESS_CATEGORIES, GENERATOR_ROUTES, NUMBER_ROUTES, NUMBER_CATEGORIES, numberEntryPath } from "../../assets/app/core/catalog.js";
import { CACHE_MODE_ENABLED } from "../../assets/app/core/cache-mode.js";
import { LIBRARY_CLASS_GROUPS, LIBRARY_CLASSIFICATION_ID } from "../../assets/app/core/library-classification-groups.js";
import { generateReadPages, readPageSubject } from "./read-pages.mjs";
import { createGeneratorPage, prepareGeneratorStyles } from "./generator-pages.mjs";
import { createBusinessCatalog } from "./business-catalog.mjs";
import { localDataPlugin, buildLocalData, buildTypeGenerators } from "./optimized-assets.mjs";

const root = resolve(import.meta.dirname, "../..");
const PUBLIC_ORIGIN = "https://id.songming.org";
const courtDataAssets = [
  "highest", "11", "12", "13", "14", "15", "21", "22", "23", "31", "32", "33", "34", "35", "36", "37",
  "41", "42", "43", "44", "45", "46", "50", "51", "52", "53", "54", "61", "62", "63", "64", "65", "corps", "military",
].map((bucket) => `./assets/data/courts/court-codes-${bucket}.js`);
const telephoneHlrPrefixes = [
  "130", "131", "132", "133", "134", "135", "136", "137", "138", "139", "145", "146", "147", "148",
  "149", "150", "151", "152", "153", "155", "156", "157", "158", "159", "162", "165", "166", "167",
  "170", "171", "172", "173", "174", "175", "176", "177", "178", "180", "181", "182", "183", "184",
  "185", "186", "187", "188", "189", "190", "191", "192", "193", "195", "196", "197", "198", "199",
];
const telephoneDataAssets = [
  ...["beijing", "shenyang", "nanjing", "6", "wuhan", "chengdu", "xian"]
    .map((bucket) => `./assets/data/telephone/fixed-areas/${bucket}.js`),
  "./assets/data/telephone/mobile/regions.js",
  "./assets/data/telephone/mobile/networks.js",
  "./assets/data/telephone/mobile-hlr/routes.js",
  ...telephoneHlrPrefixes.map((prefix) => `./assets/data/telephone/mobile-hlr/${prefix}/regions.js`),
  ...telephoneHlrPrefixes.flatMap((prefix) => Array.from(
    { length: 10 },
    (_, digit) => `./assets/data/telephone/mobile-hlr/${prefix}/${digit}.js`,
  )),
];
const regionDataAssets = Array.from(
  { length: 6 },
  (_, index) => `./assets/data/regions/regions-${index + 1}.js`,
);
const generatorPageAssets = GENERATOR_ROUTES.map(({ route }) => `./encode/${route}/index.html`);
const baseAssets = [
  "./index.html",
  "./index/index.html",
  "./encode/index.html",
  ...generatorPageAssets,
  "./read/index.html",
  ...NUMBER_ROUTES.map(({ route }) => `./read/${route}/index.html`),
  "./assets/read.css",
  "./assets/encode.css",
  "./assets/app/encode-bootstrap.js",
  "./assets/app/core/generator-seo.js",
  "./assets/app/read-bootstrap.js",
  "./assets/app/read-page.js",
  "./assets/app/telegraph-result.js",
  "./assets/app/read-engine.js",
  "./assets/app/read-loader.js",
  "./assets/app/read-loader-file.js",
  "./assets/app/read-file-shell.js",
  "./assets/app/read-links.js",
  "./assets/app/read-handoff.js",
  "./assets/app/core/chinese-telegraph.js",
  "./assets/app/core/telegraph-codebook.js",
  "./assets/data/chinese-telegraph/mainland.js",
  "./assets/data/chinese-telegraph/UNICODE-LICENSE.txt",
  "./assets/app/result-renderer.js",
  "./assets/app/site-shell.js",
  "./assets/app/file-runtime.js",
  "./404.html",
  "./robots.txt",
  "./sitemap.xml",
  "./llms.txt",
  "./assets/styles.css",
  "./assets/app/canonical-entry.js",
  "./assets/app/bootstrap.js",
  "./assets/app/file-shell.js",
  "./assets/app/main.js",
  "./assets/app/lazy-data-service.js",
  "./assets/app/data-service.js",
  "./assets/app/generator-telephone.js",
  "./assets/app/generator-controls.js",
  "./assets/app/generator-library-class.js",
  "./assets/app/generator-runtime-loader.js",
  "./assets/app/local-data-loader.js",
  "./assets/app/module-retry.js",
  "./assets/app/core/types.js",
  "./assets/app/core/shared.js",
  "./assets/app/core/standards.js",
  "./assets/app/core/publication-codes.js",
  "./assets/app/core/library-classification.js",
  "./assets/app/core/library-classification-groups.js",
  ...LIBRARY_CLASS_GROUPS.map(([group]) => "./assets/data/library-classification/" + group + ".js"),
  "./assets/library-classification.css",
  "./assets/app/core/catalog.js",
  "./assets/app/core/cache-mode.js",
  "./assets/app/core/generator-forms.js",
  "./assets/app/core/telephone-numbering.js",
  "./assets/app/core/telephone-services.js",
  "./assets/app/core/generators.js",
  "./assets/app/core/registry.js",
  "./assets/app/core/regions.js",
  "./assets/app/core/provinces.js",
  "./assets/app/core/vehicle-plates.js",
  "./assets/app/core/citizen.js",
  "./assets/app/core/permanent-resident.js",
  "./assets/app/core/interpreter.js",
  ...regionDataAssets,
  "./assets/data/countries.js",
  "./assets/data/country-alpha2.js",
  "./assets/data/codebooks.js",
  "./assets/data/education-institutions/index.js",
  "./assets/data/education-institutions/education-institutions-1.js",
  "./assets/data/education-institutions/education-institutions-2.js",
  "./assets/data/education-institutions/education-institutions-3.js",
  "./assets/data/education-institutions/education-institutions-4.js",
  "./assets/data/education-institutions/education-institutions-5.js",
  "./assets/data/education-institutions/education-institutions-6.js",
  "./assets/data/education-institutions/education-institutions-32.js",
  "./assets/data/education-institutions/education-institutions-37.js",
  "./assets/data/education-institutions/education-institutions-41.js",
  "./assets/data/education-institutions/education-institutions-43.js",
  "./assets/data/education-institutions/education-institutions-44.js",
  "./assets/data/education-institutions/education-institutions-51.js",
  "./assets/data/film-codebooks.js",
  "./assets/data/undergraduate-majors.js",
  "./assets/data/undergraduate-majors-engineering.js",
  "./assets/data/vocational-majors.js",
  "./assets/data/vocational-majors-engineering.js",
  "./assets/data/graduate-disciplines.js",
  ...courtDataAssets,
  ...telephoneDataAssets,
  "./assets/manifest.webmanifest",
  "./assets/icons/favicon-192.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png"
];

await synchronizeServiceWorkerCacheMode();

const browserTargets = ["chrome90", "edge90", "firefox90", "safari14"];
const webRoot = resolve(root, "assets/app/web");
const previousWebFiles = CACHE_MODE_ENABLED ? await loadPreviousWebGeneration() : new Map();
await mkdir(webRoot, { recursive: true });

const [, , , webBuild] = await Promise.all([
  build({
    entryPoints: [resolve(root, "assets/app/file-runtime.js")],
    outfile: resolve(root, "assets/app/file-bundle.js"),
    bundle: true,
    format: "iife",
    platform: "browser",
    target: browserTargets,
    charset: "utf8",
    legalComments: "none",
    minify: true,
    sourcemap: false,
    logLevel: "silent",
    banner: { js: "// @ts-nocheck\n/* 自动生成：用于直接双击 index.html 的本地文件模式。 */" },
    plugins: [localDataPlugin(root)],
  }),
  build({
    entryPoints: [resolve(root, "assets/app/file-shell.js")],
    outfile: resolve(root, "assets/app/file-shell-bundle.js"),
    bundle: true,
    format: "iife",
    platform: "browser",
    target: browserTargets,
    charset: "utf8",
    legalComments: "none",
    minify: true,
    sourcemap: false,
    logLevel: "silent",
    banner: { js: "// @ts-nocheck\n/* 自动生成：本地文件模式的轻量启动层。 */" },
  }),
  build({
    entryPoints: [resolve(root, "assets/app/read-page.js")],
    outfile: resolve(root, "assets/app/read-file-shell.js"),
    bundle: true,
    format: "iife",
    platform: "browser",
    target: browserTargets,
    charset: "utf8",
    legalComments: "none",
    minify: true,
    logLevel: "silent",
    banner: { js: "// @ts-nocheck\n/* 自动生成：专属解析页的本地文件轻量入口。 */" },
    plugins: [{
      name: "local-read-loader",
      setup(builder) {
        builder.onResolve({ filter: /^\.\/read-loader\.js$/ }, () => ({
          path: resolve(root, "assets/app/read-loader-file.js"),
        }));
      },
    }],
  }),
  build({
    entryPoints: [resolve(root, "assets/app/main.js"), resolve(root, "assets/app/read-page.js")],
    absWorkingDir: root,
    metafile: true,
    outdir: webRoot,
    bundle: true,
    splitting: true,
    format: "esm",
    platform: "browser",
    target: browserTargets,
    entryNames: "[name]",
    chunkNames: "chunks/[name]-[hash]",
    charset: "utf8",
    legalComments: "none",
    minify: true,
    sourcemap: false,
    logLevel: "silent",
    plugins: [externalizePublishedDataPlugin()],
  }),
]);

await synchronizeSupportOverview();
await inlineSiteStyles();
const webCurrentAssets = Object.keys(webBuild.metafile.outputs)
  .map(path => "./" + relative(root, resolve(root, path)).replaceAll("\\", "/")).sort();
const webPreviousAssets = await restorePreviousWebGeneration(previousWebFiles, webCurrentAssets);
const webAssets = [...new Set([...webCurrentAssets, ...webPreviousAssets])].sort();
const retainedWebAssets = new Set(webAssets);
for (const asset of await listPublishedFiles(webRoot)) {
  if (!retainedWebAssets.has(asset) && /^\.\/assets\/app\/web\/chunks\/[a-zA-Z0-9_-]+-[A-Z0-9]{8}\.js$/.test(asset)) {
    await rm(resolve(root, asset), { force: true });
  }
}
const assets = [...baseAssets, ...webAssets];
const dataAssets = (await listPublishedFiles(resolve(root, "assets/data"))).filter(path => path.endsWith(".js"));
const fileAssets = await buildLocalData(root, dataAssets, browserTargets);
assets.push(...await buildTypeGenerators(root, browserTargets));

await mkdir(resolve(root, "assets/icons"), { recursive: true });
await Promise.all([
  writeFile(resolve(root, "assets/icons/favicon-192.png"), createIcon(192, 192 * 0.2)),
  writeFile(resolve(root, "assets/icons/icon-192.png"), createIcon(192)),
  writeFile(resolve(root, "assets/icons/icon-512.png"), createIcon(512)),
]);

await generateGeneratorPages();
await generateReadPages(root, createEncodeLandingPage());

for (const asset of [...assets, ...fileAssets]) await access(resolve(root, asset));

const runtimeSourceFiles = [...assets, ...fileAssets, "./assets/app/file-bundle.js", "./assets/app/file-shell-bundle.js"]
  .filter((asset) => /\.(?:html|css|js|webmanifest)$/.test(asset));
for (const asset of runtimeSourceFiles) {
  const source = await readFile(resolve(root, asset), "utf8");
  // JSON-LD 仅为元数据，其 schema.org 词汇表不是运行时请求。
  const runtimeSource = source.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "");
  const urls = runtimeSource.match(/\bhttps?:\/\/[^\s"'<>]+/gi) ?? [];
  const externalUrl = urls.find((url) => url !== PUBLIC_ORIGIN && !url.startsWith(`${PUBLIC_ORIGIN}/`));
  if (externalUrl) throw new Error(`${asset} 包含外部 URL：${externalUrl}`);
}

const hash = createHash("sha256");
for (const asset of [...assets, ...fileAssets, "./sw.js"]) {
  hash.update(asset);
  hash.update(await readFile(resolve(root, asset)));
}
const version = hash.digest("hex").slice(0, 12);
await writeFile(resolve(root, "assets/asset-manifest.json"), `${JSON.stringify({
  version,
  assets,
  fileAssets,
  webCurrentAssets,
  webPreviousAssets,
}, null, 2)}\n`);

console.log(`静态构建完成：${assets.length} 个离线资源，版本 ${version}`);

function externalizePublishedDataPlugin() {
  return {
    name: "externalize-published-data",
    setup(buildContext) {
      buildContext.onResolve({ filter: /^(?:\.\.\/)+data\// }, (args) => {
        const absolutePath = resolve(dirname(args.importer), args.path);
        if (!absolutePath.startsWith(resolve(root, "assets/data") + "/")) return;
        const publicPath = relative(root, absolutePath).replaceAll("\\", "/");
        return { path: `/${publicPath}`, external: true };
      });
    },
  };
}

/** @param {string} directory */
async function listPublishedFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? listPublishedFiles(path) : [`./${relative(root, path).replaceAll("\\", "/")}`];
  }));
  return files.flat().sort();
}

async function loadPreviousWebGeneration() {
  try {
    const manifest = JSON.parse(await readFile(resolve(root, "assets/asset-manifest.json"), "utf8"));
    const candidates = Array.isArray(manifest.webCurrentAssets)
      ? manifest.webCurrentAssets
      : (manifest.assets ?? []).filter((asset) => asset.startsWith("./assets/app/web/"));
    const files = new Map();
    for (const asset of candidates) {
      if (!/^\.\/assets\/app\/web\/(?:chunks\/[^/]+\.js|main\.js|read-page\.js)$/.test(asset)) continue;
      try {
        files.set(asset, await readFile(resolve(root, asset)));
      } catch {
        // 首次迁移或不完整的旧构建不应阻塞新版本生成。
      }
    }
    return files;
  } catch {
    return new Map();
  }
}

/** @param {Map<string, Buffer>} previousFiles @param {string[]} currentAssets */
async function restorePreviousWebGeneration(previousFiles, currentAssets) {
  const current = new Set(currentAssets);
  const restored = [];
  for (const [asset, contents] of previousFiles) {
    if (current.has(asset)) continue;
    const path = resolve(root, asset);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, contents);
    restored.push(asset);
  }
  return restored.sort();
}

async function synchronizeSupportOverview() {
  const path = resolve(root, "index.html");
  const source = await readFile(path, "utf8");
  const marker = /<!-- support-overview:start -->[\s\S]*?<!-- support-overview:end -->/;
  if (!marker.test(source)) throw new Error("index.html 缺少大屏目录接入点");
  const categories = NUMBER_CATEGORIES.map((category) => {
    const titleId = `overview-${category.id}`;
    const items = category.items.map((item) =>
      `<li><a class="support-type-button" href=".${numberEntryPath(item.id)}" data-generator-route="${item.route}"><span>${escapeHtml(item.name)}</span><span class="support-type-arrow" aria-hidden="true">生成</span></a><a class="support-read-link" href="./read/${item.route}/" aria-label="解析${escapeHtml(item.name)}">识别</a></li>`,
    ).join("");
    return `<section class="support-category support-overview-category" aria-labelledby="${titleId}"><h3 class="support-overview-heading" id="${titleId}"><span>${escapeHtml(category.name)}</span><small>${category.items.length} 类</small></h3><ul tabindex="0" aria-labelledby="${titleId}">${items}</ul></section>`;
  }).join("\n              ");
  const overview = `<!-- support-overview:start -->\n            <div class="support-overview" role="region" aria-label="号码类型目录" tabindex="0">\n              ${categories}\n            </div>\n            <!-- support-overview:end -->`;
  let updated = source.replace(marker, overview);
  const count = NUMBER_CATEGORIES.reduce((sum, category) => sum + category.items.length, 0);
  updated = updated.replace(/(<span data-support-count>)[^<]*(<\/span>)/,
    (_, start, end) => start + `共 ${NUMBER_CATEGORIES.length} 大类，${count} 类` + end);
  for (const category of NUMBER_CATEGORIES) {
    const summaryCount = new RegExp('(<details[^>]*data-support-category="' + category.id + '"[^>]*>[\\s\\S]*?<small>)[^<]*(</small>)');
    updated = updated.replace(summaryCount, (_, start, end) => start + category.items.length + " 类" + end);
  }
  await writeFile(path, updated);
}

async function inlineSiteStyles() {
  const source = (await Promise.all(["assets/styles.css", "assets/library-classification.css"]
    .map(path => readFile(resolve(root, path), "utf8")))).join("\n");
  const { code } = await transform(source, {
    loader: "css",
    minify: true,
    legalComments: "none",
  });
  const styles = code.trim();
  if (/<\/style/i.test(styles)) throw new Error("站点样式包含不可内联的 </style> 文本");
  const styleHash = createHash("sha256").update(styles).digest("base64");
  const path = resolve(root, "index.html");
  let template = await readFile(path, "utf8");
  const styleTag = `<style id="site-styles">${styles}</style>`;
  if (/<style id="site-styles">[\s\S]*?<\/style>/.test(template)) {
    template = template.replace(/<style id="site-styles">[\s\S]*?<\/style>/, styleTag);
  } else if (/<link rel="stylesheet" href="\.\/assets\/app\/web\/styles\.css" \/>/.test(template)) {
    template = template.replace(
      /<link rel="stylesheet" href="\.\/assets\/app\/web\/styles\.css" \/>/,
      styleTag,
    );
  } else {
    throw new Error("index.html 缺少站点样式接入点");
  }
  const stylePolicy = `style-src 'self' file: 'sha256-${styleHash}';`;
  if (!/style-src 'self' file:(?: 'sha256-[^']+')?;/.test(template)) {
    throw new Error("index.html 缺少可同步的 style-src 策略");
  }
  template = template.replace(/style-src 'self' file:(?: 'sha256-[^']+')?;/, stylePolicy);
  await writeFile(path, template);
}

async function synchronizeServiceWorkerCacheMode() {
  const modeSource = await readFile(resolve(root, "assets/app/core/cache-mode.js"), "utf8");
  const match = modeSource.match(/CACHE_MODE_ENABLED\s*=\s*(true|false)/);
  if (!match) throw new Error("无法读取 cache-mode 开关");
  const workerPath = resolve(root, "sw.js");
  const workerSource = await readFile(workerPath, "utf8");
  const synchronized = workerSource.replace(
    /const CACHE_MODE_ENABLED = (?:true|false);/,
    `const CACHE_MODE_ENABLED = ${match[1]};`,
  );
  if (synchronized === workerSource && !workerSource.includes(`const CACHE_MODE_ENABLED = ${match[1]};`)) {
    throw new Error("Service Worker 缺少 cache-mode 同步接入点");
  }
  if (synchronized !== workerSource) await writeFile(workerPath, synchronized);
}

async function generateGeneratorPages() {
  const styles = await prepareGeneratorStyles(root);
  const libraryStyles = (await transform(await readFile(resolve(root, "assets/library-classification.css"), "utf8"),
    { loader: "css", minify: true, legalComments: "none" })).code.trim();
  const encodeRoot = resolve(root, "encode");
  await mkdir(encodeRoot, { recursive: true });
  await writeFile(resolve(encodeRoot, "index.html"), createEncodeLandingPage());
  await Promise.all(GENERATOR_ROUTES.map(async ({ route, typeId, name }) => {
    const directory = resolve(encodeRoot, route);
    await mkdir(directory, { recursive: true });
    const css = typeId === LIBRARY_CLASSIFICATION_ID ? styles + libraryStyles : styles;
    await writeFile(resolve(directory, "index.html"), await createGeneratorPage(css, { route, typeId, name }));
  }));
  const sitemapUrls = ["/", ...NUMBER_ROUTES.flatMap(({ route, combinedReader }) =>
    combinedReader ? [`/read/${route}/`] : [`/encode/${route}/`, `/read/${route}/`])];
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapUrls.map((path) => `  <url><loc>${PUBLIC_ORIGIN}${path}</loc></url>`),
    "</urlset>",
    "",
  ].join("\n");
  await writeFile(resolve(root, "sitemap.xml"), sitemap);
  await writeFile(resolve(root, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${PUBLIC_ORIGIN}/sitemap.xml\n`);
  await writeFile(resolve(root, "llms.txt"), createLlmsText());
  await writeFile(resolve(root, "development/sidenote/catalog.md"), createBusinessCatalog());
}

function createEncodeLandingPage() {
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#4285F4" />
    <meta name="robots" content="noindex, follow" />
    <meta http-equiv="refresh" content="0; url=../" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" />
    <link rel="canonical" href="${PUBLIC_ORIGIN}/" />
    <title>正在返回 China Code Kit</title>
    <style>
      :root { color-scheme: dark; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif; }
      body { display: grid; min-height: 100svh; margin: 0; padding: 24px; place-items: center; background: #080c12; color: #dce7f8; }
      p { margin: 0; color: #98a8bc; font-size: 14px; line-height: 1.6; letter-spacing: .035em; }
    </style>
  </head>
  <body><p>正在返回主页……</p></body>
</html>
`;
}

function createLlmsText() {
  const lines = [
    "# China Code Kit",
    "",
    `> 中国各类号码本地解读/生成工具，提供 ${NUMBER_ROUTES.length} 类中国常用号码的浏览器本地识别、字段解读、规则校验与编码生成。`,
    "",
    "本网站是纯静态简体中文工具。输入、识别、解读和生成均在浏览器本地完成，不上传、不存储，也不提供官方真伪核验。生成结果只表示公开编码规则和校验关系自洽，不代表号码已获主管机关签发、登记或分配。",
    "",
    `目录按 ${BUSINESS_CATEGORIES.length} 个业务分类组织，与首页展示分组分别维护。每个业务分类使用固定路由字母，号码类型编号永久保留。`,
    "",
    "生成器的规范地址为 `/encode/{永久编号}/`，专属解析页为 `/read/{同一永久编号}/`。两者均为包含独立标题、编码规则和结构化数据的静态网页，并可通过本地文件地址打开。解析页只解析当前类型，主页提供多类型自动识别；`index.html` 仅为静态托管实现细节，不属于规范 URL。",
    "中文电码的解析和生成合并在 `/read/a7/`，支持汉字与四位数字电码的双向转换，不另设生成页。",
    "",
    "## 站点入口",
    "",
    `- [主页](${PUBLIC_ORIGIN}/): 自动识别、解读入口与全部号码类型目录。`,
    `- [站点地图](${PUBLIC_ORIGIN}/sitemap.xml): 主页及全部生成、解析页的规范 URL。`,
    `- [项目说明](${PUBLIC_ORIGIN}/README.md): 功能范围、隐私设计、部署方式与使用限制。`,
    `- [编码规则与参考资料](${PUBLIC_ORIGIN}/assets/REFERENCES.md): 项目采用的公开规范与资料来源。`,
  ];

  for (const category of BUSINESS_CATEGORIES) {
    lines.push("", `## ${category.name}`, "");
    for (const item of category.items) {
      if (item.combinedReader) {
        lines.push(`- [${item.name} 解析/生成](${PUBLIC_ORIGIN}/read/${item.route}/): 汉字与电码双向转换、逐字对应及复制；采用中国内地电码表。`);
        continue;
      }
      lines.push(`- [${item.name}](${PUBLIC_ORIGIN}/encode/${item.route}/): 编码规则说明与浏览器本地生成。`);
      lines.push(`- [${readPageSubject(item)} 解析](${PUBLIC_ORIGIN}/read/${item.route}/): 当前类型的本地字段解析、编码校验与规则说明。`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

/** @param {string} value */
function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** @param {number} size @param {number} [cornerRadius] */
function createIcon(size, cornerRadius = 0) {
  const pixels = Buffer.alloc(size * size * 4);
  const colors = {
    blue: [66, 133, 244, 255],
    card: [238, 244, 255, 255],
  };
  const paint = (x, y, color, alphaCoverage = 1) => {
    const offset = (y * size + x) * 4;
    pixels.set(color, offset);
    pixels[offset + 3] = Math.round(color[3] * alphaCoverage);
  };
  const insideRoundedRectangle = (x, y, left, top, right, bottom, radius) => {
    const nearestX = Math.max(left + radius, Math.min(x, right - radius));
    const nearestY = Math.max(top + radius, Math.min(y, bottom - radius));
    return (x - nearestX) ** 2 + (y - nearestY) ** 2 <= radius ** 2;
  };
  const card = [size * 0.2, size * 0.27, size * 0.8, size * 0.73];
  const outerCoverage = (x, y) => {
    if (cornerRadius <= 0) return 1;
    const centerX = x + 0.5;
    const centerY = y + 0.5;
    const nearestX = Math.max(cornerRadius, Math.min(centerX, size - cornerRadius));
    const nearestY = Math.max(cornerRadius, Math.min(centerY, size - cornerRadius));
    const distance = Math.hypot(centerX - nearestX, centerY - nearestY);
    return Math.max(0, Math.min(1, cornerRadius + 0.5 - distance));
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let color = colors.blue;
      if (insideRoundedRectangle(x, y, ...card, size * 0.07)) color = colors.card;
      const dot = (x - size * 0.34) ** 2 + (y - size * 0.44) ** 2 <= (size * 0.065) ** 2;
      const line = x >= size * 0.47 && x <= size * 0.69 && [0.41, 0.5, 0.59].some((row) => Math.abs(y - size * row) <= size * 0.018);
      if (dot || line) color = colors.blue;
      paint(x, y, color, outerCoverage(x, y));
    }
  }

  const scanlines = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) {
    const rowOffset = y * (size * 4 + 1);
    scanlines[rowOffset] = 0;
    pixels.copy(scanlines, rowOffset + 1, y * size * 4, (y + 1) * size * 4);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scanlines, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/** @param {string} type @param {Buffer} data */
function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

/** @param {Buffer} buffer */
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
