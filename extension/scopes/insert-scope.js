const { explicitScopes } = require('apps-script-types-plugin/scopes');

/**
 * Return one insertion inside the top-level oauthScopes array. Keep the rest of the
 * manifest byte-for-byte intact and recheck the scope list before changing it.
 */
module.exports = function insertScope(text, rule) {
  const scopes = explicitScopes(JSON.parse(text));
  if (!scopes || rule.urls.some((url) => scopes.has(url))) return;

  const ts = require('typescript');
  const root = ts.parseJsonText('appsscript.json', text);
  const properties = root.statements[0].expression.properties.filter((p) => p.name.text === 'oauthScopes');
  if (properties.length !== 1) return;
  const array = properties[0].initializer;
  const last = array.elements.at(-1);
  const offset = last ? last.end : array.getStart(root) + 1;
  const whitespace = text.slice(array.getStart(root) + 1, array.elements[0]?.getStart(root) ?? array.end - 1);
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  let separator = last ? ' ' : '';
  if (whitespace.includes('\n')) {
    const indent = whitespace.split('\n').at(-1);
    const step = text.match(/^[ \t]+/m)?.[0] ?? '  ';
    separator = newline + indent + (last ? '' : step);
  }
  return { offset, text: (last ? ',' : '') + separator + JSON.stringify(rule.urls[0]) };
};
