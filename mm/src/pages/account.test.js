import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import AccountPage from './account';
import { clearAuth, getUserId, isSignedIn } from '../utils/auth';
import { listDocuments } from '../api/listDocuments';
import { uploadDocuments } from '../api/uploadDocuments';
import { downloadAndSaveDocuments } from '../api/downloadDocuments';

jest.mock('../utils/auth');
jest.mock('../api/listDocuments');
jest.mock('../api/uploadDocuments');
jest.mock('../api/downloadDocuments');

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function renderAccount() {
  return render(
    <MemoryRouter initialEntries={['/account']}>
      <AccountPage />
      <LocationProbe />
    </MemoryRouter>
  );
}

const DOCS = [
  { documentId: 'd1', filename: 'Book.docx', size: 2048 },
  { documentId: 'd2', filename: 'Cover.jpg', size: 512000 },
];

function makeFile(name = 'new.docx') {
  return new File(['x'], name, { type: 'application/octet-stream' });
}

beforeEach(() => {
  jest.clearAllMocks();
  isSignedIn.mockReturnValue(true);
  getUserId.mockReturnValue('u1');
  listDocuments.mockResolvedValue({ success: true, data: { documents: DOCS } });
  uploadDocuments.mockResolvedValue({ success: true, data: {} });
  downloadAndSaveDocuments.mockResolvedValue({ success: true });
});

describe('AccountPage — access control', () => {
  it('redirects to /login when not signed in', async () => {
    isSignedIn.mockReturnValue(false);
    renderAccount();
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/login'));
    expect(listDocuments).not.toHaveBeenCalled();
  });
});

describe('AccountPage — document list', () => {
  it('shows the user id and loads documents on mount', async () => {
    renderAccount();
    expect(await screen.findByText('Book.docx')).toBeInTheDocument();
    expect(screen.getByText('Cover.jpg')).toBeInTheDocument();
    expect(screen.getByText(/User ID: u1/)).toBeInTheDocument();
  });

  it('shows "No documents yet." when the list is empty', async () => {
    listDocuments.mockResolvedValue({ success: true, data: { documents: [] } });
    renderAccount();
    expect(await screen.findByText('No documents yet.')).toBeInTheDocument();
  });

  it('shows an error message when loading documents fails', async () => {
    listDocuments.mockResolvedValue({ success: false, error: 'Server unavailable' });
    renderAccount();
    expect(await screen.findByText('Server unavailable')).toBeInTheDocument();
  });

  it('Refresh re-fetches the document list', async () => {
    renderAccount();
    await screen.findByText('Book.docx');
    listDocuments.mockResolvedValue({ success: true, data: { documents: [] } });

    userEvent.click(screen.getByRole('button', { name: /refresh/i }));

    await waitFor(() => expect(listDocuments).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('No documents yet.')).toBeInTheDocument();
  });
});

describe('AccountPage — upload', () => {
  it('uploads the chosen file with a progress callback, then refreshes the list', async () => {
    renderAccount();
    await screen.findByText('Book.docx');

    const input = document.querySelector('input[type="file"]');
    await userEvent.upload(input, makeFile('new.docx'));

    await waitFor(() => expect(uploadDocuments).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'new.docx' }),
      expect.any(Function)
    ));
    await waitFor(() => expect(listDocuments).toHaveBeenCalledTimes(2));
  });

  it('shows an error message when upload fails', async () => {
    uploadDocuments.mockResolvedValue({ success: false, error: 'File too large' });
    renderAccount();
    await screen.findByText('Book.docx');

    const input = document.querySelector('input[type="file"]');
    await userEvent.upload(input, makeFile());

    expect(await screen.findByText('File too large')).toBeInTheDocument();
  });
});

describe('AccountPage — download', () => {
  it('downloads a document by id, passing its filename through', async () => {
    renderAccount();
    await screen.findByText('Book.docx');

    const downloadButtons = screen.getAllByRole('button', { name: /^download$/i });
    userEvent.click(downloadButtons[0]);

    await waitFor(() => expect(downloadAndSaveDocuments).toHaveBeenCalledWith('d1', 'Book.docx'));
  });

  it('shows an error message when download fails', async () => {
    downloadAndSaveDocuments.mockRejectedValue(new Error('download exploded'));
    renderAccount();
    await screen.findByText('Book.docx');

    userEvent.click(screen.getAllByRole('button', { name: /^download$/i })[0]);

    expect(await screen.findByText('download exploded')).toBeInTheDocument();
  });
});

describe('AccountPage — navigation', () => {
  it('"New Project" navigates to /workflow/start', async () => {
    renderAccount();
    await screen.findByText('Book.docx');
    userEvent.click(screen.getByText('New Project'));
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/start'));
  });

  it('Logout clears auth and navigates home', async () => {
    renderAccount();
    await screen.findByText('Book.docx');
    userEvent.click(screen.getByText('Logout'));

    expect(clearAuth).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/'));
  });
});
