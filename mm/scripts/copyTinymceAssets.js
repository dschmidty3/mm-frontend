// mm/scripts/copyTinymceAssets.js
// Copies TinyMCE's runtime assets (skins/themes/icons/plugins/models) from
// node_modules into public/tinymce so the editor is fully self-hosted —
// no cloud API key, no CDN dependency. Runs automatically via `postinstall`
// and can be re-run manually with `node scripts/copyTinymceAssets.js`.
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'node_modules', 'tinymce');
const DEST = path.join(__dirname, '..', 'public', 'tinymce');

const DIRS_TO_COPY = ['icons', 'models', 'plugins', 'skins', 'themes'];

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function main() {
  if (!fs.existsSync(SRC)) {
    console.warn('[copyTinymceAssets] tinymce not found in node_modules; skipping (run `npm install` first).');
    return;
  }

  fs.mkdirSync(DEST, { recursive: true });

  DIRS_TO_COPY.forEach((dir) => {
    const srcDir = path.join(SRC, dir);
    if (!fs.existsSync(srcDir)) return;
    copyDir(srcDir, path.join(DEST, dir));
  });

  console.log(`[copyTinymceAssets] Copied TinyMCE assets to ${path.relative(process.cwd(), DEST)}`);
}

main();
