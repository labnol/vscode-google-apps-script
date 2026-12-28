const vscode = require('vscode');
const { SOURCE, CODE, SERVICES, findManifest } = require('apps-script-types-plugin/advanced-services');
const enableService = require('./enable-service.js');

const COMMAND = 'googleAppsScript.enableAdvancedService';
const LANGUAGES = ['javascript', 'javascriptreact', 'typescript', 'typescriptreact'];

/** Offer to enable the service behind each warning the TypeScript plugin raised. */
function provideCodeActions(document, _range, context) {
  return context.diagnostics
    .filter((diagnostic) => diagnostic.source === SOURCE && diagnostic.code === CODE)
    .map((diagnostic) => {
      const name = document.getText(diagnostic.range);
      const title = `Enable the ${name} advanced service in appsscript.json`;
      const action = new vscode.CodeAction(title, vscode.CodeActionKind.QuickFix);
      action.diagnostics = [diagnostic];
      action.isPreferred = true;
      action.command = { command: COMMAND, title, arguments: [findManifest(document.fileName), name] };
      return action;
    });
}

/** Save the manifest with the service enabled; the plugin sees the saved file and drops its warning. */
async function enable(manifest, name) {
  const document = await vscode.workspace.openTextDocument(manifest);
  const service = SERVICES.find(({ userSymbol }) => userSymbol === name);
  const everything = new vscode.Range(0, 0, document.lineCount, 0);
  const edit = new vscode.WorkspaceEdit();
  edit.replace(document.uri, everything, enableService(document.getText(), service));
  await vscode.workspace.applyEdit(edit);
  await document.save();
}

/**
 * Register the quick fix for advanced services that the manifest does not enable.
 * @param {import('vscode').ExtensionContext} context
 */
module.exports = function register(context) {
  context.subscriptions.push(
    vscode.languages.registerCodeActionsProvider(
      LANGUAGES,
      { provideCodeActions },
      { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }
    ),
    vscode.commands.registerCommand(COMMAND, enable)
  );
};
