const isAppsScriptProject = require('./is-apps-script-project.js');

const TYPES = require.resolve('@types/google-apps-script/index.d.ts');

/**
 * TypeScript server plugin: adds the bundled Apps Script types to every
 * Apps Script project, so services such as SpreadsheetApp autocomplete
 * without an npm install.
 */
module.exports = function init() {
  return {
    create({ project, languageServiceHost, languageService }) {
      if (isAppsScriptProject(project.getCurrentDirectory())) {
        const getScriptFileNames = languageServiceHost.getScriptFileNames.bind(languageServiceHost);
        languageServiceHost.getScriptFileNames = () => [...getScriptFileNames(), TYPES];
      }
      return languageService;
    },
  };
};
