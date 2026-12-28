const path = require('node:path');
const { CODE, STARTER_CODE, SOURCE, suggestedName } = require('apps-script-types-plugin/handlers/diagnostic');
const { findManifest } = require('apps-script-types-plugin/advanced-services');

/** A starter project must expose the new handler from its entry point. */
async function destination(vscode, document, code) {
  if (code === CODE) return document;
  const manifest = findManifest(document.fileName);
  if (!manifest) return;
  try {
    return await vscode.workspace.openTextDocument(path.join(path.dirname(manifest), 'src/index.js'));
  } catch {
    // The entry file may have moved since the warning was reported.
    return;
  }
}

exports.register = (context, vscode) => {
  const kind = vscode.CodeActionKind.QuickFix;
  const provider = {
    async provideCodeActions(document, range, { diagnostics }) {
      const actions = [];
      for (const diagnostic of diagnostics) {
        if (diagnostic.source !== SOURCE || ![CODE, STARTER_CODE].includes(diagnostic.code)) continue;
        const name = document.getText(diagnostic.range);
        if (!/^[$_\p{ID_Start}][$\u200C\u200D\p{ID_Continue}]*$/u.test(name)) continue;
        const suggestion = suggestedName(diagnostic.message);
        if (suggestion) {
          const fix = new vscode.CodeAction(`Change to '${suggestion}'`, kind);
          fix.diagnostics = [diagnostic];
          fix.isPreferred = true;
          fix.edit = new vscode.WorkspaceEdit();
          fix.edit.replace(document.uri, diagnostic.range, suggestion);
          actions.push(fix);
        }

        const target = await destination(vscode, document, diagnostic.code);
        if (!target) continue;
        const prefix = diagnostic.code === STARTER_CODE ? 'export ' : '';
        const action = new vscode.CodeAction(`Create function '${name}'`, kind);
        action.diagnostics = [diagnostic];
        action.edit = new vscode.WorkspaceEdit();
        const end = target.lineAt(target.lineCount - 1).range.end;
        const spacing = end.character === 0 ? '\n' : '\n\n';
        action.edit.insert(
          target.uri,
          end,
          `${spacing}${prefix}function ${name}() {\n  // TODO: Implement ${name}.\n}\n`
        );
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
    )
  );
};
