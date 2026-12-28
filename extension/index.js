const vscode = require('vscode');
const advancedServices = require('./advanced-services');
const projectCommands = require('./project-commands.js');

/**
 * @param {import('vscode').ExtensionContext} context
 */
exports.activate = (context) => {
  advancedServices.register(context);
  projectCommands.register(context, vscode);
};
