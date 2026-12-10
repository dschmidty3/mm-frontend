import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import UploadStep from './UploadStep';
import { WorkflowProvider } from '../store/workflowContext';
import { getWorkflowOptions } from '../api/options';
import { saveWorkflowFile, removeWorkflowFile, loadWorkflowFiles, clearWorkflowFiles } from '../utils/fileStore';

jest.mock('../api/options');
jest.mock('../utils/fileStore');

const OPTIONS = {
  ages: [], channels: [], demographics: [], experiences: [],
  categories: [{ id: 'c1', name: 'Fiction', categoryId: '' }, { id: 'c2', name: 'Non-Fiction', categoryId: '' }],
  subcategories: [
    { id: 's1', name: 'Thriller', categoryId: 'c1' },
    { id: 's2', name: 'Biography', categoryId: 'c2' },
  ],
  tags: [{ id: 't1', name: 'Main Manuscript', categoryId: '' }, { id: 't2', name: 'Book Cover', categoryId: '' }],
};

function makeFile(name = 'book.txt', size = 1024) {
  return new File([new Uint8Array(size)], name, { type: 'text/plain' });
}

function renderUploadStep() {
  return render(
    <WorkflowProvider>
      <UploadStep />
    </WorkflowProvider>
  );
}

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  getWorkflowOptions.mockResolvedValue(OPTIONS);
  loadWorkflowFiles.mockResolvedValue([]);
  saveWorkflowFile.mockResolvedValue(undefined);
  removeWorkflowFile.mockResolvedValue(undefined);
  clearWorkflowFiles.mockResolvedValue(undefined);
});

describe('UploadStep — select phase', () => {
  it('renders the drop zone with no files yet', () => {
    renderUploadStep();
    expect(screen.getByText('Upload Your Book Files')).toBeInTheDocument();
    expect(screen.getByText('Upload file(s)')).toBeInTheDocument();
  });

  it('uploading a file saves it to IndexedDB and advances to the ready phase', async () => {
    renderUploadStep();
    const input = document.querySelector('input[type="file"]');

    await userEvent.upload(input, makeFile('book.txt'));

    await waitFor(() => expect(saveWorkflowFile).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'book.txt' })
    ));
    await waitFor(() => expect(screen.getByText('Start AI Analysis →')).toBeInTheDocument());
  });

  it('shows an error and does not advance when saving to IndexedDB fails', async () => {
    saveWorkflowFile.mockRejectedValue(new Error('disk full'));
    renderUploadStep();
    const input = document.querySelector('input[type="file"]');

    await userEvent.upload(input, makeFile('book.txt'));

    await waitFor(() => expect(screen.getByText(/disk full/i)).toBeInTheDocument());
    expect(screen.getByText('Upload Your Book Files')).toBeInTheDocument(); // still on select phase
  });

  it('supports uploading multiple files at once', async () => {
    renderUploadStep();
    const input = document.querySelector('input[type="file"]');

    await userEvent.upload(input, [makeFile('a.txt'), makeFile('b.txt')]);

    await waitFor(() => expect(saveWorkflowFile).toHaveBeenCalledTimes(2));
  });
});

describe('UploadStep — ready phase', () => {
  async function getToReadyPhase() {
    renderUploadStep();
    const input = document.querySelector('input[type="file"]');
    await userEvent.upload(input, makeFile('book.txt'));
    await waitFor(() => expect(screen.getByText('Start AI Analysis →')).toBeInTheDocument());
  }

  it('shows the uploaded file and lets the user add more', async () => {
    await getToReadyPhase();
    expect(screen.getByText('book.txt')).toBeInTheDocument();
    expect(screen.getByText('Add File(s)')).toBeInTheDocument();
  });

  it('advances to the metadata phase on "Start AI Analysis"', async () => {
    await getToReadyPhase();
    userEvent.click(screen.getByText('Start AI Analysis →'));
    await waitFor(() => expect(screen.getByText('Basic Information')).toBeInTheDocument());
  });

  it('removing the only file returns to the select phase', async () => {
    await getToReadyPhase();
    userEvent.click(screen.getByLabelText('Remove file'));
    await waitFor(() => expect(screen.getByText('Upload Your Book Files')).toBeInTheDocument());
    expect(removeWorkflowFile).toHaveBeenCalled();
  });
});

