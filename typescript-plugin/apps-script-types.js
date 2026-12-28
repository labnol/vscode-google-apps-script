const findTypes = require('./find-types.js');
const isAppsScriptProject = require('./is-apps-script-project.js');

/**
 * TypeScript server plugin: adds the Apps Script types to every Apps Script
 * project, so services such as SpreadsheetApp autocomplete without an
 * npm install.
 */
module.exports = function init() {
  return {
    create({ project, languageServiceHost, languageService }) {
      const folder = project.getCurrentDirectory();
      if (isAppsScriptProject(folder)) {
        const types = findTypes(folder);
        const getScriptFileNames = languageServiceHost.getScriptFileNames.bind(languageServiceHost);
        languageServiceHost.getScriptFileNames = () => [...getScriptFileNames(), types];
      }
      return languageService;
    },
  };
};
