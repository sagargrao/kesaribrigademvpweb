const fs = require('fs');
const path = require('path');

const srcBanner = 'C:\\Users\\SAGAR G RAO\\.gemini\\antigravity-ide\\brain\\ea288aab-ce44-4741-a285-979ba3908ff4\\hero_banner_1783878231079.png';
const targetDir = path.join(__dirname, '..', '..', 'frontend', 'assets');

// Ensure target directory exists
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

// Copy Hero Banner if it exists
if (fs.existsSync(srcBanner)) {
  fs.copyFileSync(srcBanner, path.join(targetDir, 'hero-banner.jpg'));
  console.log('Successfully copied cinematic hero banner.');
} else {
  console.warn('Source banner not found at: ' + srcBanner);
}

// Tiny valid 1x1 transparent PNG Base64
const base64Png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const buffer = Buffer.from(base64Png, 'base64');

// Write fallback logo and PWA icons
fs.writeFileSync(path.join(targetDir, 'logo.png'), buffer);
fs.writeFileSync(path.join(targetDir, 'icon-192.png'), buffer);
fs.writeFileSync(path.join(targetDir, 'icon-512.png'), buffer);

console.log('Generated fallback icons and logos successfully.');