describe('UploadStep — metadata phase', () => {
  async function getToMetadataPhase() {
    renderUploadStep();
    const input = document.querySelector('input[type="file"]');
    await userEvent.upload(input, makeFile('book.txt'));
    await waitFor(() => screen.getByText('Start AI Analysis →'));
    userEvent.click(screen.getByText('Start AI Analysis →'));
    await waitFor(() => expect(screen.getByText('Basic Information')).toBeInTheDocument());
  }

  it('renders title/author inputs and category/subcategory selects from options', async () => {
    await getToMetadataPhase();
    expect(screen.getByPlaceholderText('Enter your book title')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter the author name')).toBeInTheDocument();
    expect(screen.getByText('Fiction')).toBeInTheDocument();
    expect(screen.getByText('Non-Fiction')).toBeInTheDocument();
  });

  it('typing a title updates bookDetails (and is reflected back into the input)', async () => {
    await getToMetadataPhase();
    const titleInput = screen.getByPlaceholderText('Enter your book title');
    userEvent.type(titleInput, 'My Great Book');
    await waitFor(() => expect(titleInput).toHaveValue('My Great Book'));
  });

  it('subcategory options are filtered by the selected category', async () => {
    await getToMetadataPhase();
    // Select order in the DOM: [category, subcategory, ...one tag dropdown per file].
    const [categoryDropdown] = screen.getAllByRole('combobox');

    userEvent.selectOptions(categoryDropdown, 'c1');

    await waitFor(() => expect(screen.getByText('Thriller')).toBeInTheDocument());
    expect(screen.queryByText('Biography')).not.toBeInTheDocument();
  });

  it('resets the subcategory selection when the category changes', async () => {
    await getToMetadataPhase();
    const [categoryDropdown, subcategoryDropdown] = screen.getAllByRole('combobox');

    userEvent.selectOptions(categoryDropdown, 'c1');
    await waitFor(() => expect(screen.getByText('Thriller')).toBeInTheDocument());
    userEvent.selectOptions(subcategoryDropdown, 's1');
    expect(subcategoryDropdown).toHaveValue('s1');

    userEvent.selectOptions(categoryDropdown, 'c2');
    await waitFor(() => expect(subcategoryDropdown).toHaveValue(''));
  });

  it('shows a tag dropdown per file for organizing uploads', async () => {
    await getToMetadataPhase();
    expect(screen.getByText('Organize Your Files')).toBeInTheDocument();
    expect(screen.getByText('Main Manuscript')).toBeInTheDocument();
    expect(screen.getByText('Book Cover')).toBeInTheDocument();
  });
});

describe('UploadStep — stale completed-order safety net', () => {
  it('wipes a leftover paid order instead of hydrating its stale data', async () => {
    // Simulates a user hitting the browser back button from the paid
    // Download screen (instead of clicking "Start a New Book") straight
    // back to Upload — order.paymentStatus is already "paid" by the time
    // UploadStep mounts (hydrated synchronously by the provider).
    localStorage.setItem('mm_workflow_order_v1', JSON.stringify({ paymentStatus: 'paid', packageId: 'premium' }));
    localStorage.setItem(
      'mm_workflow_book_details_v1',
      JSON.stringify({ title: 'Old Finished Book', author: 'Old Author', category: '', subcategory: '' })
    );
    localStorage.setItem('mm_workflow_upload_phase_v1', 'metadata');
    loadWorkflowFiles.mockResolvedValue([{ id: 'old1', name: 'old-manuscript.docx', tag: 'Main Manuscript' }]);

    renderUploadStep();

    // Lands on a genuinely fresh select phase, not the stale metadata phase
    // or stale book title — and the old file is never hydrated into view.
    await waitFor(() => expect(screen.getByText('Upload Your Book Files')).toBeInTheDocument());
    expect(screen.queryByText('Old Finished Book')).not.toBeInTheDocument();
    expect(screen.queryByText('old-manuscript.docx')).not.toBeInTheDocument();

    await waitFor(() => expect(clearWorkflowFiles).toHaveBeenCalled());
    expect(localStorage.getItem('mm_workflow_upload_phase_v1')).toBeNull();
    // mm_workflow_order_v1 itself goes through remove-then-rewrite-via-effect
    // (setOrder(DEFAULTS) triggers workflowContext's own persistence effect
    // on its next render) — wait for that rewrite rather than racing it.
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem('mm_workflow_order_v1') || '{}').paymentStatus).toBe('idle')
    );
  });

  it('wipes a session idle-expired by the provider instead of hydrating its stale files', async () => {
    // The provider itself already wiped LS on mount (that logic lives in
    // workflowContext.js and is tested there) — this test simulates that by
    // seeding an old last-active timestamp and confirms UploadStep's own
    // IndexedDB read is skipped rather than raced against the provider's
    // clearWorkflowFiles() call.
    localStorage.setItem('mm_workflow_last_active_v1', String(Date.now() - 2 * 24 * 60 * 60 * 1000));
    loadWorkflowFiles.mockResolvedValue([{ id: 'old1', name: 'forgotten-manuscript.docx', tag: 'Main Manuscript' }]);

    renderUploadStep();

    await waitFor(() => expect(screen.getByText('Upload Your Book Files')).toBeInTheDocument());
    expect(screen.queryByText('forgotten-manuscript.docx')).not.toBeInTheDocument();
    expect(loadWorkflowFiles).not.toHaveBeenCalled();
  });

  it('hydrates normally (book title survives) when there is no stale paid order', async () => {
    localStorage.setItem(
      'mm_workflow_book_details_v1',
      JSON.stringify({ title: 'In Progress Book', author: '', category: '', subcategory: '' })
    );

    renderUploadStep();

    const input = document.querySelector('input[type="file"]');
    await userEvent.upload(input, makeFile('book.txt'));
    await waitFor(() => screen.getByText('Start AI Analysis →'));
    userEvent.click(screen.getByText('Start AI Analysis →'));

    await waitFor(() => expect(screen.getByDisplayValue('In Progress Book')).toBeInTheDocument());
    expect(clearWorkflowFiles).not.toHaveBeenCalled();
  });
});
