const vscode = require('vscode');
const enableService = require('./enable-service.js');

/**
 * Enable a service in a manifest and save it. The TypeScript plugin watches
 * the saved file and drops its warning.
 * @param {string} manifest path of appsscript.json
 * @param {{ userSymbol: string, version: string, serviceId: string }} service
 */
module.exports = async function enableInManifest(manifest, service) {
  const document = await vscode.workspace.openTextDocument(manifest);
  let text;
  try {
    text = enableService(document.getText(), service);
  } catch {
    vscode.window.showErrorMessage('appsscript.json is not valid JSON. Fix it, then enable the service again.');
    return;
  }
  const edit = new vscode.WorkspaceEdit();
  edit.replace(document.uri, new vscode.Range(0, 0, document.lineCount, 0), text);
  await vscode.workspace.applyEdit(edit);
  await document.save();
};
