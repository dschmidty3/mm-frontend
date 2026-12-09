import React, { useEffect } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import DownloadStep from './DownloadStep';
import { WorkflowProvider, useWorkflow } from '../store/workflowContext';
import { getWorkflowOptions } from '../api/options';
import { loadWorkflowFiles, clearWorkflowFiles } from '../utils/fileStore';
import { buildFormattedBook } from '../utils/buildFormattedBook';
import { printFormattedBook, requestBackendConversion, downloadFormattedHtml } from '../utils/exportBook';

jest.mock('../api/options');
jest.mock('../utils/fileStore');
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
          <DownloadStep />
        </Seed>
      </WorkflowProvider>
      <LocationProbe />
    </MemoryRouter>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  // design/order now persist to localStorage (workflowContext.js) — clear it
  // so one test's seeded order/design state can't leak into the next.
  localStorage.clear();
  getWorkflowOptions.mockResolvedValue({
    ages: [], categories: [], channels: [], demographics: [], experiences: [], subcategories: [], tags: [],
  });
  loadWorkflowFiles.mockResolvedValue([{ id: 'f1', name: 'book.docx' }]);
  clearWorkflowFiles.mockResolvedValue(undefined);
  buildFormattedBook.mockResolvedValue({ html: '<h1>Book</h1>', css: '@page{}', rules: {}, warning: '' });
  printFormattedBook.mockResolvedValue(undefined);
  requestBackendConversion.mockResolvedValue(new Blob(['epub-bytes']));
  downloadFormattedHtml.mockImplementation(() => {});
  window.URL.createObjectURL = jest.fn(() => 'blob:mock-url');
  window.URL.revokeObjectURL = jest.fn();
});

describe('DownloadStep — unpaid', () => {
  it('shows a payment-required message and a link back to Order', () => {
    renderStep({ order: { paymentStatus: 'idle' } });
    expect(screen.getByText('Payment Required')).toBeInTheDocument();
    expect(screen.getByText('Go to Order')).toBeInTheDocument();
  });
});

describe('DownloadStep — paid', () => {
  it('renders download buttons once paid', () => {
    renderStep({ order: { paymentStatus: 'paid' } });
    expect(screen.getByText('Download Your Files')).toBeInTheDocument();
    expect(screen.getByText('Download PDF')).toBeInTheDocument();
    expect(screen.getByText('Download EPUB')).toBeInTheDocument();
  });

  it('Download PDF runs the pipeline and prints', async () => {
    renderStep({ order: { paymentStatus: 'paid' }, bookDetails: { title: 'My Book' } });

    userEvent.click(screen.getByText('Download PDF'));

    await waitFor(() => expect(printFormattedBook).toHaveBeenCalledWith(
      expect.objectContaining({ html: '<h1>Book</h1>', css: '@page{}', title: 'My Book' })
    ));
  });

  it('does NOT clear stored files after a PDF download, so EPUB can still be downloaded from the same order', async () => {
    renderStep({ order: { paymentStatus: 'paid' } });

    userEvent.click(screen.getByText('Download PDF'));
    await waitFor(() => expect(printFormattedBook).toHaveBeenCalled());
    expect(clearWorkflowFiles).not.toHaveBeenCalled();

    userEvent.click(screen.getByText('Download EPUB'));
    await waitFor(() => expect(requestBackendConversion).toHaveBeenCalled());
  });

  it('shows an error message if the PDF pipeline fails', async () => {
    buildFormattedBook.mockResolvedValue({ html: '', css: '', rules: {}, warning: 'No manuscript file uploaded yet.' });
    renderStep({ order: { paymentStatus: 'paid' } });

    userEvent.click(screen.getByText('Download PDF'));

    expect(await screen.findByText('No manuscript file uploaded yet.')).toBeInTheDocument();
  });

  it('Download EPUB succeeds via the backend conversion path', async () => {
    renderStep({ order: { paymentStatus: 'paid' } });

    userEvent.click(screen.getByText('Download EPUB'));

    await waitFor(() => expect(requestBackendConversion).toHaveBeenCalledWith(
      expect.objectContaining({ format: 'epub' })
    ));
    await waitFor(() => expect(window.URL.createObjectURL).toHaveBeenCalled());
    expect(downloadFormattedHtml).not.toHaveBeenCalled();
  });

  it('Download EPUB falls back to formatted-HTML download on backend failure', async () => {
    requestBackendConversion.mockRejectedValue(new Error('not implemented'));
    renderStep({ order: { paymentStatus: 'paid' } });

    userEvent.click(screen.getByText('Download EPUB'));

    await waitFor(() => expect(downloadFormattedHtml).toHaveBeenCalled());
  });

  it('"Start a New Book" clears stored files and navigates to /workflow/start', async () => {
    renderStep({ order: { paymentStatus: 'paid' }, bookDetails: { title: 'My Book' } });

    userEvent.click(screen.getByText('Start a New Book'));

    await waitFor(() => expect(clearWorkflowFiles).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/start'));
  });
});
