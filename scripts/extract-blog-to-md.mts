#!/usr/bin/env bun
/**
 * Hybrid AST extractor: converts a Charterm TSX blog article into Markdown + directive blocks.
 * Usage:
 *   bun run scripts/extract-blog-to-md.mts <input.tsx> <output.md> [--widgets id1,id2]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

type Env = Map<string, unknown>;

function unwrapExpr(node: ts.Expression): ts.Expression {
  let cur = node;
  while (
    ts.isAsExpression(cur) ||
    ts.isSatisfiesExpression(cur) ||
    ts.isParenthesizedExpression(cur) ||
    ts.isNonNullExpression(cur)
  ) {
    cur = cur.expression;
  }
  return cur;
}

function evalConst(node: ts.Expression, env: Env): unknown {
  const e = unwrapExpr(node);
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text;
  if (
    ts.isTaggedTemplateExpression(e) &&
    e.tag.getText() === "String.raw" &&
    ts.isNoSubstitutionTemplateLiteral(e.template)
  ) {
    return e.template.rawText ?? e.template.text;
  }
  if (ts.isNumericLiteral(e)) return Number(e.text);
  if (e.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (e.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (e.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isIdentifier(e)) {
    if (env.has(e.text)) return env.get(e.text);
    return { __ident: e.text };
  }
  if (ts.isArrayLiteralExpression(e)) {
    return e.elements.map((el) =>
      ts.isExpression(el) ? evalConst(el, env) : undefined,
    );
  }
  if (ts.isObjectLiteralExpression(e)) {
    const obj: Record<string, unknown> = {};
    for (const prop of e.properties) {
      if (!ts.isPropertyAssignment(prop)) continue;
      const key = ts.isIdentifier(prop.name)
        ? prop.name.text
        : ts.isStringLiteral(prop.name)
          ? prop.name.text
          : prop.name.getText();
      obj[key] = evalConst(prop.initializer, env);
    }
    return obj;
  }
  return undefined;
}

function collectTopLevelConsts(sf: ts.SourceFile): Env {
  const env: Env = new Map();
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && decl.initializer) {
        const val = evalConst(decl.initializer, env);
        if (val !== undefined) env.set(decl.name.text, val);
      }
    }
  }
  return env;
}

function collectFunctionConsts(fn: ts.FunctionDeclaration, env: Env): void {
  if (!fn.body) return;
  for (const stmt of fn.body.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && decl.initializer) {
        const val = evalConst(decl.initializer, env);
        if (typeof val === "string" || typeof val === "number" || Array.isArray(val)) {
          env.set(decl.name.text, val);
        }
      }
    }
  }
}

function getTagName(node: ts.JsxElement | ts.JsxSelfClosingElement): string {
  return ts.isJsxElement(node)
    ? node.openingElement.tagName.getText()
    : node.tagName.getText();
}

function getAttrs(
  node: ts.JsxElement | ts.JsxSelfClosingElement,
  env: Env,
): Record<string, unknown> {
  const attrList = ts.isJsxElement(node)
    ? node.openingElement.attributes.properties
    : node.attributes.properties;
  const out: Record<string, unknown> = {};
  for (const prop of attrList) {
    if (!ts.isJsxAttribute(prop)) continue;
    const key = prop.name.getText();
    if (!prop.initializer) {
      out[key] = true;
    } else if (ts.isStringLiteral(prop.initializer)) {
      out[key] = prop.initializer.text;
    } else if (ts.isJsxExpression(prop.initializer) && prop.initializer.expression) {
      out[key] = evalConst(prop.initializer.expression, env);
    }
  }
  return out;
}

function identName(val: unknown): string | undefined {
  if (typeof val === "string") return val;
  if (val && typeof val === "object" && "__ident" in val) {
    return String((val as { __ident: string }).__ident);
  }
  return undefined;
}

function cleanJsxText(raw: string): string {
  return raw.replace(/\s+/g, " ");
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

function renderInline(nodes: readonly ts.JsxChild[], env: Env): string {
  let out = "";
  for (const ch of nodes) {
    if (ts.isJsxText(ch)) {
      out += decodeHtmlEntities(cleanJsxText(ch.text));
    } else if (ts.isJsxExpression(ch) && ch.expression) {
      const val = evalConst(ch.expression, env);
      if (typeof val === "string" || typeof val === "number") {
        out += String(val);
      }
    } else if (ts.isJsxElement(ch)) {
      const tag = getTagName(ch);
      const inner = renderInline(ch.children, env).trim();
      if (tag === "strong" || tag === "b") out += `**${inner}**`;
      else if (tag === "em" || tag === "i") out += `*${inner}*`;
      else if (tag === "code") out += `\`${inner}\``;
      else if (tag === "a") {
        const href = String(getAttrs(ch, env).href ?? "#");
        out += `[${inner}](${href})`;
      } else if (tag === "li") {
        out += `\n- ${inner}`;
      } else if (tag === "ul") {
        const items = ch.children.filter(
          (n): n is ts.JsxElement => ts.isJsxElement(n) && getTagName(n) === "li",
        );
        out +=
          "\n\n" +
          items
            .map((li) => `- ${renderInline(li.children, env).trim()}`)
            .join("\n");
      } else if (tag === "ol") {
        const items = ch.children.filter(
          (n): n is ts.JsxElement => ts.isJsxElement(n) && getTagName(n) === "li",
        );
        out +=
          "\n\n" +
          items
            .map((li, i) => `${i + 1}. ${renderInline(li.children, env).trim()}`)
            .join("\n");
      } else {
        out += inner;
      }
    }
  }
  return out
    .replace(/\s+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function hasInteractiveHandler(node: ts.Node): boolean {
  let found = false;
  const visit = (n: ts.Node) => {
    if (found) return;
    if (ts.isJsxAttribute(n)) {
      const name = n.name.getText();
      if (name === "onClick" || name === "onChange" || name === "onInput") {
        found = true;
        return;
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return found;
}

function findFirstCellProp(cell: ts.JsxElement, param: string): string | null {
  let found: string | null = null;
  const visit = (n: ts.Node) => {
    if (found) return;
    if (ts.isJsxAttribute(n)) return;
    if (
      ts.isPropertyAccessExpression(n) &&
      ts.isIdentifier(n.expression) &&
      n.expression.text === param
    ) {
      found = n.name.text;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(cell);
  return found;
}

function findMapArrayName(
  node: ts.Node,
): { name: string; cellProps: string[]; propNames: string[] } | null {
  let result: { name: string; cellProps: string[]; propNames: string[] } | null = null;
  const visit = (n: ts.Node) => {
    if (result) return;
    if (
      ts.isCallExpression(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      n.expression.name.text === "map" &&
      ts.isIdentifier(n.expression.expression)
    ) {
      const name = n.expression.expression.text;
      const propNames: string[] = [];
      const cellProps: string[] = [];
      const cb = n.arguments[0];
      if (cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb))) {
        const param = cb.parameters[0]?.name.getText();
        const scan = (sub: ts.Node) => {
          if (param && ts.isJsxElement(sub) && getTagName(sub) === "Table.Cell") {
            const p = findFirstCellProp(sub, param);
            if (p) cellProps.push(p);
            return;
          }
          if (
            param &&
            ts.isPropertyAccessExpression(sub) &&
            ts.isIdentifier(sub.expression) &&
            sub.expression.text === param
          ) {
            if (!propNames.includes(sub.name.text)) propNames.push(sub.name.text);
          }
          ts.forEachChild(sub, scan);
        };
        scan(cb.body);
      }
      result = { name, cellProps, propNames };
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return result;
}

function findHeaderTexts(tableNode: ts.JsxElement): string[] {
  const heads: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isJsxElement(n) && getTagName(n) === "Table.Head") {
      heads.push(renderInline(n.children, new Map()));
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(tableNode);
  return heads;
}

function escapeMdCell(val: unknown): string {
  return String(val ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\n+/g, " ")
    .trim();
}

function emitTableMarkdown(node: ts.JsxElement, env: Env): string | null {
  const heads = findHeaderTexts(node);
  const mapInfo = findMapArrayName(node);
  if (!heads.length || !mapInfo) return null;
  const rows = env.get(mapInfo.name);
  if (!Array.isArray(rows) || rows.length === 0) return null;

  const keys =
    mapInfo.cellProps.length === heads.length
      ? mapInfo.cellProps
      : mapInfo.propNames.slice(0, heads.length);
  if (keys.length < heads.length) return null;

  const lines = [
    `| ${heads.map(escapeMdCell).join(" | ")} |`,
    `| ${heads.map(() => "---").join(" | ")} |`,
  ];
  for (const r of rows as Record<string, unknown>[]) {
    lines.push(`| ${keys.map((k) => escapeMdCell(r[k])).join(" | ")} |`);
  }
  return lines.join("\n");
}

function containsTag(node: ts.Node, target: string): boolean {
  let found = false;
  const visit = (n: ts.Node) => {
    if (found) return;
    if ((ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) && getTagName(n) === target) {
      found = true;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return found;
}

function formatAttr(key: string, val: unknown): string {
  const s = identName(val);
  if (!s) return "";
  return `${key}="${s.replace(/"/g, '\\"')}"`;
}

function convertArticleBlock(
  node: ts.JsxElement | ts.JsxSelfClosingElement,
  env: Env,
  sf: ts.SourceFile,
  widgetQueue: string[],
  warnings: string[],
): string | null {
  const tag = getTagName(node);
  const attrs = getAttrs(node, env);

  if (tag === "ArticleEpigraph") {
    const attrStr = [
      formatAttr("kicker", attrs.kicker),
      formatAttr("icon", attrs.icon),
      formatAttr("themeColor", attrs.themeColor),
      formatAttr("author", attrs.author),
      formatAttr("date", attrs.date),
    ]
      .filter(Boolean)
      .join(" ");
    const quote = typeof attrs.quote === "string" ? attrs.quote : "";
    return `\`\`\`epigraph ${attrStr}\n${quote}\n\`\`\``;
  }

  if (tag === "ArticleParagraph" && ts.isJsxElement(node)) {
    return renderInline(node.children, env);
  }

  if (tag === "ArticleSubheading") {
    const badge = typeof attrs.badge === "string" ? `${attrs.badge} ` : "";
    const title = typeof attrs.title === "string" ? attrs.title : "";
    return `### ${badge}${title}`;
  }

  if (tag === "ArticleKeyFacts") {
    const items = attrs.items;
    if (Array.isArray(items)) {
      return `\`\`\`keyfacts\n${JSON.stringify(items, null, 2)}\n\`\`\``;
    }
    return null;
  }

  if (tag === "ArticleSpecGrid" && Array.isArray(attrs.items)) {
    return `\`\`\`spec-grid\n${JSON.stringify({ title: attrs.title, columns: attrs.columns, items: attrs.items }, null, 2)}\n\`\`\``;
  }

  if (tag === "ArticleStepTimeline" && Array.isArray(attrs.items)) {
    return `\`\`\`step-timeline\n${JSON.stringify({ title: attrs.title, items: attrs.items }, null, 2)}\n\`\`\``;
  }

  if (tag === "ArticleMetricBars" && Array.isArray(attrs.items)) {
    return `\`\`\`metric-bars\n${JSON.stringify({ title: attrs.title, subtitle: attrs.subtitle, items: attrs.items }, null, 2)}\n\`\`\``;
  }

  if (tag === "ArticleComparisonSplit" && attrs.left && attrs.right) {
    return `\`\`\`comparison-split\n${JSON.stringify({ left: attrs.left, right: attrs.right }, null, 2)}\n\`\`\``;
  }

  if (tag === "ArticleCallout" && ts.isJsxElement(node)) {
    const attrStr = [
      formatAttr("variant", attrs.variant),
      formatAttr("title", attrs.title),
      formatAttr("icon", attrs.icon),
    ]
      .filter(Boolean)
      .join(" ");
    const body = renderInline(node.children, env);
    return `\`\`\`callout ${attrStr}\n${body}\n\`\`\``;
  }

  if (tag === "ArticleQuote") {
    const ctx = formatAttr("context", attrs.context);
    const quote = typeof attrs.quote === "string" ? attrs.quote : "";
    return `\`\`\`quote${ctx ? ` ${ctx}` : ""}\n${quote}\n\`\`\``;
  }

  if (tag === "ul" && ts.isJsxElement(node)) {
    const items = node.children.filter(
      (n): n is ts.JsxElement => ts.isJsxElement(n) && getTagName(n) === "li",
    );
    if (items.length > 0) {
      return items.map((li) => `- ${renderInline(li.children, env)}`).join("\n");
    }
  }

  if (tag === "ol" && ts.isJsxElement(node)) {
    const items = node.children.filter(
      (n): n is ts.JsxElement => ts.isJsxElement(n) && getTagName(n) === "li",
    );
    if (items.length > 0) {
      return items.map((li, i) => `${i + 1}. ${renderInline(li.children, env)}`).join("\n");
    }
  }

  if (tag === "Table" && ts.isJsxElement(node)) {
    return emitTableMarkdown(node, env);
  }

  if (tag === "ArticleDivider") {
    return `\`\`\`divider\n\`\`\``;
  }

  if (tag === "ArticleList" && ts.isJsxElement(node)) {
    const ordered = Boolean(attrs.ordered);
    const items = node.children.filter(
      (n): n is ts.JsxElement => ts.isJsxElement(n) && getTagName(n) === "li",
    );
    if (items.length > 0) {
      return items
        .map((li, i) => `${ordered ? `${i + 1}.` : "-"} ${renderInline(li.children, env)}`)
        .join("\n");
    }
  }

  if (tag === "ArticleCodeBlock") {
    const attrStr = [
      formatAttr("title", attrs.title),
      formatAttr("language", attrs.language),
    ]
      .filter(Boolean)
      .join(" ");
    const code = typeof attrs.code === "string" ? attrs.code : "";
    return `\`\`\`code${attrStr ? ` ${attrStr}` : ""}\n${code}\n\`\`\``;
  }

  if (tag === "MermaidDiagram") {
    const attrStr = [
      formatAttr("title", attrs.title),
      formatAttr("description", attrs.description),
    ]
      .filter(Boolean)
      .join(" ");
    const chart = typeof attrs.chart === "string" ? attrs.chart : "";
    return `\`\`\`mermaid${attrStr ? ` ${attrStr}` : ""}\n${chart}\n\`\`\``;
  }

  if (tag === "LatexMath") {
    const attrStr = [
      formatAttr("title", attrs.title),
      formatAttr("description", attrs.description),
    ]
      .filter(Boolean)
      .join(" ");
    const math = typeof attrs.math === "string" ? attrs.math : "";
    return `\`\`\`math${attrStr ? ` ${attrStr}` : ""}\n${math}\n\`\`\``;
  }

  if (tag === "ArticleImage") {
    const attrStr = [
      formatAttr("src", attrs.src),
      formatAttr("alt", attrs.alt),
      formatAttr("caption", attrs.caption),
    ]
      .filter(Boolean)
      .join(" ");
    return `\`\`\`image ${attrStr}\n\`\`\``;
  }

  if (tag === "ArticleCard" && ts.isJsxElement(node)) {
    if (hasInteractiveHandler(node)) {
      const id =
        widgetQueue.shift() ??
        `widget-line-${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
      warnings.push(`Extracted interactive widget marker: ${id}`);
      return `\`\`\`widget id="${id}"\n\`\`\``;
    }
    if (containsTag(node, "Table")) {
      return emitTableMarkdown(node, env);
    }
    if (containsTag(node, "Progress")) {
      const mapInfo = findMapArrayName(node);
      const data = mapInfo ? env.get(mapInfo.name) : undefined;
      if (Array.isArray(data)) {
        const items = (data as Record<string, unknown>[]).map((row) => ({
          label: String(row.group ?? row.label ?? ""),
          note: row.note ? String(row.note) : undefined,
          value: Number(row.pct ?? row.value ?? 0),
          valueLabel: `${row.pct ?? row.value ?? 0} %`,
          color: Number(row.pct ?? row.value ?? 0) >= 35 ? "destructive" : "warning",
        }));
        const rawText = node.getText(sf);
        const eyebrowMatch = rawText.match(/tracking-\[0\.14em\][^>]*>\s*([^<]+?)\s*</);
        const titleMatch = rawText.match(/<h4[^>]*>\s*([^<]+?)\s*</);
        const maxVal = Math.max(...items.map((i) => i.value), 1);
        return `\`\`\`bars\n${JSON.stringify(
          {
            eyebrow: eyebrowMatch?.[1]?.trim(),
            title: titleMatch?.[1]?.trim(),
            max: maxVal,
            items,
          },
          null,
          2,
        )}\n\`\`\``;
      }
    }
    if (containsTag(node, "ol") || containsTag(node, "ul")) {
      const variant = attrs.variant === "red" ? "danger" : "info";
      const headerText = node.children
        .filter((c): c is ts.JsxElement => ts.isJsxElement(c) && getTagName(c) === "div")
        .map((d) => renderInline(d.children, env))
        .join(" ")
        .trim();
      const listNodes = node.children.filter(
        (c): c is ts.JsxElement =>
          ts.isJsxElement(c) && (getTagName(c) === "ol" || getTagName(c) === "ul"),
      );
      const listMd = listNodes.map((l) => renderInline([l], env).trim()).join("\n\n");
      return `\`\`\`callout variant="${variant}" title="${headerText.replace(/"/g, '\\"')}" icon="AlertTriangleIcon"\n${listMd}\n\`\`\``;
    }

    // Unwrap prose-only ArticleCards cleanly so no text is dropped.
    const childBlocks: string[] = [];
    let allConverted = true;
    for (const ch of node.children) {
      if (ts.isJsxText(ch) && !ch.text.trim()) continue;
      if (ts.isJsxElement(ch) || ts.isJsxSelfClosingElement(ch)) {
        const sub = convertArticleBlock(ch, env, sf, widgetQueue, warnings);
        if (sub) childBlocks.push(sub);
        else allConverted = false;
      } else {
        allConverted = false;
      }
    }
    if (allConverted && childBlocks.length > 0) {
      return childBlocks.join("\n\n");
    }
  }

  if (tag === "div" && ts.isJsxElement(node)) {
    if (hasInteractiveHandler(node)) {
      const id =
        widgetQueue.shift() ??
        `widget-line-${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
      warnings.push(`Extracted interactive widget marker: ${id}`);
      return `\`\`\`widget id="${id}"\n\`\`\``;
    }

    const pillarChildren = node.children.filter(
      (c): c is ts.JsxElement =>
        ts.isJsxElement(c) && getTagName(c) === "ArticlePillarCard",
    );
    if (pillarChildren.length > 0) {
      const pillars = pillarChildren.map((p) => {
        const pa = getAttrs(p, env);
        return {
          pillarNumber: pa.pillarNumber,
          title: pa.title,
          badgeColor: pa.badgeColor ?? "blue",
          body: renderInline(p.children, env),
        };
      });
      return `\`\`\`pillars\n${JSON.stringify(pillars, null, 2)}\n\`\`\``;
    }

    if (containsTag(node, "ArticlePillarCard")) {
      const mapInfo = findMapArrayName(node);
      const data = mapInfo ? env.get(mapInfo.name) : undefined;
      if (Array.isArray(data) && data.length > 0) {
        const pillars = (data as Record<string, unknown>[]).map((r, i) => ({
          pillarNumber: r.num ?? r.pillarNumber ?? i + 1,
          title: String(r.title ?? ""),
          badgeColor: identName(r.badgeColor) ?? "blue",
          body: String(r.body ?? r.detail ?? r.description ?? r.summary ?? ""),
        }));
        return `\`\`\`pillars\n${JSON.stringify(pillars, null, 2)}\n\`\`\``;
      }
    }

    const hasOnlyDirectBlocks = node.children.every((ch) => {
      if (ts.isJsxText(ch)) return !ch.text.trim();
      if (ts.isJsxElement(ch) || ts.isJsxSelfClosingElement(ch)) {
        const t = getTagName(ch);
        return (
          t === "LatexMath" ||
          t === "MermaidDiagram" ||
          t === "ArticleImage" ||
          t.endsWith("Chart") ||
          t.endsWith("Simulator") ||
          t.endsWith("Lab")
        );
      }
      return false;
    });
    if (hasOnlyDirectBlocks) {
      const subs: string[] = [];
      for (const ch of node.children) {
        if (ts.isJsxElement(ch) || ts.isJsxSelfClosingElement(ch)) {
          const s = convertArticleBlock(ch, env, sf, widgetQueue, warnings);
          if (s) subs.push(s);
        }
      }
      if (subs.length > 0) return subs.join("\n\n");
    }

    // Unwrap plain vertical prose wrappers (<div className="space-y-*">) or single-table overflow wrappers.
    const cls = String(getAttrs(node, env).className ?? "");
    if (cls.includes("overflow-x-auto") && containsTag(node, "Table")) {
      const tbl = emitTableMarkdown(node, env);
      if (tbl) return tbl;
    }
    if (!cls.includes("grid") && !cls.includes("border") && cls.includes("space-y-")) {
      const subs: string[] = [];
      let allOk = true;
      for (const ch of node.children) {
        if (ts.isJsxText(ch) && !ch.text.trim()) continue;
        if (ts.isJsxElement(ch) || ts.isJsxSelfClosingElement(ch)) {
          const s = convertArticleBlock(ch, env, sf, widgetQueue, warnings);
          if (s) subs.push(s);
          else allOk = false;
        }
      }
      if (allOk && subs.length > 0) return subs.join("\n\n");
    }

    const mapInfo = findMapArrayName(node);
    const data = mapInfo ? env.get(mapInfo.name) : undefined;
    if (Array.isArray(data) && data.length > 0) {
      const first = data[0] as Record<string, unknown>;
      if ("value" in first && "label" in first) {
        return `\`\`\`keyfacts\n${JSON.stringify(data, null, 2)}\n\`\`\``;
      }
      if ("tier" in first && "who" in first) {
        const items = (data as Record<string, unknown>[]).map((r) => ({
          tier: String(r.tier),
          badge: String(r.badge ?? ""),
          badgeVariant: r.badgeVariant ? String(r.badgeVariant) : undefined,
          title: String(r.who ?? ""),
          subtitle: r.shield ? String(r.shield) : undefined,
          summary: String(r.summary ?? ""),
          footer: r.reality ? String(r.reality) : undefined,
        }));
        return `\`\`\`tier-cards\n${JSON.stringify(items, null, 2)}\n\`\`\``;
      }
      if ("tag" in first && "title" in first && "detail" in first) {
        const items = (data as Record<string, unknown>[]).map((r) => ({
          tag: String(r.tag),
          title: String(r.title),
          detail: String(r.detail),
        }));
        return `\`\`\`numbered-cards\n${JSON.stringify(items, null, 2)}\n\`\`\``;
      }
    }
  }

  if (tag.endsWith("Chart") || tag.endsWith("Simulator") || tag.endsWith("Lab")) {
    return `\`\`\`widget id="${tag}"\n\`\`\``;
  }

  const line = sf.getLineAndCharacterOfPosition(node.getStart()).line + 1;
  warnings.push(`Skipped unhandled <${tag}> at line ${line}`);
  return null;
}

function findBlogShell(sf: ts.SourceFile): ts.JsxElement | null {
  let found: ts.JsxElement | null = null;
  const visit = (n: ts.Node) => {
    if (found) return;
    if (ts.isJsxElement(n) && getTagName(n) === "BlogArticleShell") {
      found = n;
      return;
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
}

function escapeYaml(s: string): string {
  return JSON.stringify(s);
}

// --- CLI ---
const args = process.argv.slice(2);
const inputPath = args[0];
const outputPath = args[1];
const widgetFlagIdx = args.indexOf("--widgets");
const widgetQueue =
  widgetFlagIdx !== -1 && args[widgetFlagIdx + 1]
    ? args[widgetFlagIdx + 1].split(",").map((s) => s.trim()).filter(Boolean)
    : [];

if (!inputPath || !outputPath) {
  console.error(
    "Usage: bun run scripts/extract-blog-to-md.mts <input.tsx> <output.md> [--widgets id1,id2]",
  );
  process.exit(1);
}

const sourceText = readFileSync(inputPath, "utf8");
const sf = ts.createSourceFile(
  inputPath,
  sourceText,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);

const env = collectTopLevelConsts(sf);
for (const stmt of sf.statements) {
  if (ts.isFunctionDeclaration(stmt)) collectFunctionConsts(stmt, env);
}

const shell = findBlogShell(sf);
if (!shell) {
  console.error("Error: <BlogArticleShell> not found in", inputPath);
  process.exit(1);
}

const shellAttrs = getAttrs(shell, env);
const rawSections = Array.isArray(shellAttrs.sections)
  ? (shellAttrs.sections as Array<Record<string, unknown>>)
  : [];

const fmLines = ["---"];
if (typeof shellAttrs.themeColor === "string") {
  fmLines.push(`themeColor: ${escapeYaml(shellAttrs.themeColor)}`);
}
if (typeof shellAttrs.topicLabel === "string") {
  fmLines.push(`topicLabel: ${escapeYaml(shellAttrs.topicLabel)}`);
}
if (typeof shellAttrs.readTime === "string") {
  fmLines.push(`readTime: ${escapeYaml(shellAttrs.readTime)}`);
}
if (rawSections.length > 0) {
  fmLines.push("sections:");
  for (const s of rawSections) {
    fmLines.push(`  - id: ${escapeYaml(String(s.id ?? ""))}`);
    fmLines.push(`    label: ${escapeYaml(String(s.label ?? ""))}`);
    const icon = identName(s.icon);
    if (icon) fmLines.push(`    icon: ${escapeYaml(icon)}`);
    if (typeof s.cat === "string") fmLines.push(`    cat: ${escapeYaml(s.cat)}`);
  }
}
fmLines.push("---");

const chunks: string[] = [fmLines.join("\n")];
const warnings: string[] = [];

for (const child of shell.children) {
  if (ts.isJsxElement(child) && getTagName(child) === "ArticleSection") {
    const sa = getAttrs(child, env);
    const metaAttrs = [
      formatAttr("id", sa.id),
      formatAttr("icon", sa.icon),
      formatAttr("subtitle", sa.subtitle),
    ]
      .filter(Boolean)
      .join(" ");
    chunks.push(`<!-- section: ${metaAttrs} -->\n## ${String(sa.title ?? "")}`);

    for (const inner of child.children) {
      if (ts.isJsxElement(inner) || ts.isJsxSelfClosingElement(inner)) {
        const block = convertArticleBlock(inner, env, sf, widgetQueue, warnings);
        if (block) chunks.push(block);
      }
    }
  } else if (ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child)) {
    const block = convertArticleBlock(child, env, sf, widgetQueue, warnings);
    if (block) chunks.push(block);
  }
}

mkdirSync(path.dirname(outputPath), { recursive: true });
writeFileSync(outputPath, `${chunks.join("\n\n")}\n`, "utf8");

console.log(`Extracted: ${inputPath} -> ${outputPath}`);
console.log(
  `Lines: ${sourceText.split("\n").length} TSX -> ${chunks.join("\n\n").split("\n").length} MD`,
);
if (warnings.length > 0) {
  console.log("Notes:");
  for (const w of warnings) console.log("  -", w);
}
