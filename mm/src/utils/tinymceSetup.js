// mm/src/utils/tinymceSetup.js
// Self-hosted TinyMCE bootstrap — plain JS import of the `tinymce` package
// (no cloud API key, no CDN script tag). Runtime assets (skins/themes/icons/
// plugins) are served from /tinymce, copied from node_modules into public/
// by scripts/copyTinymceAssets.js (see package.json's `postinstall`).
import tinymce from 'tinymce';

const publicUrl = process.env.PUBLIC_URL || '';
tinymce.baseURL = `${publicUrl}/tinymce`;
tinymce.suffix = '.min';

export default tinymce;
