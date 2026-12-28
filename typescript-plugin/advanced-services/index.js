module.exports = {
  ...require('./diagnostic.js'),
  SERVICES: require('./services.json'),
  checkAdvancedServices: require('./check-advanced-services.js'),
  findManifest: require('./find-manifest.js'),
};
