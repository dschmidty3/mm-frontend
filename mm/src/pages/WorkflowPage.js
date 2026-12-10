// mm/src/pages/workflowPage.js
// Nested router that renders each workflow step inside WorkflowContainer at /workflow/*.
// Owns all step-level canProceed gating logic and onNext/onPrevious handlers.
// Imported by App.js and rendered at the /workflow/* route.
import React, { useMemo } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';

import WorkflowContainer from '../components/WorkflowContainer';
import UploadStep from '../steps/UploadStep';
import DesignStep from '../steps/designStep';
import PreviewStep from '../steps/PreviewStep';
import DetailsStep from '../steps/DetailsStep';
import CompleteOrderStep from '../steps/completeOrderStep';
import PaymentSuccessStep from '../steps/paymentSuccessStep';
import { useWorkflow } from '../store/workflowContext';

// Top-level page component for the multi-step workflow; mounted once by App.js at /workflow/*
const WorkflowPage = () => {
  const nav = useNavigate();

  const {
    manuscriptFiles,
    uploadPhase,
    setUploadPhase,
    bookDetails,
    design,
    setDesign,
    details,
    order,
  } = useWorkflow();

  // ---- STEP 1: Upload gating ----
  // True when at least one file has been stored — enables the Next button in select/metadata phases
  const hasFiles = !!(manuscriptFiles && manuscriptFiles.length > 0);

  const isSelect = uploadPhase === 'select';
  const isReady = uploadPhase === 'ready';
  const isMeta = uploadPhase === 'metadata';

  // All four required metadata fields must be non-empty before the user can advance from metadata phase
  const metaComplete = useMemo(() => {
    if (!isMeta) return false;

    const t = (bookDetails?.title || '').trim();
    const a = (bookDetails?.author || '').trim();
    const c = (bookDetails?.category || '').trim();
    const s = (bookDetails?.subcategory || '').trim();

    return t.length > 0 && a.length > 0 && c.length > 0 && s.length > 0;
  }, [isMeta, bookDetails]);

  const hideNextUpload = isReady;
  const canProceedUpload = isMeta ? metaComplete : hasFiles;

  // Steps through the three upload sub-phases (select → ready → metadata) before navigating to design
  const handleUploadNext = () => {
    if (isSelect) {
      if (hasFiles) setUploadPhase('ready');
      return;
    }

    if (isReady) {
      setUploadPhase('metadata');
      return;
    }

    if (isMeta) {
      // Pre-mark design as analyzed so DesignStep skips the "analyzing" spinner on first visit
      setDesign({
        ...(design || {}),
        analyzed: true,
        stage: 'typography',
      });
      nav('/workflow/design');
    }
  };

  const handleUploadPrevious = () => {
    if (isMeta) return setUploadPhase('ready');
    if (isReady) return setUploadPhase('select');
    nav('/');
  };

  // ---- STEP 2: Design mini-wizard ----
  // Advances through typography → layout → trim → summary stages before navigating to Preview
  const handleDesignNext = () => {
    if (!design) return;

    if (design.stage === 'typography') return setDesign({ ...design, stage: 'layout' });
    if (design.stage === 'layout') return setDesign({ ...design, stage: 'trim' });
    if (design.stage === 'trim') return setDesign({ ...design, stage: 'summary' });

    if (design.stage === 'summary') nav('/workflow/preview');
  };

  const handleDesignPrevious = () => {
    if (!design) return nav('/workflow/start');

    if (design.stage === 'summary') return setDesign({ ...design, stage: 'trim' });
    if (design.stage === 'trim') return setDesign({ ...design, stage: 'layout' });
    if (design.stage === 'layout') return setDesign({ ...design, stage: 'typography' });

    if (design.stage === 'typography') nav('/workflow/start');
  };

  const canProceedDesign = true;

  // ---- STEP 4: Details gating (required fields) ----
  // First name, last name, at least one age range, one demographic, and one channel are all required
  const canProceedDetails = useMemo(() => {
    const fn = (details?.firstName || '').trim();
    const ln = (details?.lastName || '').trim();
    const ages = Array.isArray(details?.ageRanges) ? details.ageRanges : [];
    const demos = Array.isArray(details?.demographics) ? details.demographics : [];
    const chans = Array.isArray(details?.distributionChannels) ? details.distributionChannels : [];

    return fn.length > 0 && ln.length > 0 && ages.length > 0 && demos.length > 0 && chans.length > 0;
  }, [details]);

  // ---- STEP 5: Order gating ----
  // Requires both a selected package and a delivery email — actual payment is handled inside CompleteOrderStep
  const canProceedOrder = useMemo(() => {
    const pkg = (order?.packageId || '').trim();
    const email = (order?.deliveryEmail || '').trim();
    return pkg.length > 0 && email.length > 0;
  }, [order]);

  return (
    <Routes>
      {/* Upload & Organize */}
      <Route
        path="start"
        element={
          <WorkflowContainer
            title="Upload & Organize"
            description="Upload your manuscript files and organize them for formatting"
            step={1}
            hideNext={hideNextUpload}
            canProceed={canProceedUpload}
            onNext={handleUploadNext}
            disableSavePrompt={true}
            onPrevious={handleUploadPrevious}
          >
            <UploadStep />
          </WorkflowContainer>
        }
      />

      {/* Design */}
      <Route
        path="design"
        element={
          <WorkflowContainer
            title="Design Your Book"
            description="Customize typography, layout, and format with AI-powered recommendations"
            step={2}
            canProceed={canProceedDesign}
            onNext={handleDesignNext}
            onPrevious={handleDesignPrevious}
          >
            <DesignStep />
          </WorkflowContainer>
        }
      />

      {/* Preview */}
      <Route
        path="preview"
        element={
          <WorkflowContainer
            title="Preview"
            description="Check how pages will look with your chosen design"
            step={3}
            canProceed={true}
            onPrevious={() => nav('/workflow/design')}
            onNext={() => nav('/workflow/details')}
          >
            <PreviewStep />
          </WorkflowContainer>
        }
      />

      {/* Details */}
      <Route
        path="details"
        element={
          <WorkflowContainer
            title="Book Details"
            description="Complete your book information for publishing requirements"
            step={4}
            canProceed={canProceedDetails}
            onPrevious={() => nav('/workflow/preview')}
            onNext={() => nav('/workflow/order')}
          >
            <DetailsStep />
          </WorkflowContainer>
        }
      />

      {/* FINAL STEP: Order + Download */}
      <Route
        path="order"
        element={
          <WorkflowContainer
            title="Order & Download"
            description="Choose your package, pay securely, then download your files"
            step={5}
            canProceed={canProceedOrder}
            onPrevious={() => nav('/workflow/details')}
            hideNext={true}   // final screen: no “Continue”
          >
            <CompleteOrderStep />
          </WorkflowContainer>
        }
      />

      {/* Stripe redirects here after checkout — this is what actually marks
          order.paymentStatus as "paid". It was previously unrouted, so the
          real checkout flow landed on a blank page and the order could
          never reach a paid/resettable state. No WorkflowContainer chrome:
          this is a transient verification screen, not a numbered step. */}
      <Route path="payment/success" element={<PaymentSuccessStep />} />

      <Route index element={<Navigate to="start" replace />} />
      {/* Anything else under /workflow/* (e.g. a stale bookmark) goes back to the
          start of the flow. Must be an ABSOLUTE target: resolving the relative
          "start" from within a "*" wildcard match appends onto the unmatched
          splat segment instead of replacing it, causing an infinite redirect
          loop (.../foo/start/start/start/...) rather than landing on /workflow/start. */}
      <Route path="*" element={<Navigate to="/workflow/start" replace />} />
    </Routes>
  );
};

export default WorkflowPage;
