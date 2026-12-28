const fs = require('node:fs');

/**
 * The global names a manifest defines, which are its enabled advanced
 * services and its libraries. Undefined when the manifest cannot be read, as
 * happens while it is being edited.
 * @param {string} manifest path of appsscript.json
 * @returns {Set<string> | undefined}
 */
module.exports = function manifestGlobals(manifest) {
  try {
    const { dependencies = {} } = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    const { enabledAdvancedServices = [], libraries = [] } = dependencies;
    return new Set([...enabledAdvancedServices, ...libraries].map((entry) => entry?.userSymbol));
  } catch {
    return undefined;
  }
};
