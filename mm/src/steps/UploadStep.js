// mm/src/steps/uploadStep.js
// Step 1 of the workflow: file selection, drag-and-drop, and basic book metadata.
// Renders inside WorkflowContainer via WorkflowPage at /workflow/start.
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useWorkflow } from '../store/workflowContext';
import { saveWorkflowFile, removeWorkflowFile, loadWorkflowFiles } from '../utils/fileStore';


// localStorage keys for file metadata, book details, and current phase — no File blobs (too large)
const LS_FILES_KEY = 'mm_workflow_files_meta_v1';
const LS_BOOK_KEY = 'mm_workflow_book_details_v1';
const LS_UPLOAD_PHASE_KEY = 'mm_workflow_upload_phase_v1';

function safeJsonParse(v, fallback) {
  try {
    return JSON.parse(v);
  } catch {
    return fallback;
  }
}

const UploadStep = () => {
  const fileRef = useRef(null);

  const {
    manuscriptFiles = [],
    setManuscriptFiles,
    addFile,
    removeFile,
    setUploadPhase,
    uploadPhase = 'select',
    bookDetails,
    setBookDetails,
    options,
    order,
    resetWorkflow,
    wasSessionStale,
  } = useWorkflow();

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  // Gates the "persist phase" effect below until the hydration effect's
  // restored value has actually committed — see the long comment on that
  // effect for why this has to be state (re-render-gated) and not a ref.
  const [isHydrated, setIsHydrated] = useState(false);

  const hasFiles = manuscriptFiles.length > 0;

  const category = bookDetails?.category || '';

  // Compute subcategory options filtered by the selected category ID.
  // Re-runs whenever category or the full subcategories list changes.
  const subOptions = useMemo(() => {
    if (!category) return [];
    return options.subcategories.filter((s) => s.categoryId === category);
  }, [category, options.subcategories]);

  // On mount: restore previously entered data from both localStorage (fast) and IndexedDB (authoritative).
  // Two-phase hydration: LS provides immediate render data; IDB overwrites with real file blobs.
  useEffect(() => {
    // Safety net #1: if a previous book was already paid for (e.g. the user
    // hit the browser back button from the paid Download screen instead of
    // clicking "Start a New Book"), don't resurrect its stale data here —
    // wipe it and start genuinely fresh. `order` already reflects localStorage
    // at this point (hydrated synchronously by the provider on first render),
    // so this check can't race with the hydration below.
    //
    // Safety net #2: if the provider detected the whole session was idle for
    // too long (wasSessionStale), its localStorage keys are already wiped by
    // the time this effect runs — but its IndexedDB clear is async and may
    // still be in flight. Skip loadWorkflowFiles() entirely in that case
    // rather than racing it, so a stale file list can't flash back into view.
    if (order?.paymentStatus === 'paid' || wasSessionStale) {
      resetWorkflow();
      // Still unblock the persist-phase effect below — resetWorkflow already
      // put uploadPhase back to 'select', but without this, isHydrated would
      // stay false for the rest of the session and phase changes made AFTER
      // this reset would silently never get persisted.
      setIsHydrated(true);
      return;
    }

    // hydrate bookDetails
    const savedBook = safeJsonParse(localStorage.getItem(LS_BOOK_KEY), null);
    if (savedBook && typeof savedBook === 'object') {
      setBookDetails((prev) => ({ ...(prev || {}), ...savedBook }));
    }

    // hydrate phase
    const savedPhase = localStorage.getItem(LS_UPLOAD_PHASE_KEY);
    if (savedPhase && ['select', 'ready', 'metadata'].includes(savedPhase)) {
      setUploadPhase(savedPhase);
    }

    // hydrate file meta from LS first (fast)
    const savedMeta = safeJsonParse(localStorage.getItem(LS_FILES_KEY), []);
    if (Array.isArray(savedMeta) && savedMeta.length > 0) {
      setManuscriptFiles(savedMeta);
    }

    // Let the "persist phase" effect below start writing now that the
    // restored value above is queued (see its comment for why this has to
    // happen via setState, not a ref, to actually close the race).
    setIsHydrated(true);

    // hydrate from IndexedDB (real source of truth)
    (async () => {
      try {
        const idbFiles = await loadWorkflowFiles();
        if (Array.isArray(idbFiles) && idbFiles.length > 0) {
          const hydratedFiles = idbFiles.map((f) => ({
            id: f.id,
            name: f.name,
            size: f.size,
            status: 'ready',
            progress: 100,
            tag: f.tag || '',
            file: null, // never keep File in memory/LS
          }));

          setManuscriptFiles(hydratedFiles);
          localStorage.setItem(LS_FILES_KEY, JSON.stringify(hydratedFiles));

          // if user has files stored, ensure they aren't stuck on select
          setUploadPhase((p) => (p === 'select' ? 'ready' : p));
        }
      } catch (e) {
        // ignore
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Write the current upload phase to localStorage whenever it changes —
  // but ONLY once hydration has actually committed. Without the isHydrated
  // guard, this effect runs in the SAME pre-render effects burst as the
  // hydration effect above (both fire before React commits either one's
  // queued setState), so it would see uploadPhase still at its pre-hydration
  // default ('select') and immediately stomp the just-restored value back
  // to 'select' in storage — corrupting it before the user ever sees it,
  // so the NEXT reload loses their real phase. `isHydrated` is state (not a
  // ref) specifically because state closures stay consistent across React
  // StrictMode's same-burst double-invoke of this effect, whereas a ref
  // flip would be visible to both passes and wouldn't close the race.
  useEffect(() => {
    if (!isHydrated) return;
    localStorage.setItem(LS_UPLOAD_PHASE_KEY, uploadPhase);
  }, [isHydrated, uploadPhase]);

  // Keep book details in localStorage in sync with context state
  useEffect(() => {
    localStorage.setItem(LS_BOOK_KEY, JSON.stringify(bookDetails || {}));
  }, [bookDetails]);

  // Persist file metadata (name, size, status — no File blob) so the list survives a reload
  useEffect(() => {
    const metaOnly = (manuscriptFiles || []).map((f) => ({
      id: f.id,
      name: f.name,
      size: f.size,
      status: f.status || 'ready',
      progress: Number.isFinite(f.progress) ? f.progress : 100,
      tag: f.tag || '',
      file: null,
    }));
    localStorage.setItem(LS_FILES_KEY, JSON.stringify(metaOnly));
  }, [manuscriptFiles]);

  // Thin alias so local code can call upsertFile() rather than addFile() for clarity
  const upsertFile = (fileObj) => addFile(fileObj);

  // Handles both drag-and-drop and file-input selection of one or more files.
  // Each file is assigned a UUID, shown as 'saving' immediately, then stored to IndexedDB.
  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setError('');
    setIsSaving(true);

    const failures = []; // { name, message }

    for (const file of files) {
      const id = uuidv4();
      const baseMeta = {
        id,
        name: file.name,
        size: file.size,
        status: 'saving',
        progress: 0,
        file: null,
        tag: options.tags[0]?.id || '',
      };

      upsertFile(baseMeta);

      try {
        await saveWorkflowFile({
          id,
          file,
          name: file.name,
          tag: baseMeta.tag,
        });

        upsertFile({ id, status: 'ready', progress: 100 });
      } catch (e) {
        console.error('Failed to store file:', file.name, e);
        failures.push({ name: file.name, message: e?.message || 'unknown error' });
        removeFile(id);
      }
    }

    const savedCount = files.length - failures.length;

    if (savedCount > 0) setUploadPhase('ready');

    if (failures.length > 0) {
      const names = failures.map((f) => `"${f.name}"`).join(', ');
      const reason = failures[0].message;
      setError(`Failed to store ${names}: ${reason}`);
    }

    setIsSaving(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  // Prevent default browser behavior (open file) and forward the dropped FileList to handleFiles
  const onDrop = (e) => {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  };

  // Triggered by the hidden <input type="file"> when the user picks files via the system dialog
  const onChoose = (e) => {
    handleFiles(e.target.files);
  };

  // Advances the upload phase from 'ready' to 'metadata' (the form for title, author, etc.)
  const onStartAnalysis = () => {
    setUploadPhase('metadata');
  };

  // Update a file's tag in both the in-memory list and IndexedDB when the dropdown changes
  const onTagChange = async (id, newTag) => {
    upsertFile({ id, tag: newTag });

    // update in IDB too (load existing file to preserve blob)
    try {
      const all = await loadWorkflowFiles();
      const found = all.find((x) => x.id === id);
      if (found?.file) {
        await saveWorkflowFile({
          id,
          file: found.file,
          name: found.name,
          tag: newTag,
        });
      }
    } catch (e) {
      // non-fatal
    }
  };

  // Remove a file from IndexedDB, then from the in-memory list; resets phase if no files remain
  const onDelete = async (id) => {
    try {
      await removeWorkflowFile(id);
    } catch (e) {
      // ignore
    }
    removeFile(id);

    const next = (manuscriptFiles || []).filter((f) => f.id !== id);
    if (next.length === 0) setUploadPhase('select');
  };

  // Renders a single file row with name, size, status, optional tag dropdown, and delete button.
  // showTagDropdown is true only in the metadata phase where the user assigns file types.
  const renderFileRow = (f, showTagDropdown) => (
    <li
      key={f.id}
      className="flex items-center justify-between border border-slate-200 bg-white rounded-lg px-4 py-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500">📄</div>
        <div className="min-w-0">
          <div className="font-medium text-slate-900 truncate">{f.name}</div>
          <div className="text-xs text-slate-500">
            {(f.size ? (f.size / (1024 * 1024)).toFixed(2) : '0.00')} MB • {f.status || 'ready'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {showTagDropdown && (
          <select
            value={f.tag || 'Main Manuscript'}
            onChange={(e) => onTagChange(f.id, e.target.value)}
            className="border border-slate-200 rounded-md px-3 py-2 text-sm bg-white"
            disabled={isSaving || options.loading}
          >
            {options.tags.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.name}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={() => onDelete(f.id)}
          className="text-slate-400 hover:text-red-500 transition"
          aria-label="Remove file"
          title="Remove"
          disabled={isSaving}
        >
          🗑️
        </button>
      </div>
    </li>
  );

  // Phase rendering: each phase returns a completely different UI.
  // Phase 1 (select): empty drop zone for initial file selection
  if (uploadPhase === 'select') {
    return (
      <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 flex flex-col items-center bg-white">
        <div className="mb-4 text-slate-700 text-center">
          <h3 className="text-2xl font-semibold">Upload Your Book Files</h3>
          <p className="text-sm text-slate-500">PDF, DOCX, TXT, MD — up to 50MB</p>
        </div>

        <div
          onDrop={onDrop}
          onDragOver={(e) => e.preventDefault()}
          className="w-full py-12 flex items-center justify-center rounded-lg bg-gradient-to-br from-slate-50 to-white border border-slate-100"
        >
          <div className="text-center">
            <input
              ref={fileRef}
              type="file"
              onChange={onChoose}
              className="hidden"
              multiple // multi-select
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-6 py-3 bg-blue-600 text-white rounded-md shadow"
              disabled={isSaving}
            >
              {isSaving ? 'Saving…' : 'Upload file(s)'}
            </button>
            <div className="mt-4 text-sm text-slate-500">or drag and drop here</div>
          </div>
        </div>

        {error ? <div className="mt-4 text-sm text-red-600">{error}</div> : null}

        <div className="mt-6 w-full">
          {hasFiles && (
            <div className="mt-4 w-full">
              <h4 className="text-sm font-medium text-slate-700">Files</h4>
              <ul className="mt-2 space-y-2">{manuscriptFiles.map((f) => renderFileRow(f, false))}</ul>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Phase 2 (ready): shows the uploaded file list and the "Start AI Analysis" CTA
  if (uploadPhase === 'ready') {
    return (
      <div className="border border-slate-200 rounded-xl p-8 bg-white">
        <div className="text-center mb-6">
          <h3 className="text-2xl font-semibold text-slate-900">Upload Your Manuscript</h3>
          <p className="text-sm text-slate-500 mt-1">Upload your book files for AI analysis and professional formatting.</p>
        </div>

        <div className="max-w-3xl mx-auto">
          <div className="border border-slate-200 rounded-xl p-4 bg-gradient-to-br from-slate-50 to-white">
            <ul className="space-y-3">{manuscriptFiles.map((f) => renderFileRow(f, false))}</ul>

            {error ? <div className="mt-4 text-sm text-red-600">{error}</div> : null}

            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-4 py-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                disabled={isSaving}
              >
                Add File(s)
              </button>

              <button
                type="button"
                onClick={onStartAnalysis}
                className="px-6 py-3 bg-blue-600 text-white rounded-md shadow hover:bg-blue-700"
                disabled={!hasFiles || isSaving}
              >
                Start AI Analysis →
              </button>

              <input
                ref={fileRef}
                type="file"
                onChange={onChoose}
                className="hidden"
                multiple // multi-select
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Phase 3 (metadata): book info form (title, author, category/subcategory) + tag dropdowns per file
  return (
    <div className="space-y-8">
      <div className="border border-slate-200 rounded-xl p-8 bg-white">
        <h3 className="text-2xl font-semibold text-slate-900">Basic Information</h3>

        <div className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Book Title *</label>
            <input
              value={bookDetails?.title || ''}
              onChange={(e) => setBookDetails?.({ ...(bookDetails || {}), title: e.target.value })}
              placeholder="Enter your book title"
              className="w-full border border-slate-200 rounded-md px-4 py-3 outline-none focus:ring-2 focus:ring-blue-200"
              disabled={isSaving}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Book Author *</label>
            <input
              value={bookDetails?.author || ''}
              onChange={(e) => setBookDetails?.({ ...(bookDetails || {}), author: e.target.value })}
              placeholder="Enter the author name"
              className="w-full border border-slate-200 rounded-md px-4 py-3 outline-none focus:ring-2 focus:ring-blue-200"
              disabled={isSaving}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Category *</label>
              <select
                value={bookDetails?.category || ''}
                onChange={(e) =>
                  setBookDetails?.({
                    ...(bookDetails || {}),
                    category: e.target.value,
                    subcategory: '',
                  })
                }
                className="w-full border border-slate-200 rounded-md px-4 py-3 bg-white outline-none focus:ring-2 focus:ring-blue-200"
                disabled={isSaving || options.loading}
              >
                <option value="">Select category</option>
                {options.categories.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Subcategory *</label>
              <select
                value={bookDetails?.subcategory || ''}
                onChange={(e) => setBookDetails?.({ ...(bookDetails || {}), subcategory: e.target.value })}
                className="w-full border border-slate-200 rounded-md px-4 py-3 bg-white outline-none focus:ring-2 focus:ring-blue-200"
                disabled={isSaving || options.loading || !category}
              >
                <option value="">Select subcategory</option>
                {subOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error ? <div className="text-sm text-red-600">{error}</div> : null}
        </div>
      </div>

      <div className="border border-slate-200 rounded-xl p-8 bg-white">
        <h3 className="text-2xl font-semibold text-slate-900">Organize Your Files</h3>
        <p className="text-sm text-slate-500 mt-2">
          Tag your files to help organize them properly. Files tagged as "Book Cover" will remain separate.
        </p>

        <div className="mt-6 border border-slate-200 rounded-xl p-4 bg-white">
          <ul className="space-y-3">{manuscriptFiles.map((f) => renderFileRow(f, true))}</ul>

          <div className="mt-5">
            <input
              ref={fileRef}
              type="file"
              onChange={onChoose}
              className="hidden"
              multiple // multi-select
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-4 py-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              disabled={isSaving}
            >
              + Add File(s)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UploadStep;
