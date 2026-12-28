module.exports = {
  ...require('./diagnostic.js'),
  SERVICES: require('./services.json'),
  checkAdvancedServices: require('./check.js'),
  findManifest: require('./find-manifest.js'),
};
