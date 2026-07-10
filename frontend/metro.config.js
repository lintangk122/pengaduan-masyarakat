const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Add support for .wasm files in expo-sqlite web
config.resolver.assetExts.push('wasm');

// Inject DOMException polyfill BEFORE React Native's InitializeCore
// getPolyfills runs at the very start of the bundle, before any modules
const originalGetPolyfills = config.serializer.getPolyfills
  ? config.serializer.getPolyfills.bind(config.serializer)
  : () => [];

config.serializer.getPolyfills = (context) => {
  const polyfills = originalGetPolyfills(context);
  return [path.resolve(__dirname, 'polyfills.js'), ...polyfills];
};

// Add COEP and COOP headers to support SharedArrayBuffer in dev mode
config.server = config.server || {};
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    return middleware(req, res, next);
  };
};

module.exports = config;
