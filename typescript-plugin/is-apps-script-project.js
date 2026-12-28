const fs = require('node:fs');
const path = require('node:path');

const MANIFESTS = ['appsscript.json', '.clasp.json'];
const OWN_TYPES = path.join('node_modules', '@types', 'google-apps-script');

/**
 * True when the folder, or one above it, holds an Apps Script manifest and the
 * project has not installed its own copy of the Apps Script types.
 * @param {string} folder
 * @returns {boolean}
 */
module.exports = function isAppsScriptProject(folder) {
  let hasManifest = false;
  for (let dir = folder; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, OWN_TYPES))) return false;
    hasManifest ||= MANIFESTS.some((name) => fs.existsSync(path.join(dir, name)));
    if (dir === path.dirname(dir)) return hasManifest;
  }
};
