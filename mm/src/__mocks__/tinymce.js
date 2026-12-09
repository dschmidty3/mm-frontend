// mm/src/__mocks__/tinymce.js
// Manual Jest mock for the `tinymce` package, redirected here via package.json's
// jest.moduleNameMapper. The real library runs browser-detection code (needs
// window.matchMedia, which jsdom doesn't implement) at import time, and its
// real .init() fetches skin/plugin assets over the network — neither works,
// or is wanted, in a unit/component test. This fake editor is good enough for
// anything that calls tinymce.init/get/remove and the small editor API
// components/TinyMceBookViewer.js uses (setContent/getContent/mode.set/on).
//
// IMPORTANT: CRA's default Jest config sets `resetMocks: true`, which wipes
// even the ORIGINAL implementation passed to `jest.fn(impl)` before every
// single test — not just call history. That would silently turn init/get/
// remove into no-ops after the first test. __reset() below rebuilds them
// from scratch each time, so every consuming test file must call
// `tinymce.__reset()` in its own beforeEach (after Jest's automatic reset
// has already run) to get working mocks for that test.
let registry = new Map();

function createFakeEditor(id, initialContent) {
  const listeners = new Map();
  const editor = {
    id,
    _content: initialContent || '',
    mode: { set: jest.fn() },
    setContent(html) {
      editor._content = html || '';
    },
    getContent() {
      return editor._content;
    },
    on(eventNames, handler) {
      eventNames.split(/\s+/).forEach((name) => {
        if (!listeners.has(name)) listeners.set(name, []);
        listeners.get(name).push(handler);
      });
    },
    // Test helper (not part of the real tinymce API): lets a test simulate
    // the user editing content and trigger the same listeners the real
    // editor would fire.
    __fire(eventName) {
      (listeners.get(eventName) || []).forEach((fn) => fn({ target: editor }));
    },
    remove: jest.fn(() => {
      registry.delete(id);
    }),
  };
  return editor;
}

const tinymce = {
  baseURL: '',
  suffix: '',
  // (re)assigned by __reset(); placeholders here just document the shape.
  init: jest.fn(),
  get: jest.fn(),
  remove: jest.fn(),
  // Test helper: clears all fake editor instances AND rebuilds init/get/remove
  // with working implementations, undoing Jest's automatic per-test reset.
  __reset() {
    registry = new Map();

    tinymce.init = jest.fn((config) => {
      const el = document.querySelector(config.selector);
      const id = el?.id || config.selector?.replace('#', '') || `mock-${registry.size}`;
      const editor = createFakeEditor(id, el?.value);

      registry.set(id, editor);
      config.setup?.(editor);

      // Real TinyMCE initializes asynchronously; match that so effect-cleanup
      // ("destroyed" flag) races behave the same way as in production.
      return Promise.resolve().then(() => {
        editor.__fire('init');
        config.init_instance_callback?.(editor);
        return [editor];
      });
    });

    tinymce.get = jest.fn((id) => registry.get(id));

    tinymce.remove = jest.fn((idOrEditor) => {
      const id = typeof idOrEditor === 'string' ? idOrEditor : idOrEditor?.id;
      registry.delete(id);
    });
  },
};

tinymce.__reset();

export default tinymce;
