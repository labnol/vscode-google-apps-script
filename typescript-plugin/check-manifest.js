const fs = require('node:fs');
const { findManifest } = require('./advanced-services');
const serviceWarnings = require('./advanced-services/warnings.js');
const scopeWarnings = require('./scopes/warnings.js');

/** How often to look at a manifest when the system cannot watch it, in milliseconds. */
const POLLING_INTERVAL = 2000;

/**
 * Wrap a project's language service so that its diagnostics include the
 * advanced service and OAuth scope warnings, and refresh them when a manifest changes.
 * @param {typeof import('typescript')} ts
 * @param {import('typescript').server.PluginCreateInfo} info
 * @returns {import('typescript').LanguageService}
 */
module.exports = function checkManifest(ts, { project, serverHost, languageService }) {
  const watchers = new Map();
  const refreshWhenChanged = (manifest) => {
    if (watchers.has(manifest)) return;
    watchers.set(
      manifest,
      serverHost.watchFile(manifest, () => project.refreshDiagnostics(), POLLING_INTERVAL)
    );
  };

  return {
    ...languageService,
    getSemanticDiagnostics(fileName) {
      const diagnostics = languageService.getSemanticDiagnostics(fileName);
      const manifest = findManifest(fileName);
      if (!manifest) return diagnostics;
      refreshWhenChanged(manifest);
      const program = languageService.getProgram();
      const file = program?.getSourceFile(fileName);
      if (!file) return diagnostics;
      let config;
      try {
        config = JSON.parse(fs.readFileSync(manifest, 'utf8'));
      } catch {
        // The file can be incomplete while the user is editing it.
        return diagnostics;
      }
      const { enabledAdvancedServices = [], libraries = [] } = config?.dependencies ?? {};
      if (!Array.isArray(enabledAdvancedServices) || !Array.isArray(libraries)) return diagnostics;
      const globals = new Set([...enabledAdvancedServices, ...libraries].map((entry) => entry?.userSymbol));
      const checker = program.getTypeChecker();
      return [
        ...diagnostics,
        ...serviceWarnings(ts, file, checker, globals),
        ...scopeWarnings(ts, file, checker, config),
      ];
    },
    dispose() {
      for (const watcher of watchers.values()) watcher.close();
      languageService.dispose();
    },
  };
};
