import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import DocumentsDashboard from './documentsDashboard';
import { listDocuments } from '../api/listDocuments';
import { clearAuth } from '../utils/auth';

jest.mock('../api/listDocuments');
jest.mock('../utils/auth');

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/documents']}>
      <DocumentsDashboard />
      <LocationProbe />
    </MemoryRouter>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  listDocuments.mockResolvedValue({
    success: true,
    data: { documents: [{ documentId: 'd1', filename: 'Book.docx', uploadedAt: '2026-01-15' }] },
  });
});

describe('DocumentsDashboard', () => {
  it('loads and displays documents (with formatted upload date) on mount', async () => {
    renderDashboard();
    expect(await screen.findByText('Book.docx')).toBeInTheDocument();
    expect(screen.getByText(new Date('2026-01-15').toLocaleDateString())).toBeInTheDocument();
  });

  it('falls back to "Document <id>" when filename is missing', async () => {
    listDocuments.mockResolvedValue({ success: true, data: { documents: [{ documentId: 'd2' }] } });
    renderDashboard();
    expect(await screen.findByText('Document d2')).toBeInTheDocument();
  });

  it('shows "No documents uploaded yet." when the list is empty', async () => {
    listDocuments.mockResolvedValue({ success: true, data: { documents: [] } });
    renderDashboard();
    expect(await screen.findByText('No documents uploaded yet.')).toBeInTheDocument();
  });

  it('shows an error message when loading fails', async () => {
    listDocuments.mockResolvedValue({ success: false, error: 'Server down' });
    renderDashboard();
    expect(await screen.findByText('Server down')).toBeInTheDocument();
  });

  it('Refresh re-fetches the document list', async () => {
    renderDashboard();
    await screen.findByText('Book.docx');
    listDocuments.mockResolvedValue({ success: true, data: { documents: [] } });

    userEvent.click(screen.getByRole('button', { name: /refresh/i }));

    await waitFor(() => expect(listDocuments).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('No documents uploaded yet.')).toBeInTheDocument();
  });

  it('Logout clears auth and navigates to /', async () => {
    renderDashboard();
    await screen.findByText('Book.docx');

    userEvent.click(screen.getByText('Logout'));

    expect(clearAuth).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/'));
  });
});
