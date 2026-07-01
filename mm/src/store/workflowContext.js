// mm/src/store/workflowContext.js
// Global state provider for the entire book-formatting workflow.
// Consumed by WorkflowContainer, WorkflowPage, and every step component via useWorkflow().
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getWorkflowOptions } from '../api/options';

// Context instance — null signals the hook was called outside the provider
const WorkflowContext = createContext(null);

// localStorage keys for persisting details and book meta across page reloads
const LS_DETAILS_KEY = 'mm_workflow_details_v1';
const LS_BOOK_KEY = 'mm_workflow_book_details_v1';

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

// Top-level provider wrapping the entire app in App.js; every workflow step reads from this context
export function WorkflowProvider({ children }) {
  // --- Upload step state ---
  const [manuscriptFiles, setManuscriptFiles] = useState([]);
  const [uploadPhase, setUploadPhase] = useState('select'); // select | ready | metadata

  // --- Book meta (used in upload metadata + preview title page) ---
  const [bookDetails, setBookDetails] = useState(() => ({
    ...BOOK_DEFAULTS,
    ...safeJsonParse(localStorage.getItem(LS_BOOK_KEY), {}),
  }));

  // --- Design step state ---
  const [design, setDesign] = useState({
    analyzed: false,
    stage: 'typography',
    typography: '',
    layout: '',
    trim: '6x9',
  });

  // --- Details step state ---
  const [details, setDetails] = useState(() => ({
    ...DETAILS_DEFAULTS,
    ...safeJsonParse(localStorage.getItem(LS_DETAILS_KEY), {}),
  }));

  // --- Order/payment state ---
  const [order, setOrder] = useState({
    packageId: 'standard',
    deliveryEmail: '',
    paymentStatus: 'idle', // idle | processing | paid | failed
    lastCheckoutSessionId: '',
  });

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
  }, [details]);

  // Persist book title, author, category, and subcategory to localStorage on every change
  useEffect(() => {
    localStorage.setItem(LS_BOOK_KEY, JSON.stringify(bookDetails));
  }, [bookDetails]);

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
    }),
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
