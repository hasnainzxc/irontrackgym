// Custom Vite plugin to handle PWA assets
export default function pwaPlugin() {
  return {
    name: 'pwa-assets',
    apply: 'build',
    generateBundle(options, bundle) {
      // Ensure PWA assets are included in the bundle
      if (bundle['manifest.json']) {
        bundle['manifest.json'].fileName = 'manifest.json';
      }
      
      if (bundle['sw.js']) {
        bundle['sw.js'].fileName = 'sw.js';
      }
    }
  };
}