// mm/src/store/workflowContext.js
// Global state provider for the entire book-formatting workflow.
// Consumed by WorkflowContainer, WorkflowPage, and every step component via useWorkflow().
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getWorkflowOptions } from '../api/options';
import { clearWorkflowFiles } from '../utils/fileStore';

// Context instance — null signals the hook was called outside the provider
const WorkflowContext = createContext(null);

// localStorage keys for persisting every workflow slice across page reloads /
// server restarts. UploadStep.js owns LS_FILES_KEY/LS_UPLOAD_PHASE_KEY (and
// its own copy of LS_BOOK_KEY) directly — they're duplicated here only so
// resetWorkflow() can clear them without UploadStep needing to be mounted.
const LS_DETAILS_KEY = 'mm_workflow_details_v1';
const LS_BOOK_KEY = 'mm_workflow_book_details_v1';
const LS_DESIGN_KEY = 'mm_workflow_design_v1';
const LS_ORDER_KEY = 'mm_workflow_order_v1';
const LS_FILES_KEY = 'mm_workflow_files_meta_v1';
const LS_UPLOAD_PHASE_KEY = 'mm_workflow_upload_phase_v1';

// Stamped on every meaningful state change below; compared against on the
// next app load to detect a session nobody came back to.
const LS_LAST_ACTIVE_KEY = 'mm_workflow_last_active_v1';

// A session untouched longer than this is treated as abandoned — the next
// visit (even mid-step) starts a genuinely fresh entry instead of resuming
// long-forgotten input, the same way a production app expires a stale draft.
const SESSION_MAX_IDLE_MS = 24 * 60 * 60 * 1000; // 24 hours

// Silently falls back to `fallback` if the string is invalid JSON
function safeJsonParse(v, fallback) {
  try { return JSON.parse(v); } catch { return fallback; }
}

// Default values for the Details step form — merged with any data already in localStorage
const DETAILS_DEFAULTS = {
  prefix: '',
  firstName: '',
  middleName: '',
  lastName: '',
  suffix: '',
  contributors: [],
  ageRanges: [],
  demographics: [],
  distributionChannels: [],
  authorExperienceLevel: '',
  subtitle: '',
  description: '',
  primaryLanguage: 'English',
  publishingTimeline: '',
  marketPositioning: '',
  seriesInformation: '',
  brandingPreferences: '',
  marketingObjectives: '',
};

// Default values for title/author/category metadata collected in the Upload step
const BOOK_DEFAULTS = {
  title: '',
  author: '',
  category: '',
  subcategory: '',
};

// Default values for the Design step
const DESIGN_DEFAULTS = {
  analyzed: false,
  stage: 'typography',
  typography: '',
  layout: '',
  trim: '6x9',
};

// Default values for the Order/payment step
const ORDER_DEFAULTS = {
  packageId: 'standard',
  deliveryEmail: '',
  paymentStatus: 'idle', // idle | processing | paid | failed
  lastCheckoutSessionId: '',
};

