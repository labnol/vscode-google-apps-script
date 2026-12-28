const ts = require('typescript');

const BUILDERS = new Set(['withSuccessHandler', 'withFailureHandler', 'withUserObject']);

/** Unwrap only the three methods that return another script runner. */
function isRunner(node) {
  while (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
    if (!BUILDERS.has(node.expression.name.text)) return false;
    node = node.expression.expression;
  }
  if (!ts.isPropertyAccessExpression(node) || node.name.text !== 'run') return false;
  const script = node.expression;
  return (
    ts.isPropertyAccessExpression(script) &&
    script.name.text === 'script' &&
    ts.isIdentifier(script.expression) &&
    script.expression.text === 'google'
  );
}

function argumentsOf(call, base) {
  // A comma in a nested call, array or string is not a parameter separator.
  const children = call.getChildren();
  const list = children.find((child) => child.kind === ts.SyntaxKind.SyntaxList);
  const closing = children.find((child) => child.kind === ts.SyntaxKind.CloseParenToken);
  const text = call.getSourceFile().text;
  let end = closing ? closing.getStart() : call.end;
  if (!closing) while (end < text.length && /\s/.test(text[end])) end++;
  return {
    from: base + call.arguments.pos,
    to: base + end,
    commas: list
      .getChildren()
      .filter((c) => c.kind === ts.SyntaxKind.CommaToken)
      .map((c) => base + c.end),
  };
}

/** Parse inline scripts independently so that incomplete code in one cannot obscure the next. */
function references(html) {
  const refs = [];
  const blocks = /<!--[\s\S]*?(?:-->|$)|<script\b((?:"[^"]*"|'[^']*'|[^'">])*)>([\s\S]*?)(?:<\/script\s*>|$)/gi;
  for (const match of html.matchAll(blocks)) {
    const [, attrs, script] = match;
    if (!script?.includes('google') || /\bsrc\s*=/i.test(attrs)) continue;
    const type = attrs.match(/\btype\s*=\s*["']?([^"'\s;]+)/i)?.[1];
    if (type && !/^(?:module|(?:text|application)\/(?:java|ecma)script)$/i.test(type)) continue;
    const base = match.index + '<script'.length + attrs.length + 1;
    const source = ts.createSourceFile('client.js', script, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    function visit(node) {
      if (ts.isPropertyAccessExpression(node) && isRunner(node.expression)) {
        const name = node.name.text;
        const parent = node.parent;
        const called = ts.isCallExpression(parent) && parent.expression === node;
        if (!BUILDERS.has(name)) {
          refs.push({
            name,
            start: base + node.name.getStart(source),
            end: base + node.name.end,
            args: called ? argumentsOf(parent, base) : undefined,
          });
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  return refs;
}

function warnings(refs, { functions, complete }) {
  const issues = [];
  for (const ref of refs) {
    const { name, args } = ref;
    if (!args || !name) continue;
    if (name.endsWith('_')) {
      issues.push({
        ref,
        message: `'${name}' is private. google.script.run cannot call functions ending in an underscore.`,
      });
    } else if (complete && !functions.has(name)) {
      const suggestion = ts.getSpellingSuggestion(name, functions.keys(), (value) => value);
      const hint = suggestion ? ` Did you mean '${suggestion}'?` : '';
      issues.push({ ref, message: `No public Apps Script function named '${name}' was found.${hint}` });
    }
  }
  return issues;
}

module.exports = { references, warnings };
