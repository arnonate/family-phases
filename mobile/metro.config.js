// Let Metro bundle the web app's framework-free modules in ../lib
// (custody math, arrangement helpers), imported here as @shared/*.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '../lib')];
module.exports = config;
