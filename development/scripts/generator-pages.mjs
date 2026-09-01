import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { transform } from "esbuild";
import { getGeneratorDefinition } from "../../assets/app/core/generators.js";
import { generatorMetadata } from "../../assets/app/core/generator-seo.js";
import { BUSINESS_CATEGORIES } from "../../assets/app/core/catalog.js";
import { createGeneratorMarkup } from "./generator-markup.mjs";

const origin = "https://id.songming.org";
const brand = "中国各类号码本地解读/生成工具";
const businessByType = new Map(BUSINESS_CATEGORIES.flatMap(category => category.items.map(item => [item.id, category.name])));
const escape = (value) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

// 仅复用站点框架和生成字段样式，不把首页目录、识别结果等样式塞入专属页。
// 边界缺失即构建失败，避免源样式调整后静默丢失某一类控件。
function section(source, start, end, offset = 0) {
  const from = source.indexOf(start, offset);
  const to = source.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error(`生成页样式边界缺失：${start} → ${end}`);
  return source.slice(from, to);
}

export async function prepareGeneratorStyles(root) {
  const [site, read, encode] = await Promise.all([
    readFile(resolve(root, "assets/styles.css"), "utf8"),
    readFile(resolve(root, "assets/read.css"), "utf8"),
    readFile(resolve(root, "assets/encode.css"), "utf8"),
  ]);
  const mobile = site.indexOf("@media (max-width: 720px) {");
  const readMobile = read.indexOf("@media (max-width: 720px) {");
  const css = [
    read.slice(0, read.indexOf(".parse-description")),
    section(read, ".read-footer {", "@media (max-width: 720px)"),
    section(read, "@media (max-width: 720px) {", "  .parse-description", readMobile) + "}",
    section(site, ".startup-error-panel {", ".result-panel-single {"),
    "@media (max-width: 720px) {\n" + section(site, "  .generator-form {", "\n}\n\n@media (max-width: 420px)", mobile) + "\n}",
    "@media (max-width: 360px) {\n" + section(site, "  .generator-custom-select-top {", "\n}\n\n@media (max-width: 720px) and (max-height: 680px)", site.indexOf("@media (max-width: 360px)")) + "\n}",
    encode,
  ].join("\n").replaceAll(".hero.generator-active ", "");
  return (await transform(css, { loader: "css", minify: true, legalComments: "none" })).code.trim();
}

export async function createGeneratorPage(css, { route, typeId, name }) {
  const rule = getGeneratorDefinition(typeId)?.rule;
  if (!rule) throw new Error(`生成页缺少编码规则：${typeId}`);
  const { subject, pageName, title, description, canonical } = generatorMetadata(typeId, name, route);
  const markup = await createGeneratorMarkup(getGeneratorDefinition(typeId));
  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage", "@id": canonical, url: canonical, name: title, description, inLanguage: "zh-CN",
        isPartOf: { "@type": "WebSite", "@id": `${origin}/#website`, url: `${origin}/`, name: "China Code Kit" },
        mainEntity: {
          "@type": "WebApplication", name: pageName, url: canonical, description,
          applicationCategory: "UtilitiesApplication", operatingSystem: "Any",
          applicationSubCategory: businessByType.get(typeId),
          browserRequirements: "Requires JavaScript", isAccessibleForFree: true,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "主页", item: `${origin}/` },
          { "@type": "ListItem", position: 2, name: pageName, item: canonical },
        ],
      },
    ],
  }).replaceAll("<", "\\u003c");
  const hash = (content) => createHash("sha256").update(content).digest("base64");
  return `<!doctype html>
<html lang="zh-CN" data-generator-page data-generator-type="${escape(typeId)}" data-generator-route="${route}">
  <head>
    <meta charset="UTF-8" />
    <base href="../../" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#4285F4" />
    <meta name="referrer" content="no-referrer" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' file: 'sha256-${hash(structuredData)}'; style-src 'self' file: 'sha256-${hash(css)}'; img-src 'self' file:; connect-src 'self'; worker-src 'self'; manifest-src 'self' file:; object-src 'none'; base-uri 'self'; form-action 'none'" />
    <title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}" />
    <link rel="canonical" href="${canonical}" />
    <link rel="describedby" href="${origin}/llms.txt" />
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
    <meta name="application-name" content="China Code Kit" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="zh_CN" />
    <meta property="og:site_name" content="China Code Kit" />
    <meta property="og:url" content="${canonical}" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(description)}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escape(title)}" />
    <meta name="twitter:description" content="${escape(description)}" />
    <link rel="icon" href="./assets/icons/favicon-192.png" sizes="192x192" type="image/png" />
    <link rel="apple-touch-icon" href="./assets/icons/icon-192.png" />
    <style id="encode-styles">${css}</style>
    <script type="application/ld+json">${structuredData}</script>
    <script src="./assets/app/canonical-entry.js" async></script>
  </head>
  <body>
    <div class="read-shell">
      <header class="read-header">
        <a class="brand" id="update-site" href="./" aria-label="${brand}，返回主页" data-local-link>
          <img class="brand-mark" src="./assets/icons/icon-192.png" alt="" width="30" height="30" aria-hidden="true" />
          <span>${brand}</span>
        </a>
        <span class="local-chip">离线 · 本地 · 不留痕</span>
      </header>
      <main class="read-main">
        <nav class="read-navigation generator-navigation" aria-label="页面导航">
          <a class="generator-back" href="./" data-local-link>← 返回主页</a>
          <span class="generator-sticky-title" title="${escape(name)}" hidden>${escape(name)}</span>
          <a class="generator-read-link" href="./read/${route}/" data-local-link>解析此类号码 →</a>
        </nav>
        <header class="parse-heading encode-heading" id="generator-page-heading">
          <p class="parse-category">中华人民共和国</p>
          <h1>${escape(subject)} <span class="parse-title-action">生成</span></h1>
        </header>
        <div class="encode-layout">
          <section class="generator-workspace" id="result" aria-label="${escape(pageName)}操作区">
            ${markup}
            <noscript><p>生成操作需要启用 JavaScript。编码规则和隐私说明无需脚本即可阅读。</p></noscript>
          </section>
          <aside class="encode-rules" aria-labelledby="generator-rules-title">
            <section>
              <h2 id="generator-rules-title">编码规则</h2>
              <p>${escape(rule)}</p>
            </section>
            <section class="encode-privacy" aria-labelledby="generator-privacy-title">
              <h2 id="generator-privacy-title">隐私说明</h2>
              <p>对输入内容的处理和号码生成均在浏览器中完全本地化运行，不上传、不存储。浏览器页面刷新后不再显示。</p>
            </section>
            <p class="generator-notice">结果仅按编码规则生成，不代表已签发、已登记或真实存在；随机结果可能与真实号码巧合，请勿用于冒用或欺骗。</p>
          </aside>
        </div>
      </main>
      <footer class="read-footer">
        <span class="copyright">© 2026 Songming.org</span>
        <span class="visually-hidden" id="cache-status" role="status" aria-live="polite"></span>
      </footer>
    </div>
    <script src="./assets/app/encode-bootstrap.js"></script>
  </body>
</html>
`;
}
