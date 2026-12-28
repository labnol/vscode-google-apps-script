const fs = require('node:fs');

/**
 * The names of the advanced services a manifest enables, or undefined when
 * the manifest cannot be read, as happens while it is being edited.
 * @param {string} manifest path of appsscript.json
 * @returns {Set<string> | undefined}
 */
module.exports = function enabledServices(manifest) {
  try {
    const { dependencies } = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    return new Set((dependencies?.enabledAdvancedServices ?? []).map((service) => service.userSymbol));
  } catch {
    return undefined;
  }
};
