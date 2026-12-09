// mm/src/components/TinyMceBookViewer.js
// Renders formatted book HTML inside a self-hosted TinyMCE instance. Used by
// PreviewStep for the live "how will this look" preview. Because it renders
// the exact same `html`/`css` produced by utils/bookFormatter.js that the
// download step exports, the preview and the final file always match.
import React, { useEffect, useRef, useId } from 'react';
import tinymce from '../utils/tinymceSetup';

const BASE_PLUGINS = [
  'lists', 'link', 'image', 'table', 'pagebreak',
  'wordcount', 'autoresize', 'preview', 'searchreplace', 'fullscreen', 'visualblocks',
];

const READONLY_TOOLBAR = 'preview fullscreen searchreplace';
const EDITABLE_TOOLBAR =
  'undo redo | blocks | bold italic underline | align lists | image link table pagebreak | preview fullscreen';

/**
 * Props:
 *  - html: string — the assembled book HTML (cover + TOC + chapters) to render.
 *  - contentStyle: string — CSS produced by bookFormatter.buildContentStyle(rules).
 *    TinyMCE can't hot-swap content_style on a live editor, so the editor is
 *    fully re-initialized whenever this string changes (e.g. the formatting
 *    rules finish loading, or the user changes trim/typography/layout).
 *  - readOnly: boolean — true for the plain preview; false to let the user
 *    tweak formatted text directly before export.
 *  - onEditorChange(html): called with the live editor content on every edit.
 */
export default function TinyMceBookViewer({
  html,
  contentStyle,
  readOnly = true,
  onEditorChange,
  minHeight = 600,
}) {
  const reactId = useId();
  const editorId = `mm-book-editor-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const textareaRef = useRef(null);
  const editorRef = useRef(null);
  const onEditorChangeRef = useRef(onEditorChange);
  onEditorChangeRef.current = onEditorChange;

  // (Re-)initialize whenever the structural formatting CSS or edit mode changes.
  useEffect(() => {
    let destroyed = false;

    tinymce.init({
      selector: `#${editorId}`,
      height: minHeight,
      menubar: false,
      statusbar: true,
      branding: false,
      promotion: false,
      skin: 'oxide',
      content_css: 'default',
      plugins: BASE_PLUGINS,
      toolbar: readOnly ? READONLY_TOOLBAR : EDITABLE_TOOLBAR,
      content_style: contentStyle || '',
      body_class: 'mm-book-body',
      resize: false,
      autoresize_bottom_margin: 24,
      setup: (editor) => {
        editor.on('init', () => {
          if (destroyed) return;
          editor.setContent(html || '', { format: 'raw' });
          if (readOnly) editor.mode.set('readonly');
        });
        editor.on('Change KeyUp Undo Redo', () => {
          if (onEditorChangeRef.current) {
            onEditorChangeRef.current(editor.getContent());
          }
        });
      },
      init_instance_callback: (editor) => {
        editorRef.current = editor;
      },
    });

    return () => {
      destroyed = true;
      const existing = tinymce.get(editorId);
      if (existing) existing.remove();
      editorRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editorId, contentStyle, readOnly, minHeight]);

  // Content-only updates (e.g. new manuscript extracted) don't need a full re-init.
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const current = editor.getContent({ format: 'raw' });
    if (current !== (html || '')) {
      editor.setContent(html || '', { format: 'raw' });
    }
  }, [html]);

  return (
    <div className="mm-book-viewer">
      <textarea ref={textareaRef} id={editorId} defaultValue={html} style={{ visibility: 'hidden' }} />
    </div>
  );
}
