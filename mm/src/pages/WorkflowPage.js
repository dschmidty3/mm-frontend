// mm/src/pages/workflowPage.js
import React from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';

import WorkflowContainer from '../components/WorkflowContainer';
import UploadStep from '../steps/uploadStep';
import DesignStep from '../steps/designStep';
import PreviewStep from '../steps/previewStage';
import DetailsStep from '../steps/detailsStep';
import DownloadStep from '../steps/downloadStep';
import { useWorkflow } from '../store/workflowContext';

const WorkflowPage = () => {
  const nav = useNavigate();
  const { manuscriptFiles, design, setDesign } = useWorkflow();

  // STEP 1: Upload
  const canProceedUpload = manuscriptFiles && manuscriptFiles.length > 0;

  // STEP 2: Design — internal mini-wizard
  const handleDesignNext = () => {
    if (!design) return;

    if (design.stage === 'typography') {
      setDesign({ ...design, stage: 'layout' });
      return;
    }

    if (design.stage === 'layout') {
      setDesign({ ...design, stage: 'trim' });
      return;
    }

    if (design.stage === 'trim') {
      setDesign({ ...design, stage: 'summary' });
      return;
    }

    // summary -> Preview route
    if (design.stage === 'summary') {
      nav('/workflow/preview');
    }
  };

  const handleDesignPrevious = () => {
    if (!design) {
      nav('/workflow/start');
      return;
    }

    if (design.stage === 'summary') {
      setDesign({ ...design, stage: 'trim' });
      return;
    }

    if (design.stage === 'trim') {
      setDesign({ ...design, stage: 'layout' });
      return;
    }

    if (design.stage === 'layout') {
      setDesign({ ...design, stage: 'typography' });
      return;
    }

    // typography -> Upload
    if (design.stage === 'typography') {
      nav('/workflow/start');
    }
  };

  const canProceedDesign = true;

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
            hideNext={false}
            canProceed={canProceedUpload}
            disableSavePrompt={true}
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
            title="Details"
            description="Add book metadata and publishing options"
            step={4}
            canProceed={true}
          >
            <DetailsStep />
          </WorkflowContainer>
        }
      />

      {/* Download */}
      <Route
        path="download"
        element={
          <WorkflowContainer
            title="Download"
            description="Download formatted files and upload packages"
            step={5}
            canProceed={true}
          >
            <DownloadStep />
          </WorkflowContainer>
        }
      />

      {/* Default /workflow → /workflow/start */}
      <Route index element={<Navigate to="start" replace />} />
    </Routes>
  );
};

export default WorkflowPage;
