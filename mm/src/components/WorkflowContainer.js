import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useWorkflow } from '../store/workflowContext';
import SaveProgressPrompt from './SaveProgressPrompt';
import Progress from './ui/Progress';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const steps = [
  { num: 1, label: 'Upload', route: '/workflow/start' },
  { num: 2, label: 'Design', route: '/workflow/design' },
  { num: 3, label: 'Preview', route: '/workflow/preview' },
  { num: 4, label: 'Details', route: '/workflow/details' },
  { num: 5, label: 'Download', route: '/workflow/download' },
];

function WorkflowContainer({
  children,
  title,
  description,
  step,
  canProceed = false,
  onNext,
  onPrevious,
  hideNext = false,
  disableSavePrompt = false, // NEW: skip the save modal on this page when true
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { setCurrentStep, bookDetails, manuscriptFiles, preferences } = useWorkflow();
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const totalSteps = steps.length;

  useEffect(() => { setCurrentStep(step); }, [step, setCurrentStep]);

  const progressPercentage = Math.round((step / totalSteps) * 100);

  const hasProgress = () =>
    Object.keys(bookDetails || {}).length > 0 ||
    (manuscriptFiles || []).length > 0 ||
    Object.keys(preferences || {}).length > 0;

  const proceed = () => {
    if (onNext) {
      onNext();
      return;
    }
    if (step < totalSteps) {
      navigate(steps[step].route);
    }
  };

  const handleNext = () => {
    const isAuthenticated = false;
    // Only show modal on step 1 when not disabled
    if (!disableSavePrompt && !isAuthenticated && hasProgress() && step === 1) {
      setShowSavePrompt(true);
      return;
    }
    proceed();
  };

  const handlePrevious = () => {
    if (onPrevious) {
      onPrevious();
      return;
    }
    if (step > 1) navigate(steps[step - 2].route);
    else navigate('/');
  };

  const handleSaveAndContinue = () => {
    setShowSavePrompt(false);
    proceed(); // actually advance now
  };

  const showNext = hideNext !== true;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-50 to-slate-100">
      <div className="container mx-auto px-4 py-10 max-w-6xl">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-4xl font-extrabold text-slate-900 mb-2 tracking-tight">{title}</h1>
              <p className="text-lg text-slate-500">{description}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-500 mb-2">Step {step} of {totalSteps}</p>
              <div className="w-64"><Progress value={progressPercentage} /></div>
            </div>
          </div>

          <div className="flex items-center justify-center space-x-4 mb-8">
            {steps.map((s, i) => (
              <div key={s.num} className="flex items-center flex-1">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-colors
                  ${s.num <= step ? 'bg-blue-600 text-white' : s.num === step + 1 ? 'bg-sky-100 text-sky-600' : 'bg-slate-100 text-slate-500'}`}>
                  {s.num}
                </div>
                <span className="ml-3 text-sm font-medium hidden sm:block text-slate-600">{s.label}</span>
                {i < steps.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-4 ${s.num < step ? 'bg-blue-600' : 'bg-slate-200'}`} />
                )}
              </div>
            ))}
          </div>
        </div>

        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.28 }}
        >
          <div className="bg-white rounded-2xl shadow-sm p-8 mb-8">
            {children}
          </div>
        </motion.div>

        <div className="flex justify-between items-center">
          <button
            onClick={handlePrevious}
            className="inline-flex items-center px-4 py-2 rounded-md border border-slate-200 bg-white text-slate-700"
          >
            <ChevronLeft className="w-4 h-4 mr-2" /> <span>Previous</span>
          </button>

          {showNext && (
            <button
              onClick={handleNext}
              disabled={!canProceed}
              className={`inline-flex items-center px-5 py-2 rounded-md text-white ${
                canProceed ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-300'
              }`}
            >
              <span className="mr-2">{step === totalSteps ? 'Complete' : 'Continue'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <SaveProgressPrompt
        isOpen={showSavePrompt}
        onClose={() => setShowSavePrompt(false)}
        onSaveWithoutAccount={handleSaveAndContinue} // <-- now advances
      />
    </div>
  );
}

export default WorkflowContainer;

