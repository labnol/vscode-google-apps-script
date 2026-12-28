const fs = require('node:fs');
const path = require('node:path');
const folderAndAncestors = require('./folder-and-ancestors.js');

const PROJECT_FILES = ['appsscript.json', '.clasp.json'];

const hasProjectFile = (dir) => PROJECT_FILES.some((name) => fs.existsSync(path.join(dir, name)));

/** The folders directly inside `dir`: a build often keeps the manifest in src or dist. */
const subfolders = (dir) => {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== 'node_modules')
      .map((entry) => path.join(dir, entry.name));
  } catch {
    return [];
  }
};

/**
 * True when an Apps Script manifest or clasp config sits in the folder, in a
 * folder above it, or in a folder directly inside it.
 * @param {string} folder
 * @returns {boolean}
 */
module.exports = function isAppsScriptProject(folder) {
  return [...subfolders(folder), ...folderAndAncestors(folder)].some(hasProjectFile);
};
