import React from 'react';
import { Routes, Route } from 'react-router-dom';
import WorkflowContainer from '../components/WorkflowContainer';
import UploadStep from '../steps/UploadStep';
import DesignStep from '../steps/DesignStep';
import PreviewStep from '../steps/PreviewStage';
import DetailsStep from '../steps/DetailsStep';
import DownloadStep from '../steps/DownloadStep';

const WorkflowPage = () => {
  return (
    <Routes>
      <Route path="start" element={
        <WorkflowContainer title="Upload & Organize" description="Upload your manuscript files and organize them for formatting" step={1} canProceed={true}>
          <UploadStep />
        </WorkflowContainer>
      } />
      <Route path="design" element={
        <WorkflowContainer title="Design Your Book" description="Select cover, fonts, and layout options" step={2} canProceed={true}>
          <DesignStep />
        </WorkflowContainer>
      } />
      <Route path="preview" element={
        <WorkflowContainer title="Preview" description="Check how pages will look" step={3} canProceed={true}>
          <PreviewStep />
        </WorkflowContainer>
      } />
      <Route path="details" element={
        <WorkflowContainer title="Details" description="Add book metadata and publishing options" step={4} canProceed={true}>
          <DetailsStep />
        </WorkflowContainer>
      } />
      {/* order summary */}
+      {/* order submission/payment */}
      <Route path="download" element={
        <WorkflowContainer title="Download" description="Download formatted files and upload packages" step={5} canProceed={true}>
          <DownloadStep />
        </WorkflowContainer>
      } />
      {/* <Route index element={<UploadStep />} /> */}
    </Routes>
  );
};

export default WorkflowPage;
