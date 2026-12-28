const findManifest = require('./find-manifest.js');
const warnings = require('./warnings.js');

/** How often to look at a manifest when the system cannot watch it, in milliseconds. */
const POLLING_INTERVAL = 2000;

/**
 * Wrap a project's language service so that its diagnostics include the
 * advanced-service warnings, and refresh them when a manifest changes.
 * @param {typeof import('typescript')} ts
 * @param {import('typescript').server.PluginCreateInfo} info
 * @returns {import('typescript').LanguageService}
 */
module.exports = function checkAdvancedServices(ts, { project, serverHost, languageService }) {
  const watchers = new Map();
  const refreshWhenChanged = (manifest) => {
    if (watchers.has(manifest)) return;
    watchers.set(manifest, serverHost.watchFile(manifest, () => project.refreshDiagnostics(), POLLING_INTERVAL));
  };

  return {
    ...languageService,
    getSemanticDiagnostics(fileName) {
      const diagnostics = languageService.getSemanticDiagnostics(fileName);
      const manifest = findManifest(fileName);
      if (!manifest) return diagnostics;
      refreshWhenChanged(manifest);
      return [...diagnostics, ...warnings(ts, languageService.getProgram(), fileName, manifest)];
    },
    dispose() {
      for (const watcher of watchers.values()) watcher.close();
      languageService.dispose();
    },
  };
};
