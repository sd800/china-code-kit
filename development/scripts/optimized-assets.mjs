import { readFile, mkdir } from "node:fs/promises";
import { resolve, relative, dirname } from "node:path";
import { build } from "esbuild";
import ts from "typescript";
import { GENERATOR_ROUTES } from "../../assets/app/core/catalog.js";

// 两个规则定义文件中的顶层表/帮助函数是无外部副作用的构造；仅保留当前注册可达的声明。
function reachableDeclarations(source, file) {
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const declarations = new Map(), owners = new Map(), needed = new Set();
  const isExported = node => node.modifiers?.some(item => item.kind === ts.SyntaxKind.ExportKeyword);
  for (const node of ast.statements) {
    const names = ts.isFunctionDeclaration(node) && node.name ? [node.name.text]
      : ts.isVariableStatement(node) ? node.declarationList.declarations.flatMap(item => ts.isIdentifier(item.name) ? [item.name.text] : []) : [];
    if (names.length) {
      owners.set(node, names);
      for (const name of names) declarations.set(name, node);
    }
  }
  const visit = node => {
    if (ts.isIdentifier(node) && declarations.has(node.text) && !needed.has(declarations.get(node.text))) {
      const declaration = declarations.get(node.text);
      needed.add(declaration);
      ts.forEachChild(declaration, visit);
    }
    ts.forEachChild(node, visit);
  };
  for (const node of ast.statements) {
    if (ts.isImportDeclaration(node)) continue;
    if (!owners.has(node) || isExported(node)) {
      if (owners.has(node)) needed.add(node);
      ts.forEachChild(node, visit);
    }
  }
  let result = source;
  for (const node of [...owners.keys()].reverse()) if (!needed.has(node)) result = result.slice(0, node.getFullStart()) + result.slice(node.end);
  const reduced = ts.createSourceFile(file, result, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const referenced = new Set();
  const collect = node => { if (ts.isIdentifier(node)) referenced.add(node.text); ts.forEachChild(node, collect); };
  for (const node of reduced.statements) if (!ts.isImportDeclaration(node)) collect(node);
  for (const node of [...reduced.statements].reverse()) {
    if (!ts.isImportDeclaration(node) || !node.importClause) continue;
    const clause = node.importClause;
    const names = [...(clause.name ? [clause.name.text] : []), ...(clause.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements.map(item => item.name.text) : [])];
    if (names.length && names.every(name => !referenced.has(name))) result = result.slice(0, node.getFullStart()) + result.slice(node.end);
  }
  return result;
}
async function limited(items, job) {
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(8, items.length) }, async () => {
    while (cursor < items.length) await job(items[cursor++]);
  }));
}
export function localDataPlugin(root) {
  return {
    name: "local-data-slices",
    setup(context) {
      context.onLoad({ filter: /\.js$/ }, async args => {
        if (!args.path.startsWith(resolve(root, "assets"))) return;
        let source = await readFile(args.path, "utf8");
        let used = false;
        source = source.replace(/import\((["'])([^"']+)\1\)/g, (original, quote, specifier) => {
          const path = resolve(dirname(args.path), specifier);
          if (!path.startsWith(resolve(root, "assets/data") + "/")) return original;
          used = true;
          return "loadLocalData(" + JSON.stringify(relative(resolve(root, "assets/data"), path)) + ")";
        });
        if (used) source = 'import { loadLocalData } from ' + JSON.stringify(resolve(root, "assets/app/local-data-loader.js")) + ";\n" + source;
        return { contents: source, loader: "js", resolveDir: dirname(args.path) };
      });
    },
  };
}
export async function buildLocalData(root, paths, targets) {
  await limited(paths, async path => {
    const key = relative(resolve(root, "assets/data"), resolve(root, path));
    await build({
      entryPoints: [resolve(root, path)], outfile: resolve(root, "assets/file-data", key),
      bundle: true, format: "iife", globalName: "IDToolDataSlice", platform: "browser",
      target: targets, minify: true, charset: "utf8", legalComments: "none", logLevel: "silent",
      plugins: [localDataPlugin(root)],
      footer: { js: "(globalThis.IDToolLocalData ??= new Map()).set(" + JSON.stringify(key) + ", IDToolDataSlice);" },
    });
  });
  return paths.map(path => "./assets/file-data/" + relative(resolve(root, "assets/data"), resolve(root, path)));
}
export async function buildTypeGenerators(root, targets) {
  const sources = new Map();
  for (const [file, call] of [["generator-forms.js", "configure"], ["generators.js", "define"]]) {
    const source = await readFile(resolve(root, "assets/app/core", file), "utf8");
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const registrations = ast.statements.filter(node => ts.isExpressionStatement(node) && ts.isCallExpression(node.expression) && node.expression.expression.getText(ast) === call)
      .map(node => ({ start: node.getFullStart(), end: node.end, id: node.expression.arguments[0].text }));
    sources.set(file, { source, registrations });
  }
  await mkdir(resolve(root, "assets/app/generators"), { recursive: true });
  await limited(GENERATOR_ROUTES, async ({ route, typeId, name }) => {
    await build({
      stdin: {
        contents: 'export { generatorFieldIsVisible } from "./core/generator-forms.js"; export { generateNumbers, generatorIsRandomized, getGeneratorDefinition } from "./core/generators.js"; export const typeId = ' + JSON.stringify(typeId) + ";",
        resolveDir: resolve(root, "assets/app"), sourcefile: "type-generator.js",
      },
      outfile: resolve(root, "assets/app/generators", route + ".js"),
      bundle: true, format: "iife", globalName: "IDToolTypeGenerator", platform: "browser",
      target: targets, minify: true, charset: "utf8", legalComments: "none", logLevel: "silent",
      banner: { js: "// @ts-nocheck\n/* 构建生成：仅包含当前号码类型的规则。 */" },
      footer: { js: "(globalThis.IDToolGeneratorRuntimes ??= {})[" + JSON.stringify(typeId) + "] = IDToolTypeGenerator;" },
      plugins: [{
        name: "one-generator",
        setup(context) {
          context.onLoad({ filter: /\/core\/(?:generator-forms|generators)\.js$/ }, args => {
            const { source, registrations } = sources.get(args.path.split("/").at(-1));
            let contents = source;
            for (const item of [...registrations].reverse()) if (item.id !== typeId) contents = contents.slice(0, item.start) + contents.slice(item.end);
            contents = reachableDeclarations(contents, args.path);
            return { contents, loader: "js", resolveDir: dirname(args.path) };
          });
          context.onLoad({ filter: /\/core\/catalog\.js$/ }, () => ({ contents: "export const NUMBER_TYPE_NAMES = new Map([" + JSON.stringify([typeId, name]) + "]);", loader: "js" }));
        },
      }],
    });
  });
  return GENERATOR_ROUTES.map(({ route }) => "./assets/app/generators/" + route + ".js");
}
