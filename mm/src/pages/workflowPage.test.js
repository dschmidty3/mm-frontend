import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import WorkflowPage from './workflowPage';
import { WorkflowProvider } from '../store/workflowContext';
import { getWorkflowOptions } from '../api/options';
import { saveWorkflowFile, removeWorkflowFile, loadWorkflowFiles } from '../utils/fileStore';
import { buildFormattedBook } from '../utils/buildFormattedBook';

jest.mock('../api/options');
jest.mock('../utils/fileStore');
jest.mock('../utils/buildFormattedBook');
// WorkflowPage pulls in PaymentSuccessStep, which (since REACT_APP_API_BASE_URL
// is set in .env) takes the real-backend axios.post verification branch — mock
// it so that unmocked call can't attempt a real network request under jsdom.
jest.mock('axios');

const OPTIONS = {
  ages: [{ id: 'a1', name: 'Adult', categoryId: '' }],
  demographics: [{ id: 'd1', name: 'General', categoryId: '' }],
  channels: [{ id: 'ch1', name: 'Amazon', categoryId: '' }],
  experiences: [{ id: 'e1', name: 'First-time', categoryId: '' }],
  categories: [{ id: 'c1', name: 'Fiction', categoryId: '' }],
  subcategories: [{ id: 's1', name: 'Thriller', categoryId: 'c1' }],
  tags: [{ id: 't1', name: 'Main Manuscript', categoryId: '' }],
};

function makeFile(name = 'book.txt') {
  return new File(['content'], name, { type: 'text/plain' });
}

function renderWorkflow(initialPath = '/workflow/start') {
  // WorkflowPage's own <Routes> use paths relative to a "/workflow" base
  // (e.g. path="start", not path="/workflow/start") — exactly how App.js
  // mounts it in production, via a parent /workflow/* route.
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <WorkflowProvider>
        <Routes>
          <Route path="/workflow/*" element={<WorkflowPage />} />
        </Routes>
      </WorkflowProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  // design/order now persist to localStorage (workflowContext.js) — clear it
  // so state from one test can't leak into the next via a stale lazy init.
  localStorage.clear();
  getWorkflowOptions.mockResolvedValue(OPTIONS);
  loadWorkflowFiles.mockResolvedValue([]);
  saveWorkflowFile.mockResolvedValue(undefined);
  removeWorkflowFile.mockResolvedValue(undefined);
  buildFormattedBook.mockResolvedValue({
    html: '<p>x</p>', css: '', rules: {}, selectedFile: null, warning: '',
    imageWarnings: [], ruleWarnings: [],
  });
});

describe('WorkflowPage routing', () => {
  it('redirects the bare /workflow/* index to /workflow/start', () => {
    renderWorkflow('/workflow');
    expect(screen.getByText('Upload & Organize')).toBeInTheDocument();
  });

  it('redirects an unknown /workflow/* path back to the start of the flow', () => {
    renderWorkflow('/workflow/some-stale-bookmarked-path');
    expect(screen.getByText('Upload & Organize')).toBeInTheDocument();
  });

  it('routes /workflow/payment/success to the Stripe-redirect verification screen', async () => {
    // Regression test: this path previously had no matching Route at all, so
    // the Stripe success redirect landed on a blank page and order.paymentStatus
    // never got set to "paid" — the workflow could never reach a resettable
    // completed state through the real checkout flow.
    renderWorkflow('/workflow/payment/success?session_id=sess_123');
    await waitFor(() => expect(screen.getByText('Payment Confirmed')).toBeInTheDocument());
  });

  it('gates the Upload step\'s Next button until a file is selected', async () => {
    renderWorkflow('/workflow/start');
    // hideNextUpload only hides Next during the "ready" phase (it has its own
    // "Start AI Analysis" CTA instead) — in the initial "select" phase Next is
    // visible but disabled until a file is present.
    expect(screen.getByText('Continue')).toBeDisabled();

    const input = document.querySelector('input[type="file"]');
    await userEvent.upload(input, makeFile());

    await waitFor(() => expect(screen.getByText('Start AI Analysis →')).toBeInTheDocument());
  });

  it('walks Upload -> Design -> Preview -> Details -> Order end to end', async () => {
    renderWorkflow('/workflow/start');

    // --- Upload: select -> ready -> metadata -> Design ---
    const input = document.querySelector('input[type="file"]');
    await userEvent.upload(input, makeFile());
    await waitFor(() => screen.getByText('Start AI Analysis →'));
    userEvent.click(screen.getByText('Start AI Analysis →'));

    await waitFor(() => expect(screen.getByText('Basic Information')).toBeInTheDocument());
    expect(screen.getByText('Continue')).toBeDisabled();

    userEvent.type(screen.getByPlaceholderText('Enter your book title'), 'My Book');
    userEvent.type(screen.getByPlaceholderText('Enter the author name'), 'Jane Doe');
    userEvent.selectOptions(screen.getAllByRole('combobox')[0], 'c1');
    await waitFor(() => screen.getByText('Thriller'));
    userEvent.selectOptions(screen.getAllByRole('combobox')[1], 's1');

    await waitFor(() => expect(screen.getByText('Continue')).not.toBeDisabled());
    userEvent.click(screen.getByText('Continue'));

    // --- Design: typography -> layout -> trim -> summary -> Preview ---
    await waitFor(() => expect(screen.getByText('Design Your Book')).toBeInTheDocument());
    userEvent.click(screen.getByText('Continue')); // typography -> layout
    await waitFor(() => expect(screen.getByText('Layout Density')).toBeInTheDocument());
    userEvent.click(screen.getByText('Continue')); // layout -> trim
    await waitFor(() => expect(screen.getByText('Trim Size')).toBeInTheDocument());
    userEvent.click(screen.getByText('Continue')); // trim -> summary
    await waitFor(() => expect(screen.getByText('Design Summary')).toBeInTheDocument());
    userEvent.click(screen.getByText('Continue')); // summary -> navigate to Preview

    // NOTE: "Preview"/"Order & Download" etc. also appear as plain text in the
    // always-visible stepper nav (rendered on every step), so a bare getByText
    // would falsely match before real navigation happens — these all target
    // the page's own <h1> heading instead, which is unique per route.
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Preview' })).toBeInTheDocument());
    expect(screen.getByText('Continue')).not.toBeDisabled(); // Preview always allows proceeding
    userEvent.click(screen.getByText('Continue'));

    // --- Details: gated on name/age/demographics/channels ---
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Book Details' })).toBeInTheDocument());
    expect(screen.getByText('Continue')).toBeDisabled();

    userEvent.type(screen.getByPlaceholderText('First name'), 'Jane');
    userEvent.type(screen.getByPlaceholderText('Last name'), 'Doe');
    userEvent.click(screen.getByText('Adult'));
    userEvent.click(screen.getByText('General'));
    userEvent.click(screen.getByText('Amazon'));

    await waitFor(() => expect(screen.getByText('Continue')).not.toBeDisabled());
    userEvent.click(screen.getByText('Continue'));

    // --- Order: final step, Next is hidden entirely ---
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Order & Download' })).toBeInTheDocument());
    expect(screen.queryByText('Continue')).not.toBeInTheDocument();
  }, 15000);
});
