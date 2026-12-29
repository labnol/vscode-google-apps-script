const { SOURCE, byCode } = require('apps-script-types-plugin/scopes');
const { findManifest } = require('apps-script-types-plugin/advanced-services');
const insertScope = require('./insert-scope.js');

const COMMAND = 'googleAppsScript.addOAuthScope';

async function addScope(vscode, file, code) {
  const rule = byCode.get(code);
  const manifest = findManifest(file);
  if (!rule || !manifest) return;
  const doc = await vscode.workspace.openTextDocument(manifest);
  let insertion;
  try {
    insertion = insertScope(doc.getText(), rule);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    vscode.window.showErrorMessage('Fix the invalid JSON in appsscript.json before adding an OAuth scope.');
    return;
  }
  if (!insertion) return;
  const dirty = doc.isDirty;
  const edit = new vscode.WorkspaceEdit();
  edit.insert(doc.uri, doc.positionAt(insertion.offset), insertion.text);
  if (!(await vscode.workspace.applyEdit(edit))) {
    vscode.window.showErrorMessage('Could not add the OAuth scope to appsscript.json.');
    return;
  }
  // Do not save unrelated pending changes without the user's consent.
  if (dirty || !(await doc.save())) {
    vscode.window.showInformationMessage('Save appsscript.json to refresh the OAuth scope check.');
  }
}

exports.register = (context, vscode) => {
  const kind = vscode.CodeActionKind.QuickFix;
  const provider = {
    provideCodeActions(document, _range, { diagnostics }) {
      const actions = [];
      for (const diagnostic of diagnostics) {
        const rule = byCode.get(diagnostic.code);
        if (diagnostic.source !== SOURCE || !rule) continue;
        const title = `Add ${rule.label} to appsscript.json`;
        const action = new vscode.CodeAction(title, kind);
        action.diagnostics = [diagnostic];
        action.command = { command: COMMAND, title, arguments: [document.fileName, rule.code] };
        actions.push(action);
      }
      return actions;
    },
  };
  context.subscriptions.push(
    vscode.languages.registerCodeActionsProvider(
      ['javascript', 'javascriptreact', 'typescript', 'typescriptreact'],
      provider,
      { providedCodeActionKinds: [kind] }
    ),
    vscode.commands.registerCommand(COMMAND, (file, code) => addScope(vscode, file, code))
  );
};
