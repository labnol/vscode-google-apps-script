const { SOURCE, CODE } = require('./diagnostic.js');
const enabledServices = require('./enabled-services.js');
const findManifest = require('./find-manifest.js');
const findUses = require('./find-uses.js');

/**
 * Adds a warning for each advanced service a file uses that its manifest does
 * not enable. The script would fail there with "Drive is not defined".
 * @param {typeof import('typescript')} ts
 * @param {import('typescript').server.PluginCreateInfo} info
 * @returns {import('typescript').LanguageService}
 */
module.exports = function checkAdvancedServices(ts, { project, serverHost, languageService }) {
  const watched = new Set();
  const refreshWhenChanged = (manifest) => {
    if (watched.has(manifest)) return;
    watched.add(manifest);
    serverHost.watchFile(manifest, () => project.refreshDiagnostics());
  };

  const warnings = (fileName) => {
    const manifest = findManifest(fileName);
    const program = languageService.getProgram();
    const sourceFile = program?.getSourceFile(fileName);
    if (!manifest || !sourceFile) return [];
    refreshWhenChanged(manifest);

    const enabled = enabledServices(manifest);
    if (!enabled) return [];
    return findUses(ts, sourceFile, program.getTypeChecker())
      .filter((use) => !enabled.has(use.text))
      .map((use) => ({
        file: sourceFile,
        start: use.getStart(sourceFile),
        length: use.getWidth(sourceFile),
        category: ts.DiagnosticCategory.Warning,
        source: SOURCE,
        code: CODE,
        messageText: `${use.text} is an advanced service that appsscript.json does not enable, so this fails when the script runs.`,
      }));
  };

  return {
    ...languageService,
    getSemanticDiagnostics: (fileName) => [...languageService.getSemanticDiagnostics(fileName), ...warnings(fileName)],
  };
};
