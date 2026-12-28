const vscode = require('vscode');
const COMMAND = require('./command.js');
const enableInManifest = require('./enable-in-manifest.js');
const provideQuickFixes = require('./provide-quick-fixes.js');

const LANGUAGES = ['javascript', 'javascriptreact', 'typescript', 'typescriptreact'];

/**
 * Register the quick fix for advanced services that the manifest does not enable.
 * @param {import('vscode').ExtensionContext} context
 */
module.exports = function register(context) {
  context.subscriptions.push(
    vscode.languages.registerCodeActionsProvider(
      LANGUAGES,
      { provideCodeActions: provideQuickFixes },
      { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }
    ),
    vscode.commands.registerCommand(COMMAND, enableInManifest)
  );
};
