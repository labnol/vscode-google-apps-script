const vscode = require('vscode');
const { SOURCE, CODE, SERVICES, findManifest } = require('apps-script-types-plugin/advanced-services');
const COMMAND = require('./command.js');

/**
 * Offer to enable the service behind each warning the TypeScript plugin raised.
 * @param {import('vscode').TextDocument} document
 * @param {import('vscode').Range} _range
 * @param {import('vscode').CodeActionContext} context
 * @returns {import('vscode').CodeAction[]}
 */
module.exports = function provideQuickFixes(document, _range, context) {
  const manifest = findManifest(document.fileName);
  if (!manifest) return [];

  return context.diagnostics
    .filter((diagnostic) => diagnostic.source === SOURCE && diagnostic.code === CODE)
    .flatMap((diagnostic) => {
      const service = SERVICES.find(({ userSymbol }) => userSymbol === document.getText(diagnostic.range));
      if (!service) return [];

      const title = `Enable the ${service.userSymbol} advanced service in appsscript.json`;
      const action = new vscode.CodeAction(title, vscode.CodeActionKind.QuickFix);
      action.diagnostics = [diagnostic];
      action.command = { command: COMMAND, title, arguments: [manifest, service] };
      return [action];
    });
};
