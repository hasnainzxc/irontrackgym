// Script to generate placeholder PNG icons for PWA
import fs from 'fs/promises';
import path from 'path';
import { createCanvas } from 'canvas'; // This would require installing canvas package

// For now, we'll create simple SVG-based placeholders until we can install canvas

async function createIcon(size, filename) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  
  // Background
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, size, size);
  
  // Text
  ctx.fillStyle = 'white';
  ctx.font = `${size/3}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('IT', size/2, size/2);
  
  // Save as PNG
  const buffer = canvas.toBuffer('image/png');
  await fs.writeFile(filename, buffer);
}

async function generateIcons() {
  const distDir = path.join(process.cwd(), 'dist');
  
  // Create the icons if canvas is available
  try {
    // Dynamically import canvas
    const { createCanvas } = await import('canvas');
    
    // Create 192x192 icon
    const canvas192 = createCanvas(192, 192);
    const ctx192 = canvas192.getContext('2d');
    ctx192.fillStyle = '#18181b';
    ctx192.fillRect(0, 0, 192, 192);
    ctx192.fillStyle = 'white';
    ctx192.font = '64px Arial';
    ctx192.textAlign = 'center';
    ctx192.textBaseline = 'middle';
    ctx192.fillText('IT', 96, 96);
    const buffer192 = canvas192.toBuffer('image/png');
    await fs.writeFile(path.join(distDir, 'icon-192.png'), buffer192);
    
    // Create 512x512 icon
    const canvas512 = createCanvas(512, 512);
    const ctx512 = canvas512.getContext('2d');
    ctx512.fillStyle = '#18181b';
    ctx512.fillRect(0, 0, 512, 512);
    ctx512.fillStyle = 'white';
    ctx512.font = '170px Arial';
    ctx512.textAlign = 'center';
    ctx512.textBaseline = 'middle';
    ctx512.fillText('IT', 256, 256);
    const buffer512 = canvas512.toBuffer('image/png');
    await fs.writeFile(path.join(distDir, 'icon-512.png'), buffer512);
    
    console.log('PNG icons generated successfully!');
  } catch (error) {
    console.log('Canvas not available, creating SVG-based placeholders...');
    // Create SVG-based PNG using base64 data
    const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="%2318181b"/><text x="50" y="55" font-family="Arial, sans-serif" font-size="40" fill="white" text-anchor="middle">IT</text></svg>`;
    
    // For now, we'll just copy the SVG as a placeholder
    await fs.copyFile(path.join(process.cwd(), 'public', 'icon.svg'), path.join(distDir, 'icon-192.png')).catch(() => {});
    await fs.copyFile(path.join(process.cwd(), 'public', 'icon.svg'), path.join(distDir, 'icon-512.png')).catch(() => {});
    console.log('Icon placeholders created. Please replace with actual PNG files.');
  }
}

generateIcons().catch(console.error);