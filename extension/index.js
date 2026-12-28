const vscode = require('vscode');
const advancedServices = require('./advanced-services');
const scopes = require('./scopes');
const handlerFixes = require('./handler-fixes.js');
const scriptRun = require('./script-run');
const projectCommands = require('./project-commands.js');

/**
 * @param {import('vscode').ExtensionContext} context
 */
exports.activate = (context) => {
  advancedServices.register(context);
  scopes.register(context, vscode);
  handlerFixes.register(context, vscode);
  scriptRun.register(context, vscode);
  projectCommands.register(context, vscode);
};
