import { useEffect } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import WorkflowContainer from './WorkflowContainer';
import { WorkflowProvider, useWorkflow } from '../store/workflowContext';
import { isSignedIn } from '../utils/auth';
import { getWorkflowOptions } from '../api/options';

jest.mock('../utils/auth');
jest.mock('../api/options');

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function renderContainer(props = {}, { route = '/workflow/start', withLocationDisplay = true } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <WorkflowProvider>
        <Routes>
          <Route
            path="*"
            element={
              <>
                <WorkflowContainer title="Upload" description="desc" step={1} {...props}>
                  <div>child content</div>
                </WorkflowContainer>
                {withLocationDisplay ? <LocationDisplay /> : null}
              </>
            }
          />
        </Routes>
      </WorkflowProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  // design/order now persist to localStorage (workflowContext.js) — clear it
  // so one test's progress/paid-order state can't leak into the next.
  localStorage.clear();
  isSignedIn.mockReturnValue(true);
  getWorkflowOptions.mockResolvedValue({
    ages: [], categories: [], channels: [], demographics: [], experiences: [], subcategories: [], tags: [],
  });
});

describe('WorkflowContainer', () => {
  it('renders the title, description, and step children', () => {
    // A distinct title avoids colliding with the stepper's own "Upload" label.
    renderContainer({ title: 'Design Your Book', step: 2 });
    expect(screen.getByRole('heading', { name: 'Design Your Book' })).toBeInTheDocument();
    expect(screen.getByText('desc')).toBeInTheDocument();
    expect(screen.getByText('child content')).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 5')).toBeInTheDocument();
  });

  it('renders all five steps in the stepper', () => {
    renderContainer();
    ['Upload', 'Design', 'Preview', 'Details', 'Order & Download'].forEach((label) => {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    });
  });

  it('labels the Previous button "Back to Home" on step 1, "Previous" otherwise', () => {
    const { unmount } = renderContainer({ step: 1 });
    expect(screen.getByText('Back to Home')).toBeInTheDocument();
    unmount();

    renderContainer({ step: 2 });
    expect(screen.getByText('Previous')).toBeInTheDocument();
  });

  it('labels the Next button "Complete" on the final step, "Continue" otherwise', () => {
    const { unmount } = renderContainer({ step: 5, canProceed: true });
    expect(screen.getByText('Complete')).toBeInTheDocument();
    unmount();

    renderContainer({ step: 2, canProceed: true });
    expect(screen.getByText('Continue')).toBeInTheDocument();
  });

  it('disables the Next button when canProceed is false', () => {
    renderContainer({ step: 2, canProceed: false });
    expect(screen.getByText('Continue').closest('button')).toBeDisabled();
  });

  it('hides the Next/Previous buttons when hideNext/hidePrevious are set', () => {
    renderContainer({ step: 2, hideNext: true, hidePrevious: true });
    expect(screen.queryByText('Continue')).not.toBeInTheDocument();
    expect(screen.queryByText('Previous')).not.toBeInTheDocument();
  });

  it('calls a custom onNext instead of navigating when canProceed is true', () => {
    const onNext = jest.fn();
    renderContainer({ step: 2, canProceed: true, onNext, disableSavePrompt: true });
    userEvent.click(screen.getByText('Continue'));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('calls a custom onPrevious instead of navigating', () => {
    const onPrevious = jest.fn();
    renderContainer({ step: 2, onPrevious });
    userEvent.click(screen.getByText('Previous'));
    expect(onPrevious).toHaveBeenCalledTimes(1);
  });

  it('navigates to the next step route when no onNext is given', () => {
    renderContainer({ step: 1, canProceed: true, disableSavePrompt: true });
    userEvent.click(screen.getByText('Continue'));
    expect(screen.getByTestId('location')).toHaveTextContent('/workflow/design');
  });

  it('navigates to the previous step route when no onPrevious is given', () => {
    renderContainer({ step: 2 });
    userEvent.click(screen.getByText('Previous'));
    expect(screen.getByTestId('location')).toHaveTextContent('/workflow/start');
  });

  it('navigates home from step 1 Previous when there is no onPrevious', () => {
    renderContainer({ step: 1 });
    userEvent.click(screen.getByText('Back to Home'));
    expect(screen.getByTestId('location')).toHaveTextContent('/');
  });

  describe('save-progress prompt gating (step 1, signed out, has progress)', () => {
    function WithTitle({ children }) {
      const { setBookDetails } = useWorkflow();
      useEffect(() => {
        setBookDetails((prev) => ({ ...prev, title: 'Has progress' }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return children;
    }

    it('shows the save prompt instead of advancing when signed out with progress on step 1', () => {
      isSignedIn.mockReturnValue(false);

      render(
        <MemoryRouter initialEntries={['/workflow/start']}>
          <WorkflowProvider>
            <Routes>
              <Route
                path="*"
                element={
                  <WithTitle>
                    <WorkflowContainer title="Upload" description="d" step={1} canProceed={true}>
                      <div>content</div>
                    </WorkflowContainer>
                  </WithTitle>
                }
              />
            </Routes>
          </WorkflowProvider>
        </MemoryRouter>
      );

      userEvent.click(screen.getByText('Continue'));
      expect(screen.getByRole('heading', { name: /Save your progress/i })).toBeInTheDocument();
    });

    it('does not show the save prompt when disableSavePrompt is set', () => {
      isSignedIn.mockReturnValue(false);

      render(
        <MemoryRouter initialEntries={['/workflow/start']}>
          <WorkflowProvider>
            <Routes>
              <Route
                path="*"
                element={
                  <WithTitle>
                    <WorkflowContainer title="Upload" description="d" step={1} canProceed={true} disableSavePrompt>
                      <div>content</div>
                    </WorkflowContainer>
                  </WithTitle>
                }
              />
            </Routes>
          </WorkflowProvider>
        </MemoryRouter>
      );

      userEvent.click(screen.getByText('Continue'));
      expect(screen.queryByRole('heading', { name: /Save your progress/i })).not.toBeInTheDocument();
    });
  });
});
