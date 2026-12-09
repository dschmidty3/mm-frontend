// mm/src/utils/exportBook.js
// Turns the assembled book (utils/bookFormatter.assembleBook output) into a
// downloadable file. Used by the final Download/Order step with the exact
// same { html, css } the live preview rendered, so the download always
// matches what the user approved in PreviewStep.
import { escapeHtml } from './bookFormatter';

function buildStandaloneDocument({ html, css, title }) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title || 'Formatted Book')}</title>
<style>${css}</style>
</head>
<body class="mm-book-body">
${html}
</body>
</html>`;
}

/**
 * Opens the browser print dialog against a hidden iframe containing the
 * fully formatted book (same HTML/CSS as the preview). The user can "Save as
 * PDF" from there — this is the print-ready export path and needs no backend.
 * Returns a Promise that resolves once the print dialog has been invoked.
 */
export function printFormattedBook({ html, css, title }) {
  return new Promise((resolve, reject) => {
    try {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const cleanup = () => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      };

      iframe.onload = () => {
        try {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        } finally {
          setTimeout(cleanup, 1000);
          resolve();
        }
      };

      const doc = iframe.contentWindow.document;
      doc.open();
      doc.write(buildStandaloneDocument({ html, css, title }));
      doc.close();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Downloads the fully formatted book as a standalone HTML file — useful as a
 * raw-file fallback, and as the payload shape a backend PDF/EPUB conversion
 * endpoint would receive (see requestBackendConversion below).
 */
export function downloadFormattedHtml({ html, css, title, filename }) {
  const doc = buildStandaloneDocument({ html, css, title });
  const blob = new Blob([doc], { type: 'text/html' });
  const url = window.URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename || `${(title || 'book').replace(/[^a-z0-9-_]+/gi, '_')}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

/**
 * Extension point for a true KDP-compliant PDF/EPUB render. Sends the same
 * assembled { html, css } plus the formatting rules used to a backend
 * conversion endpoint and returns the resulting file blob. The endpoint
 * (`convertFormattedBook.php`) doesn't exist yet — wire it up on the backend
 * when server-side PDF/EPUB rendering is ready; until then callers should
 * prefer printFormattedBook() for PDF output.
 */
export async function requestBackendConversion({ html, css, rules, format = 'pdf', apiBase, accessToken }) {
  const base = apiBase || process.env.REACT_APP_API_BASE_URL || 'https://manuscriptmagic.ai/services';

  const response = await fetch(`${base}/convertFormattedBook.php`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ html, css, rules, format }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(text || `Conversion failed (HTTP ${response.status})`);
  }

  return response.blob();
}
