import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import DocumentsPage from './documents';
import { listDocuments } from '../api/listDocuments';
import { uploadDocuments } from '../api/uploadDocuments';
import { withAuthRetry } from '../api/refresh';

jest.mock('../api/listDocuments');
jest.mock('../api/uploadDocuments');
jest.mock('../api/refresh');

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/documents']}>
      <DocumentsPage />
      <LocationProbe />
    </MemoryRouter>
  );
}

function makeFile(name = 'new.docx') {
  return new File(['x'], name, { type: 'application/octet-stream' });
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.setItem('mm_accessToken', 'tok');
  // Default: just call the wrapped request directly (real retry-on-401 logic
  // is already covered by api/refresh.test.js — this unit tests DocumentsPage's
  // own handling of what withAuthRetry ultimately resolves/rejects with).
  withAuthRetry.mockImplementation((fn) => fn());
  listDocuments.mockResolvedValue({ data: { documents: [{ documentId: 'd1', filename: 'Book.docx' }] } });
  uploadDocuments.mockResolvedValue({ success: true });
});

afterEach(() => {
  localStorage.clear();
});

describe('DocumentsPage — access control', () => {
  it('redirects to /login when there is no access token', async () => {
    localStorage.clear();
    renderPage();
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/login'));
    expect(listDocuments).not.toHaveBeenCalled();
  });
});

describe('DocumentsPage — document list', () => {
  it('loads and displays documents on mount', async () => {
    renderPage();
    expect(await screen.findByText('Book.docx')).toBeInTheDocument();
  });

  it('shows "No documents yet." when empty', async () => {
    listDocuments.mockResolvedValue({ data: { documents: [] } });
    renderPage();
    expect(await screen.findByText('No documents yet.')).toBeInTheDocument();
  });

  it('shows a generic error on a non-401 failure', async () => {
    listDocuments.mockRejectedValue(new Error('boom'));
    renderPage();
    expect(await screen.findByText('Failed to load documents.')).toBeInTheDocument();
  });

  it('signs out and redirects to /login on a 401', async () => {
    listDocuments.mockRejectedValue({ response: { status: 401 } });
    renderPage();

    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/login'));
    expect(localStorage.getItem('mm_accessToken')).toBeNull();
  });

  it('Refresh re-fetches the list', async () => {
    renderPage();
    await screen.findByText('Book.docx');
    listDocuments.mockResolvedValue({ data: { documents: [] } });

    userEvent.click(screen.getByRole('button', { name: /refresh/i }));

    await waitFor(() => expect(screen.getByText('No documents yet.')).toBeInTheDocument());
  });
});

describe('DocumentsPage — upload', () => {
  it('uploads the chosen file and refreshes the list', async () => {
    renderPage();
    await screen.findByText('Book.docx');

    const input = document.querySelector('input[type="file"]');
    await userEvent.upload(input, makeFile('new.docx'));

    await waitFor(() => expect(uploadDocuments).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'new.docx' }),
      expect.any(Function)
    ));
    await waitFor(() => expect(listDocuments).toHaveBeenCalledTimes(2));
  });

  it('shows a generic error when upload fails', async () => {
    uploadDocuments.mockRejectedValue(new Error('upload boom'));
    renderPage();
    await screen.findByText('Book.docx');

    const input = document.querySelector('input[type="file"]');
    await userEvent.upload(input, makeFile());

    expect(await screen.findByText('Upload failed.')).toBeInTheDocument();
  });
});

describe('DocumentsPage — navigation', () => {
  it('"Start Formatting" navigates to /workflow/start', async () => {
    renderPage();
    await screen.findByText('Book.docx');
    userEvent.click(screen.getByText('Start Formatting'));
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/start'));
  });

  it('"Sign out" clears tokens and navigates to /login', async () => {
    renderPage();
    await screen.findByText('Book.docx');
    userEvent.click(screen.getByText('Sign out'));

    expect(localStorage.getItem('mm_accessToken')).toBeNull();
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/login'));
  });
});
