/**
 * Add an advanced service to a manifest, the way the Apps Script editor does.
 * @param {string} manifestText content of appsscript.json
 * @param {{ userSymbol: string, version: string, serviceId: string }} service
 * @returns {string} the new content of appsscript.json
 */
module.exports = function enableService(manifestText, service) {
  const manifest = JSON.parse(manifestText);
  manifest.dependencies ??= {};
  manifest.dependencies.enabledAdvancedServices ??= [];
  manifest.dependencies.enabledAdvancedServices.push(service);
  return `${JSON.stringify(manifest, null, 2)}\n`;
};
