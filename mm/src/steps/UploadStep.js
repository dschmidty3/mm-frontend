// mm/src/steps/uploadStep.js
import React, { useMemo, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { uploadFile } from '../api/upload';
import { useWorkflow } from '../store/workflowContext';

const TAG_OPTIONS = [
  'Main Manuscript',
  'Book Cover',
  'Chapter',
  'Appendix',
  'Bibliography',
  'Index',
  'Preface',
  'Introduction',
  'Acknowledgments',
  'Other',
];

const CATEGORY_OPTIONS = [
  'Fiction',
  'Non-Fiction',
  'Business',
  'Self-Help',
  'Romance',
  'Fantasy',
  'Science Fiction',
  'Mystery/Thriller',
  'Biography',
  'History',
  'Other',
];

const SUBCATEGORY_BY_CATEGORY = {
  Fiction: ['Science Fiction', 'Fantasy', 'Romance', 'Mystery/Thriller', 'Literary', 'Historical', 'Other'],
  'Non-Fiction': ['Business', 'Self-Help', 'Biography', 'History', 'Health', 'Other'],
  Business: ['Entrepreneurship', 'Leadership', 'Marketing', 'Finance', 'Other'],
  'Self-Help': ['Mindset', 'Productivity', 'Relationships', 'Other'],
  Romance: ['Contemporary', 'Historical', 'Romantic Suspense', 'Other'],
  Fantasy: ['Epic', 'Urban', 'YA', 'Other'],
  'Science Fiction': ['Space Opera', 'Dystopian', 'Cyberpunk', 'YA', 'Other'],
  'Mystery/Thriller': ['Crime', 'Suspense', 'Detective', 'Other'],
  Biography: ['Memoir', 'Autobiography', 'Other'],
  History: ['Military', 'Ancient', 'Modern', 'Other'],
  Other: ['Other'],
};

const UploadStep = () => {
  const fileRef = useRef(null);

  const {
    manuscriptFiles = [],
    addFile,
    removeFile, // if your context doesn't have this, see note below
    setUploadPhase,
    uploadPhase = 'select',
    bookDetails,
    setBookDetails,
  } = useWorkflow();

  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  const hasFiles = manuscriptFiles.length > 0;

  const category = bookDetails?.category || '';
  const subOptions = useMemo(() => {
    const key = category && SUBCATEGORY_BY_CATEGORY[category] ? category : 'Other';
    return SUBCATEGORY_BY_CATEGORY[key] || ['Other'];
  }, [category]);

  const upsertFile = (fileObj) => {
    // Your store's addFile should behave like an upsert by id.
    // If it currently "pushes" duplicates, we should fix that in workflowContext next.
    addFile(fileObj);
  };

  const handleFiles = async (files) => {
    if (!files || files.length === 0) return;
    const file = files[0];

    const id = uuidv4();
    const baseMeta = {
      id,
      name: file.name,
      size: file.size,
      status: 'uploading',
      progress: 0,
      file, // keep File object for later preview extraction
      tag: 'Main Manuscript',
    };

    upsertFile(baseMeta);

    setIsUploading(true);
    setProgress(0);

    try {
      const resp = await uploadFile(file, (pct) => {
        const safePct = Math.max(0, Math.min(100, Number(pct) || 0));
        setProgress(safePct);
        upsertFile({ id, progress: safePct, status: 'uploading' });
      });

      upsertFile({
        ...baseMeta,
        status: 'done',
        progress: 100,
        serverResponse: resp?.data,
      });

      setProgress(100);

      // After first successful upload, move to READY screen (Start AI Analysis)
      setUploadPhase('ready');
    } catch (err) {
      console.error('Upload failed', err);
      upsertFile({ ...baseMeta, status: 'error', progress: 0 });
    } finally {
      setIsUploading(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  };

  const onChoose = (e) => {
    handleFiles(e.target.files);
  };

  const onStartAnalysis = () => {
    // This is the missing piece you asked for:
    // clicking the blue button transitions to metadata phase
    setUploadPhase('metadata');
  };

  const onTagChange = (id, newTag) => {
    upsertFile({ id, tag: newTag });
  };

  const onDelete = (id) => {
    if (typeof removeFile === 'function') {
      removeFile(id);
      return;
    }
    // If removeFile doesn't exist, we can’t safely delete from here without editing workflowContext.
    // We'll handle that next if needed.
    console.warn('removeFile is not defined in workflowContext');
  };

  const renderFileRow = (f, showTagDropdown) => (
    <li
      key={f.id}
      className="flex items-center justify-between border border-slate-200 bg-white rounded-lg px-4 py-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500">
          📄
        </div>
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
          >
            {TAG_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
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
        >
          🗑️
        </button>
      </div>
    </li>
  );

  // ----------------------------
  // PHASE 1: SELECT (upload dropzone)
  // ----------------------------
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
            <input ref={fileRef} type="file" onChange={onChoose} className="hidden" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-6 py-3 bg-blue-600 text-white rounded-md shadow"
            >
              Upload a file
            </button>
            <div className="mt-4 text-sm text-slate-500">or drag and drop here</div>
          </div>
        </div>

        <div className="mt-6 w-full">
          {isUploading && (
            <div className="w-full bg-slate-100 rounded overflow-hidden">
              <div style={{ width: `${progress}%` }} className="h-2 bg-blue-600 transition-all" />
              <div className="text-sm text-slate-600 mt-2">Uploading: {progress}%</div>
            </div>
          )}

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

  // ----------------------------
  // PHASE 2: READY (Start AI Analysis screen)
  // ----------------------------
  if (uploadPhase === 'ready') {
    return (
      <div className="border border-slate-200 rounded-xl p-8 bg-white">
        <div className="text-center mb-6">
          <h3 className="text-2xl font-semibold text-slate-900">Upload Your Manuscript</h3>
          <p className="text-sm text-slate-500 mt-1">
            Upload your book files for AI analysis and professional formatting.
          </p>
        </div>

        <div className="max-w-3xl mx-auto">
          <div className="border border-slate-200 rounded-xl p-4 bg-gradient-to-br from-slate-50 to-white">
            <ul className="space-y-3">{manuscriptFiles.map((f) => renderFileRow(f, false))}</ul>

            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-4 py-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              >
                Add Another File
              </button>

              <button
                type="button"
                onClick={onStartAnalysis}
                className="px-6 py-3 bg-blue-600 text-white rounded-md shadow hover:bg-blue-700"
              >
                Start AI Analysis →
              </button>

              <input ref={fileRef} type="file" onChange={onChoose} className="hidden" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------
  // PHASE 3: METADATA (Basic Info + Organize Files)
  // ----------------------------
  return (
    <div className="space-y-8">
      {/* Basic Information */}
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
                    subcategory: '', // reset on category change
                  })
                }
                className="w-full border border-slate-200 rounded-md px-4 py-3 bg-white outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="">Select category</option>
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Subcategory *</label>
              <select
                value={bookDetails?.subcategory || ''}
                onChange={(e) =>
                  setBookDetails?.({
                    ...(bookDetails || {}),
                    subcategory: e.target.value,
                  })
                }
                className="w-full border border-slate-200 rounded-md px-4 py-3 bg-white outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="">Select subcategory</option>
                {subOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Organize Your Files */}
      <div className="border border-slate-200 rounded-xl p-8 bg-white">
        <h3 className="text-2xl font-semibold text-slate-900">Organize Your Files</h3>
        <p className="text-sm text-slate-500 mt-2">
          Tag your files to help organize them properly. Files tagged as "Book Cover" will remain separate.
        </p>

        <div className="mt-6 border border-slate-200 rounded-xl p-4 bg-white">
          <ul className="space-y-3">{manuscriptFiles.map((f) => renderFileRow(f, true))}</ul>

          <div className="mt-5">
            <input ref={fileRef} type="file" onChange={onChoose} className="hidden" />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-4 py-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              + Add Another File
            </button>
          </div>
        </div>
      </div>

      {/* Continue button is provided by WorkflowContainer on this phase */}
    </div>
  );
};

export default UploadStep;
