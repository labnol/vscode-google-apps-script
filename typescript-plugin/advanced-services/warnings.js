const { SOURCE, CODE } = require('./diagnostic.js');
const findUses = require('./find-uses.js');

/**
 * A warning for each advanced service a file uses that its manifest does not
 * enable. The script would fail there with "Drive is not defined".
 * @param {typeof import('typescript')} ts
 * @param {import('typescript').SourceFile} sourceFile
 * @param {import('typescript').TypeChecker} checker
 * @param {Set<string>} globals
 * @returns {import('typescript').Diagnostic[]}
 */
module.exports = function warnings(ts, sourceFile, checker, globals) {
  return findUses(ts, sourceFile, checker)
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
