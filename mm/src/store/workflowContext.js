// mm/src/store/workflowContext.js
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getWorkflowOptions } from '../api/options';

const WorkflowContext = createContext(null);

const LS_DETAILS_KEY = 'mm_workflow_details_v1';
const LS_BOOK_KEY = 'mm_workflow_book_details_v1';

function safeJsonParse(v, fallback) {
  try { return JSON.parse(v); } catch { return fallback; }
}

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

const BOOK_DEFAULTS = {
  title: '',
  author: '',
  category: '',
  subcategory: '',
};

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

  useEffect(() => {
    localStorage.setItem(LS_DETAILS_KEY, JSON.stringify(details));
  }, [details]);

  useEffect(() => {
    localStorage.setItem(LS_BOOK_KEY, JSON.stringify(bookDetails));
  }, [bookDetails]);

  // ---------- Helpers ----------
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

  const removeFile = (id) => {
    setManuscriptFiles((prev) => prev.filter((f) => f.id !== id));
  };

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

export function useWorkflow() {
  const ctx = useContext(WorkflowContext);
  if (!ctx) {
    throw new Error('useWorkflow must be used inside <WorkflowProvider>');
  }
  return ctx;
}
