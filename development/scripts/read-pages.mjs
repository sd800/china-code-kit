import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { transform } from "esbuild";
import { BUSINESS_CATEGORIES } from "../../assets/app/core/catalog.js";
import { getGeneratorDefinition } from "../../assets/app/core/generators.js";
import { LIBRARY_CLASSIFICATION_ID } from "../../assets/app/core/library-classification-groups.js";

const origin = "https://id.songming.org";
const brand = "中国各类号码本地解读/生成工具";
const escape = (value) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

/** 证件本身与要解析的号码区分命名；不改变首页目录名称。 */
export function readPageSubject({ id, name }) {
  if (["resident-id", "hk-macau-residence", "taiwan-residence"].includes(id)) return `${name} 公民身份号码`;
  if (id === "permanent-resident") return `${name} 证件号码`;
  if (id === "driver-file") return "机动车驾驶证 档案编号";
  return name;
}

/** 静态可索引正文与首帧样式，不依赖客户端渲染标题或规则。 */
export async function generateReadPages(root, landingPage) {
  const source = await readFile(resolve(root, "assets/read.css"), "utf8");
  const commonCss = (await transform(source, { loader: "css", minify: true, legalComments: "none" })).code.trim();
  const libraryCss = (await transform(await readFile(resolve(root, "assets/library-classification.css"), "utf8"),
    { loader: "css", minify: true, legalComments: "none" })).code.trim();
  await mkdir(resolve(root, "read"), { recursive: true });
  await writeFile(resolve(root, "read/index.html"), landingPage);
  for (const category of BUSINESS_CATEGORIES) {
    for (const item of category.items) {
      const css = item.id === LIBRARY_CLASSIFICATION_ID ? commonCss + libraryCss : commonCss;
      const styleHash = createHash("sha256").update(css).digest("base64");
      const rule = getGeneratorDefinition(item.id)?.rule;
      if (!rule) throw new Error(`解析页面缺少规则说明：${item.id}`);
      const url = `${origin}/read/${item.route}/`;
      const subject = readPageSubject(item);
      const combined = item.combinedReader === true;
      const action = combined ? "解析/生成" : "解析";
      const pageName = `${subject} ${action}`;
      const title = `${pageName} · China Code Kit`;
      const description = combined
        ? "中文电码解析/生成工具：汉字与四位数字电码双向转换，支持多个汉字、逐字对应和电码复制。采用中国内地电码表，全部在浏览器本地处理，不上传、不存储。"
        : `${subject} 解析工具：在浏览器本地解析号码字段、查看编码规则及可核验的校验结果。无需区分英文大小写，输入不上传、不存储。`;
      const structuredData = JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebPage", "@id": url, url, name: title, description, inLanguage: "zh-CN",
            isPartOf: { "@type": "WebSite", "@id": `${origin}/#website`, url: `${origin}/`, name: "China Code Kit" },
            mainEntity: {
              "@type": "WebApplication", name: pageName, url,
              applicationCategory: "UtilitiesApplication", operatingSystem: "Any",
              applicationSubCategory: category.name,
              browserRequirements: "Requires JavaScript", isAccessibleForFree: true,
              description,
            },
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "主页", item: `${origin}/` },
              { "@type": "ListItem", position: 2, name: pageName, item: url },
            ],
          },
        ],
      }).replaceAll("<", "\\u003c");
      const jsonHash = createHash("sha256").update(structuredData).digest("base64");
      const html = `<!doctype html>
<html lang="zh-CN" data-reader-type="${escape(item.id)}">
  <head>
    <meta charset="UTF-8" />
    <base href="../../" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#4285F4" />
    <meta name="referrer" content="no-referrer" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' file: 'sha256-${jsonHash}'; style-src 'self' file: 'sha256-${styleHash}'; img-src 'self' file:; connect-src 'self'; worker-src 'self'; manifest-src 'self' file:; object-src 'none'; base-uri 'self'; form-action 'none'" />
    <title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}" />
    <link rel="canonical" href="${url}" />
    <link rel="describedby" href="${origin}/llms.txt" />
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
    <meta name="application-name" content="China Code Kit" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="zh_CN" />
    <meta property="og:site_name" content="China Code Kit" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(description)}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escape(title)}" />
    <meta name="twitter:description" content="${escape(description)}" />
    <link rel="icon" href="./assets/icons/favicon-192.png" sizes="192x192" type="image/png" />
    <link rel="apple-touch-icon" href="./assets/icons/icon-192.png" />
    <style id="read-styles">${css}</style>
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
        <nav class="read-navigation" aria-label="页面导航">
          <a href="./" data-local-link>← 返回主页</a>
          ${combined ? "" : `<a href="./encode/${item.route}/" data-local-link>生成此类号码 →</a>`}
        </nav>
        <div class="parse-heading">
          <p class="parse-category">中华人民共和国</p>
          <h1>${escape(subject)} <span class="parse-title-action">${action}</span></h1>
          ${combined ? "" : '<p class="parse-description">读懂号码的组成与含义，查看可核验的编码结果。</p>'}
        </div>
        <div class="parse-layout">
          <form class="parse-form" id="parse-form" autocomplete="off" novalidate>
            <label for="parse-number">输入${escape(subject)}${item.id === "chinese-telegraph-code" ? "或汉字" : ""}</label>
            <input id="parse-number" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="${combined ? 768 : 256}" placeholder="${combined ? "输入汉字或四位数字电码" : "输入号码"}"${combined ? "" : ' aria-describedby="parse-hint"'} />
            ${combined ? "" : '<p class="parse-hint" id="parse-hint">无需区分英文大小写；空格和常见中英文标点均可兼容。</p>'}
            <div class="parse-actions">
              <button class="parse-submit" id="parse-submit" type="submit">${combined ? "解析" : "解析号码"}</button>
              <button class="parse-clear" id="parse-clear" type="button" hidden>清空</button>
            </div>
            <p class="parse-status" id="parse-status" role="status" aria-live="polite" aria-atomic="true"></p>
            <noscript><p>解析在浏览器本地运行，请启用 JavaScript。下方编码规则无需脚本即可阅读。</p></noscript>
          </form>
          <section class="parse-result" aria-labelledby="result-title">
            <h2 id="result-title">解析结果</h2>
            <div class="parse-output" id="parse-output" tabindex="0" aria-label="解析结果内容">
              <div class="parse-empty">
                <span class="empty-symbol" aria-hidden="true">≡</span>
                <h3>等待解析</h3>
                <p>${combined ? '输入内容并点击「解析」，<br />在这里查看结果。' : '填写号码并点击「解析号码」，<br />在这里查看字段含义与编码检查结果。'}</p>
              </div>
            </div>
          </section>
          <section class="parse-rules" aria-labelledby="rules-title">
            <h2 id="rules-title">编码规则</h2>
            <p>${escape(rule)}</p>
            ${combined ? "" : "<p>本页解析号码本身的编码信息，不查询持有人或机构档案。编码符合规则不代表证件真实或当前有效。</p>"}
            <div class="parse-privacy">
              <h3>隐私说明</h3>
              <p>对输入内容的解析均在浏览器中完全本地化运行，不上传、不存储。浏览器页面刷新后不再显示。</p>
            </div>
          </section>
        </div>
      </main>
      <footer class="read-footer">
        <span class="copyright">© 2026 Songming.org</span>
        <span class="visually-hidden" id="cache-status" role="status" aria-live="polite"></span>
      </footer>
    </div>
    <script src="./assets/app/read-bootstrap.js"></script>
  </body>
</html>
`;
      const directory = resolve(root, "read", item.route);
      await mkdir(directory, { recursive: true });
      await writeFile(resolve(directory, "index.html"), html);
    }
  }
}
