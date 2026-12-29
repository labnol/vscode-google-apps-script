const PAGES = {
  openEditor: 'edit',
  openExecutions: 'executions',
  openTriggers: 'triggers',
  openProjectSettings: 'settings',
};

/** Prefer the closest enclosing project, including in a multi-root workspace. */
async function chooseProject({ workspace, window }) {
  const configs = await workspace.findFiles('**/.clasp.json', '**/{node_modules,.git}/**');
  if (!configs.length) {
    window.showWarningMessage('Open a folder containing a .clasp.json file with your script ID.');
    return;
  }
  if (configs.length === 1) return configs[0];

  const active = window.activeTextEditor?.document.uri;
  if (active) {
    const matches = configs.filter(
      (uri) =>
        uri.scheme === active.scheme &&
        uri.authority === active.authority &&
        active.path.startsWith(uri.path.slice(0, -'.clasp.json'.length))
    );
    if (matches.length) return matches.sort((a, b) => b.path.length - a.path.length)[0];
  }

  const items = configs.map((uri) => ({ label: workspace.asRelativePath(uri, true), uri }));
  const choice = await window.showQuickPick(items, { placeHolder: 'Choose an Apps Script project' });
  return choice?.uri;
}

/** Read the current editor contents so an unsaved change to scriptId takes effect too. */
async function readScriptId({ workspace, window }, uri) {
  const file = workspace.asRelativePath(uri, true);
  let document;
  try {
    document = await workspace.openTextDocument(uri);
  } catch {
    window.showErrorMessage(`Could not read ${file}.`);
    return;
  }
  let config;
  try {
    config = JSON.parse(document.getText());
  } catch {
    window.showErrorMessage(`Fix the invalid JSON in ${file} and try again.`);
    return;
  }
  const id = typeof config?.scriptId === 'string' && config.scriptId.trim();
  if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) {
    window.showErrorMessage(`Set a valid scriptId in ${file}. Copy the script ID from Project Settings.`);
    return;
  }
  return id;
}

/**
 * @param {import('vscode').ExtensionContext} context
 * @param {typeof import('vscode')} vscode
 */
exports.register = (context, vscode) => {
  const { commands, env, Uri, window } = vscode;
  const register = (name, action) => {
    const command = commands.registerCommand(`googleAppsScript.${name}`, async () => {
      const uri = await chooseProject(vscode);
      if (!uri) return;
      const id = await readScriptId(vscode, uri);
      if (id) await action(id);
    });
    context.subscriptions.push(command);
  };

  for (const [name, page] of Object.entries(PAGES)) {
    register(name, async (id) => {
      const url = Uri.parse(`https://script.google.com/home/projects/${id}/${page}`);
      if (!(await env.openExternal(url))) window.showErrorMessage('Could not open Apps Script in your browser.');
    });
  }

  register('copyScriptId', async (id) => {
    await env.clipboard.writeText(id);
    window.setStatusBarMessage('Apps Script ID copied to clipboard.', 3000);
  });
};
