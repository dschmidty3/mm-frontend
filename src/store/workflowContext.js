import React, { createContext, useContext, useState } from 'react';

const WorkflowContext = createContext();

export const WorkflowProvider = ({ children }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [bookDetails, setBookDetails] = useState({});
  const [manuscriptFiles, setManuscriptFiles] = useState([]); // file metadata
  const [preferences, setPreferences] = useState({});

  const addFile = (fileMeta) => setManuscriptFiles((s) => [...s, fileMeta]);
  const removeFile = (id) =>
    setManuscriptFiles((s) => s.filter((f) => f.id !== id));

  return (
    <WorkflowContext.Provider
      value={{
        currentStep,
        setCurrentStep,
        bookDetails,
        setBookDetails,
        manuscriptFiles,
        addFile,
        removeFile,
        preferences,
        setPreferences,
      }}
    >
      {children}
    </WorkflowContext.Provider>
  );
};

export const useWorkflow = () => useContext(WorkflowContext);
