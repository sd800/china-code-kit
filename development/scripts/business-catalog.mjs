import { BUSINESS_CATEGORIES, NUMBER_TYPE_COUNT } from "../../assets/app/core/catalog.js";

export function createBusinessCatalog() {
  const lines = [
    "# 业务分类与号码类型目录", "",
    "由构建脚本根据 `assets/app/core/catalog.js` 的 `BUSINESS_CATEGORIES` 自动生成；不要手工改动条目。", "",
    `共 ${BUSINESS_CATEGORIES.length} 个业务分类、${NUMBER_TYPE_COUNT} 个具体号码类型。每个二级条目保留技术标签与生成、解析地址。`, "",
    "首页展示视图使用 `NUMBER_CATEGORIES`，不得作为内部文档的业务分类来源。业务分类调整不得重编号已有路由；i、o、l、n、p、v 及含数字 4 的编号仍保留。", "",
  ];
  for (const category of BUSINESS_CATEGORIES) {
    lines.push(`## ${category.name}（${category.prefix} · ${category.items.length} 类）`, "");
    for (const item of category.items) {
      lines.push(
        `- ${item.name}`,
        `  - 技术标签：\`${item.id}\``,
        ...(item.combinedReader
          ? [`  - 解析/生成：\`/read/${item.route}/\``]
          : [`  - 生成：\`/encode/${item.route}/\``, `  - 解析：\`/read/${item.route}/\``]),
      );
    }
    lines.push("");
  }
  return lines.join("\n");
}
