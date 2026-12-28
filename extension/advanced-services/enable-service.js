/**
 * Add an advanced service to a manifest, the way the Apps Script editor does.
 * A manifest that already enables the service comes back unchanged.
 * @param {string} manifestText content of appsscript.json
 * @param {{ userSymbol: string, version: string, serviceId: string }} service
 * @returns {string} the new content of appsscript.json
 * @throws {SyntaxError} when the manifest is not valid JSON
 */
module.exports = function enableService(manifestText, service) {
  const manifest = JSON.parse(manifestText);
  manifest.dependencies ??= {};
  const services = (manifest.dependencies.enabledAdvancedServices ??= []);
  if (services.some((enabled) => enabled?.userSymbol === service.userSymbol)) return manifestText;

  services.push(service);
  const indent = manifestText.match(/^[ \t]+/m)?.[0] ?? '  ';
  return `${JSON.stringify(manifest, null, indent)}\n`;
};
