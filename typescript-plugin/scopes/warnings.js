const { SOURCE, byMethod, explicitScopes } = require('./index.js');
const { SERVICES } = require('../advanced-services');

const APIs = new Map(SERVICES.map((service) => [service.serviceId + '_' + service.version, service.userSymbol]));

/** Match the resolved Apps Script declaration, including calls through local aliases. */
function requirement(ts, checker, call, enabled) {
  const access = call.expression;
  if (!ts.isPropertyAccessExpression(access)) return;
  const owners = byMethod.get(access.name.text);
  if (!owners) return;
  const declaration = checker.getResolvedSignature(call)?.declaration;
  if (!declaration || !ts.isMethodSignature(declaration)) return;
  const path = declaration.getSourceFile().fileName;
  const match = path.match(/\/@types\/google-apps-script\/(google-apps-script\.|apis\/)([\w-]+)\.d\.ts$/);
  if (!match) return;
  const [, kind, service] = match;
  const owner = declaration.parent.name?.text;
  const rule = owners.get(service + '.' + owner);
  if (!rule) return;
  // A disabled advanced service already has its own diagnostic. Check its
  // scopes only once the manifest enables the matching API and version.
  if (kind === 'apis/' && !enabled.has(service + ':' + APIs.get(service))) return;
  return { rule, node: access.name, method: owner.replace(/Collection$/, '') + '.' + access.name.text };
}

module.exports = function scopeWarnings(ts, file, checker, manifest) {
  const scopes = explicitScopes(manifest);
  if (!scopes) return [];
  const enabled = new Set(
    (manifest.dependencies?.enabledAdvancedServices ?? []).map(
      (item) => item?.serviceId + '_' + item?.version + ':' + item?.userSymbol
    )
  );
  const missing = new Map();
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const use = requirement(ts, checker, node, enabled);
      if (use && !use.rule.urls.some((url) => scopes.has(url)) && !missing.has(use.rule.code)) {
        missing.set(use.rule.code, use);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);

  // If openById needs full spreadsheet access, don't also suggest
  // spreadsheets.currentonly for a getRange call in the same file.
  const uses = [...missing.values()];
  const suggested = new Set();
  const warnings = [];
  for (const { rule, node, method } of uses) {
    if (
      uses.some(
        (other) => other.rule.urls.length < rule.urls.length && other.rule.urls.every((url) => rule.urls.includes(url))
      )
    )
      continue;
    if (rule.urls.some((url) => suggested.has(url))) continue;
    suggested.add(rule.urls[0]);
    const messageText =
      rule.urls.length === 1
        ? `${method}() requires the ${rule.label} OAuth scope, which is missing from appsscript.json.`
        : `No OAuth scope in appsscript.json covers ${method}(). Add ${rule.label} or another supported scope.`;
    warnings.push({
      file,
      start: node.getStart(file),
      length: node.getWidth(file),
      category: ts.DiagnosticCategory.Warning,
      source: SOURCE,
      code: rule.code,
      messageText,
    });
  }
  return warnings;
};
