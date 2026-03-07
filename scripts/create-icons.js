// Script to generate PWA icons
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// For ES modules, we need to create __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create a simple icon placeholder as a base64 encoded SVG
const iconSVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#18181b"/>
  <text x="50" y="55" font-family="Arial, sans-serif" font-size="40" fill="white" text-anchor="middle">IT</text>
</svg>`;

// Create icon directory if it doesn't exist
const iconDir = path.join(__dirname, '..', 'public');
if (!fs.existsSync(iconDir)) {
  fs.mkdirSync(iconDir, { recursive: true });
}

// Write the SVG as a placeholder
fs.writeFileSync(path.join(iconDir, 'icon.svg'), iconSVG);

console.log('Placeholder icon created. Please replace with actual icons:');
console.log('- public/icon-192.png (192x192)');
console.log('- public/icon-512.png (512x512)');