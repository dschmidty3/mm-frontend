import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import WorkflowPage from './pages/WorkflowPage';
import { WorkflowProvider } from './store/workflowContext';

function App() {
  return (
    <WorkflowProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/workflow/*" element={<WorkflowPage />} />
      </Routes>
    </WorkflowProvider>
  );
}

export default App;
