const { SOURCE, CODE } = require('./diagnostic.js');
const findUses = require('./find-uses.js');
const manifestGlobals = require('./manifest-globals.js');

/**
 * A warning for each advanced service a file uses that its manifest does not
 * enable. The script would fail there with "Drive is not defined".
 * @param {typeof import('typescript')} ts
 * @param {import('typescript').Program | undefined} program
 * @param {string} fileName
 * @param {string} manifest path of the appsscript.json that covers the file
 * @returns {import('typescript').Diagnostic[]}
 */
module.exports = function warnings(ts, program, fileName, manifest) {
  const sourceFile = program?.getSourceFile(fileName);
  const globals = manifestGlobals(manifest);
  if (!sourceFile || !globals) return [];

  return findUses(ts, sourceFile, program.getTypeChecker())
    .filter((use) => !globals.has(use.text))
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