// Top-level provider wrapping the entire app in App.js; every workflow step reads from this context
export function WorkflowProvider({ children }) {
  // Detect — and wipe — an abandoned session BEFORE any lazy useState
  // initializer below reads localStorage, so a long-idle visit starts clean
  // instead of briefly flashing stale data. Guarded by a ref (not a plain
  // variable) so it only runs once per mount: the ref persists across both
  // of StrictMode's same-commit render passes, so the wipe can't double-fire
  // or be skipped on the pass that actually gets committed.
  const staleCheckRef = useRef(false);
  const wasSessionStaleRef = useRef(false);
  if (!staleCheckRef.current) {
    staleCheckRef.current = true;
    const lastActive = Number(localStorage.getItem(LS_LAST_ACTIVE_KEY) || 0);
    if (lastActive && Date.now() - lastActive > SESSION_MAX_IDLE_MS) {
      wasSessionStaleRef.current = true;
      [LS_DETAILS_KEY, LS_BOOK_KEY, LS_DESIGN_KEY, LS_ORDER_KEY, LS_FILES_KEY, LS_UPLOAD_PHASE_KEY].forEach((key) =>
        localStorage.removeItem(key)
      );
      // The stored File blobs live in IndexedDB, which has no synchronous
      // API — kick the clear off immediately (rather than waiting for an
      // effect) so it has the best chance of finishing before any step's own
      // mount effect reads IndexedDB. UploadStep/CompleteOrderStep also skip
      // that read outright when wasSessionStale is true, so this is a
      // best-effort head start, not the only thing closing the race.
      clearWorkflowFiles().catch(() => {});
    }
    localStorage.setItem(LS_LAST_ACTIVE_KEY, String(Date.now()));
  }
  const wasSessionStale = wasSessionStaleRef.current;

  // --- Upload step state ---
  const [manuscriptFiles, setManuscriptFiles] = useState([]);
  const [uploadPhase, setUploadPhase] = useState('select'); // select | ready | metadata

  // --- Book meta (used in upload metadata + preview title page) ---
  const [bookDetails, setBookDetails] = useState(() => ({
    ...BOOK_DEFAULTS,
    ...safeJsonParse(localStorage.getItem(LS_BOOK_KEY), {}),
  }));

  // --- Design step state ---
  const [design, setDesign] = useState(() => ({
    ...DESIGN_DEFAULTS,
    ...safeJsonParse(localStorage.getItem(LS_DESIGN_KEY), {}),
  }));

  // --- Details step state ---
  const [details, setDetails] = useState(() => ({
    ...DETAILS_DEFAULTS,
    ...safeJsonParse(localStorage.getItem(LS_DETAILS_KEY), {}),
  }));

  // --- Order/payment state ---
  const [order, setOrder] = useState(() => ({
    ...ORDER_DEFAULTS,
    ...safeJsonParse(localStorage.getItem(LS_ORDER_KEY), {}),
  }));

  // --- Dropdown options fetched from API ---
  // Each list: [{ id, name, categoryId? }]
  const [options, setOptions] = useState({
    ages: [],
    categories: [],
    channels: [],
    demographics: [],
    experiences: [],
    subcategories: [],
    tags: [],
    loading: true,
    error: null,
  });

  // Fetch all dropdown option lists from the API once on mount; stores results into `options` state
  // Triggers once (empty dep array); all seven endpoints run in parallel inside getWorkflowOptions
  useEffect(() => {
    getWorkflowOptions()
      .then((data) => setOptions({ ...data, loading: false, error: null }))
      .catch((err) =>
        setOptions((prev) => ({
          ...prev,
          loading: false,
          error: err?.message || 'Failed to load options',
        }))
      );
  }, []);

  // Persist author/publishing details to localStorage whenever they change so the form survives page reloads
  useEffect(() => {
    localStorage.setItem(LS_DETAILS_KEY, JSON.stringify(details));
    localStorage.setItem(LS_LAST_ACTIVE_KEY, String(Date.now()));
  }, [details]);

  // Persist book title, author, category, and subcategory to localStorage on every change
  useEffect(() => {
    localStorage.setItem(LS_BOOK_KEY, JSON.stringify(bookDetails));
    localStorage.setItem(LS_LAST_ACTIVE_KEY, String(Date.now()));
  }, [bookDetails]);

  // Persist typography/layout/trim choices so a reload mid-Design (or after)
  // doesn't lose them — previously only details/bookDetails survived a reload.
  useEffect(() => {
    localStorage.setItem(LS_DESIGN_KEY, JSON.stringify(design));
    localStorage.setItem(LS_LAST_ACTIVE_KEY, String(Date.now()));
  }, [design]);

  // Persist package/delivery-email/payment status so returning from a Stripe
  // redirect (or just refreshing the paid "Download" screen) doesn't drop
  // back to an unpaid state.
  useEffect(() => {
    localStorage.setItem(LS_ORDER_KEY, JSON.stringify(order));
    localStorage.setItem(LS_LAST_ACTIVE_KEY, String(Date.now()));
  }, [order]);

  // ---------- Helpers ----------
  // Upsert a file object by id: adds if new, merges fields if already present.
  // Used by UploadStep to update status/progress without replacing the whole array.
  const addFile = (fileObj) => {
    if (!fileObj || !fileObj.id) return;
    setManuscriptFiles((prev) => {
      const idx = prev.findIndex((f) => f.id === fileObj.id);
      if (idx === -1) return [...prev, fileObj];
      const next = [...prev];
      next[idx] = { ...next[idx], ...fileObj };
      return next;
    });
  };

  // Remove a single file from the in-memory list by id; paired with removeWorkflowFile in UploadStep
  const removeFile = (id) => {
    setManuscriptFiles((prev) => prev.filter((f) => f.id !== id));
  };

  // Clears every trace of the current book — IndexedDB file blobs, every
  // localStorage key, and all in-memory state — back to fresh defaults, so
  // the next visit to Upload starts a genuinely new entry. Called explicitly
  // ("Start a New Book" on the paid Download screen) and defensively by
  // UploadStep if it ever mounts with a stale completed order still in state
  // (e.g. the user navigated back instead of clicking that button).
  const resetWorkflow = async () => {
    try {
      await clearWorkflowFiles();
    } catch (e) {
      console.warn('resetWorkflow: failed to clear stored files (continuing anyway):', e);
    }

    [LS_DETAILS_KEY, LS_BOOK_KEY, LS_DESIGN_KEY, LS_ORDER_KEY, LS_FILES_KEY, LS_UPLOAD_PHASE_KEY].forEach((key) =>
      localStorage.removeItem(key)
    );

    setManuscriptFiles([]);
    setUploadPhase('select');
    setBookDetails({ ...BOOK_DEFAULTS });
    setDesign({ ...DESIGN_DEFAULTS });
    setDetails({ ...DETAILS_DEFAULTS });
    setOrder({ ...ORDER_DEFAULTS });
  };

  // Memoize the entire context value so consumers only re-render when a specific slice changes
  const value = useMemo(
    () => ({
      // upload
      manuscriptFiles,
      setManuscriptFiles,
      addFile,
      removeFile,
      uploadPhase,
      setUploadPhase,

      // book meta
      bookDetails,
      setBookDetails,

      // design
      design,
      setDesign,

      // details
      details,
      setDetails,

      // order/payment
      order,
      setOrder,

      // api-sourced dropdown options
      options,

      // full reset after a completed order, or as a stale-state safety net
      resetWorkflow,

      // true for the lifetime of this mount if the session was idle-expired
      // on load — steps use it to skip trusting IndexedDB reads that might
      // still race the clearWorkflowFiles() call fired above.
      wasSessionStale,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [manuscriptFiles, uploadPhase, bookDetails, design, details, order, options]
  );

  return <WorkflowContext.Provider value={value}>{children}</WorkflowContext.Provider>;
}

// Custom hook for accessing workflow state; throws if called outside WorkflowProvider
// Used by every step and the WorkflowContainer component
export function useWorkflow() {
  const ctx = useContext(WorkflowContext);
  if (!ctx) {
    throw new Error('useWorkflow must be used inside <WorkflowProvider>');
  }
  return ctx;
}
