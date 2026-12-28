const rules = require('./rules.json');

const SOURCE = 'apps-script';
const BASE = 990100;
const byMethod = new Map();
const byCode = new Map();

// The first scope is the quick fix. Any of the alternatives satisfies the check.
// Regenerate the table with node scripts/update-scopes.js.
for (const [index, { scopes, methods }] of rules.entries()) {
  const urls = scopes.map((scope) =>
    scope.startsWith('https://') ? scope : 'https://www.googleapis.com/auth/' + scope
  );
  const rule = { code: BASE + index, label: scopes[0], urls };
  byCode.set(rule.code, rule);
  for (const [owner, names] of Object.entries(methods)) {
    for (const name of names.split(' ')) {
      if (!byMethod.has(name)) byMethod.set(name, new Map());
      byMethod.get(name).set(owner, rule);
    }
  }
}

function explicitScopes(manifest) {
  const scopes = manifest?.oauthScopes;
  return Array.isArray(scopes) && scopes.every((s) => typeof s === 'string') ? new Set(scopes) : undefined;
}

module.exports = { SOURCE, byCode, byMethod, explicitScopes };
