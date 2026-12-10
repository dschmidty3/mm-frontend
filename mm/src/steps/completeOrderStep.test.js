import React, { useEffect } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import CompleteOrderStep from './completeOrderStep';
import { WorkflowProvider, useWorkflow } from '../store/workflowContext';
import { getWorkflowOptions } from '../api/options';
import { isSignedIn, getUserEmail } from '../utils/auth';
import { getPendingCheckout, clearPendingCheckout } from '../utils/pendingCheckout';
import { loadWorkflowFiles, clearWorkflowFiles } from '../utils/fileStore';
import { uploadDocuments } from '../api/uploadDocuments';
import { createCheckoutSession } from '../api/checkout';
import { buildFormattedBook } from '../utils/buildFormattedBook';
import { printFormattedBook, requestBackendConversion, downloadFormattedHtml } from '../utils/exportBook';

jest.mock('../api/options');
jest.mock('../utils/auth');
jest.mock('../utils/pendingCheckout');
jest.mock('../utils/fileStore');
jest.mock('../api/uploadDocuments');
jest.mock('../api/checkout');
jest.mock('../utils/buildFormattedBook');
jest.mock('../utils/exportBook');

function Seed({ order, bookDetails, children }) {
  const { setOrder, setBookDetails } = useWorkflow();
  useEffect(() => {
    if (order) setOrder((o) => ({ ...o, ...order }));
    if (bookDetails) setBookDetails((b) => ({ ...b, ...bookDetails }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return children;
}

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function renderStep({ order, bookDetails } = {}) {
  return render(
    <MemoryRouter>
      <WorkflowProvider>
        <Seed order={order} bookDetails={bookDetails}>
          <CompleteOrderStep />
        </Seed>
      </WorkflowProvider>
      <LocationProbe />
    </MemoryRouter>
  );
}

const FILES = [{ id: 'f1', name: 'book.docx', size: 2048, tag: 'Main Manuscript', file: new File(['x'], 'book.docx') }];

beforeEach(() => {
  jest.clearAllMocks();
  // design/order now persist to localStorage (workflowContext.js) — clear it
  // so one test's seeded order/design state can't leak into the next.
  localStorage.clear();
  getWorkflowOptions.mockResolvedValue({
    ages: [], categories: [], channels: [], demographics: [], experiences: [], subcategories: [], tags: [],
  });
  isSignedIn.mockReturnValue(true);
  getUserEmail.mockReturnValue('');
  getPendingCheckout.mockReturnValue(null);
  loadWorkflowFiles.mockResolvedValue(FILES);
  uploadDocuments.mockResolvedValue({ success: true, data: {} });
  createCheckoutSession.mockResolvedValue({ data: { checkoutUrl: 'https://stripe.test/session' } });
  clearWorkflowFiles.mockResolvedValue(undefined);
  // window.location.assign is read-only in jsdom — spyOn can't touch it, so
  // the whole location object is replaced with a configurable mock instead.
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...window.location, assign: jest.fn() },
  });
  // jsdom doesn't implement these either — needed for the EPUB success path's
  // direct anchor-click download (not just the backend-conversion call).
  window.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
  window.URL.revokeObjectURL = jest.fn();

  buildFormattedBook.mockResolvedValue({
    html: '<h1>Book</h1>', css: '@page{}', rules: {}, selectedFile: FILES[0], warning: '',
  });
  printFormattedBook.mockResolvedValue(undefined);
  requestBackendConversion.mockResolvedValue(new Blob(['epub-bytes']));
  downloadFormattedHtml.mockImplementation(() => {});
});

describe('CompleteOrderStep — not paid', () => {
  it('lists the files that will be uploaded', async () => {
    renderStep();
    expect(await screen.findByText('book.docx')).toBeInTheDocument();
    expect(screen.getByText(/2.00 KB/)).toBeInTheDocument();
  });

  it('shows a message when there are no files', async () => {
    loadWorkflowFiles.mockResolvedValue([]);
    renderStep();
    expect(await screen.findByText(/No files found/i)).toBeInTheDocument();
  });

  it('treats an idle-expired session as having no files, rather than racing the provider\'s IndexedDB clear', async () => {
    localStorage.setItem('mm_workflow_last_active_v1', String(Date.now() - 2 * 24 * 60 * 60 * 1000));
    renderStep();
    expect(await screen.findByText(/No files found/i)).toBeInTheDocument();
    expect(loadWorkflowFiles).not.toHaveBeenCalled();
  });

  it('refresh button re-fetches the file list', async () => {
    renderStep();
    await screen.findByText('book.docx');
    loadWorkflowFiles.mockResolvedValue([]);

    userEvent.click(screen.getByText('Refresh'));

    await waitFor(() => expect(screen.getByText(/No files found/i)).toBeInTheDocument());
  });

  it('renders the package selector and order summary', async () => {
    renderStep({ bookDetails: { title: 'My Book' } });
    await screen.findByText('book.docx');
    expect(screen.getByText('Choose Your Package')).toBeInTheDocument();
    expect(screen.getByText('Order Summary')).toBeInTheDocument();
    expect(screen.getByText('My Book')).toBeInTheDocument();
  });

  it('paying uploads files, creates a checkout session, and redirects', async () => {
    renderStep({ order: { deliveryEmail: 'a@b.com' } });
    await screen.findByText('book.docx');

    userEvent.click(screen.getByRole('button', { name: /Pay \$99/ }));

    await waitFor(() => expect(uploadDocuments).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(createCheckoutSession).toHaveBeenCalled());
    await waitFor(() => expect(window.location.assign).toHaveBeenCalledWith('https://stripe.test/session'));
  });

  it('shows an error and does not redirect when the upload fails', async () => {
    uploadDocuments.mockResolvedValue({ success: false, error: 'server rejected file', status: 500 });
    renderStep({ order: { deliveryEmail: 'a@b.com' } });
    await screen.findByText('book.docx');

    userEvent.click(screen.getByRole('button', { name: /Pay \$99/ }));

    expect(await screen.findByText(/server rejected file/i)).toBeInTheDocument();
    expect(createCheckoutSession).not.toHaveBeenCalled();
    expect(window.location.assign).not.toHaveBeenCalled();
  });

  it('auto-resumes a pending checkout once signed in', async () => {
    getPendingCheckout.mockReturnValue({
      packageId: 'premium', amount: 199, deliveryEmail: 'resume@b.com', payload: {},
    });

    renderStep();

    await waitFor(() => expect(uploadDocuments).toHaveBeenCalled());
    await waitFor(() => expect(createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({ packageId: 'premium', amount: 199, deliveryEmail: 'resume@b.com' })
    ));
    await waitFor(() => expect(clearPendingCheckout).toHaveBeenCalled());
  });
});

describe('CompleteOrderStep — paid', () => {
  it('shows the Order Complete view with PDF/EPUB download buttons', async () => {
    renderStep({ order: { paymentStatus: 'paid', packageId: 'standard' } });
    expect(await screen.findByText('Order Complete ✅')).toBeInTheDocument();
    expect(screen.getByText('Download PDF')).toBeInTheDocument();
    expect(screen.getByText('Download EPUB')).toBeInTheDocument();
  });

  it('Download PDF runs the formatting pipeline and prints', async () => {
    renderStep({ order: { paymentStatus: 'paid' }, bookDetails: { title: 'My Book' } });
    await screen.findByText('Order Complete ✅');

    userEvent.click(screen.getByText('Download PDF'));

    await waitFor(() => expect(buildFormattedBook).toHaveBeenCalled());
    await waitFor(() => expect(printFormattedBook).toHaveBeenCalledWith(
      expect.objectContaining({ html: '<h1>Book</h1>', css: '@page{}', title: 'My Book' })
    ));
  });

  it('does NOT clear stored files after a PDF download, so EPUB can still be downloaded from the same order', async () => {
    renderStep({ order: { paymentStatus: 'paid' } });
    await screen.findByText('Order Complete ✅');

    userEvent.click(screen.getByText('Download PDF'));
    await waitFor(() => expect(printFormattedBook).toHaveBeenCalled());
    expect(clearWorkflowFiles).not.toHaveBeenCalled();

    userEvent.click(screen.getByText('Download EPUB'));
    await waitFor(() => expect(requestBackendConversion).toHaveBeenCalled());
  });

  it('Download EPUB calls requestBackendConversion with the assembled book', async () => {
    renderStep({ order: { paymentStatus: 'paid' } });
    await screen.findByText('Order Complete ✅');

    userEvent.click(screen.getByText('Download EPUB'));

    await waitFor(() => expect(requestBackendConversion).toHaveBeenCalledWith(
      expect.objectContaining({ html: '<h1>Book</h1>', css: '@page{}', format: 'epub' })
    ));
    await waitFor(() => expect(window.URL.createObjectURL).toHaveBeenCalled());
    // The HTML fallback path must NOT have also run on the success path.
    expect(downloadFormattedHtml).not.toHaveBeenCalled();
  });

  it('Download EPUB falls back to a formatted-HTML download if the backend conversion fails', async () => {
    requestBackendConversion.mockRejectedValue(new Error('not implemented yet'));
    renderStep({ order: { paymentStatus: 'paid' } });
    await screen.findByText('Order Complete ✅');

    userEvent.click(screen.getByText('Download EPUB'));

    await waitFor(() => expect(downloadFormattedHtml).toHaveBeenCalled());
  });

  it('shows an error message if the PDF pipeline fails', async () => {
    buildFormattedBook.mockRejectedValue(new Error('extraction failed'));
    renderStep({ order: { paymentStatus: 'paid' } });
    await screen.findByText('Order Complete ✅');

    userEvent.click(screen.getByText('Download PDF'));

    expect(await screen.findByText(/extraction failed/i)).toBeInTheDocument();
  });

  it('"Start a New Book" clears stored files and navigates to /workflow/start', async () => {
    renderStep({ order: { paymentStatus: 'paid' }, bookDetails: { title: 'My Book' } });
    await screen.findByText('Order Complete ✅');

    userEvent.click(screen.getByText('Start a New Book'));

    await waitFor(() => expect(clearWorkflowFiles).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/start'));
  });
});
