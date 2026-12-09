import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DetailsStep from './DetailsStep';
import { WorkflowProvider } from '../store/workflowContext';
import { getWorkflowOptions } from '../api/options';

jest.mock('../api/options');

const OPTIONS = {
  ages: [
    { id: 'a1', name: 'Children', categoryId: '' },
    { id: 'a2', name: 'Adult', categoryId: '' },
    { id: 'all', name: 'All Ages', categoryId: '' },
  ],
  demographics: [{ id: 'd1', name: 'General' }, { id: 'd2', name: 'YA' }],
  channels: [{ id: 'ch1', name: 'Amazon' }, { id: 'ch2', name: 'Direct' }],
  experiences: [{ id: 'e1', name: 'First-time author' }],
  categories: [], subcategories: [],
};

function renderDetailsStep() {
  return render(
    <WorkflowProvider>
      <DetailsStep />
    </WorkflowProvider>
  );
}

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  getWorkflowOptions.mockResolvedValue(OPTIONS);
});

describe('DetailsStep — author information', () => {
  it('renders all author name fields', async () => {
    renderDetailsStep();
    expect(await screen.findByPlaceholderText('First name')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Last name')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Middle name')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Dr., Mr., Ms.')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Jr., Sr., III')).toBeInTheDocument();
  });

  it('typing a first/last name updates the input value', async () => {
    renderDetailsStep();
    const first = await screen.findByPlaceholderText('First name');
    userEvent.type(first, 'Jane');
    expect(first).toHaveValue('Jane');
  });

  it('adds, edits, and removes a contributor', async () => {
    renderDetailsStep();
    await screen.findByPlaceholderText('First name');

    userEvent.click(screen.getByText('+ Add Contributor'));
    expect(screen.getByPlaceholderText('First')).toBeInTheDocument();

    userEvent.type(screen.getByPlaceholderText('First'), 'Sam');
    expect(screen.getByPlaceholderText('First')).toHaveValue('Sam');

    userEvent.click(screen.getByText('Remove'));
    expect(screen.queryByPlaceholderText('First')).not.toBeInTheDocument();
  });
});

describe('DetailsStep — book information', () => {
  it('renders subtitle, description, and primary language fields', async () => {
    renderDetailsStep();
    await screen.findByPlaceholderText('First name');
    expect(screen.getByPlaceholderText('Enter subtitle')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/compelling description/i)).toBeInTheDocument();
    expect(screen.getByText('English')).toBeInTheDocument();
  });
});

describe('DetailsStep — target audience', () => {
  it('shows a loading state while options are still loading', () => {
    let resolveOptions;
    getWorkflowOptions.mockReturnValue(new Promise((resolve) => { resolveOptions = resolve; }));
    renderDetailsStep();
    expect(screen.getAllByText('Loading…').length).toBeGreaterThan(0);
    resolveOptions(OPTIONS);
  });

  it('renders age range, demographics, and channel pills once options load', async () => {
    renderDetailsStep();
    expect(await screen.findByText('Children')).toBeInTheDocument();
    expect(screen.getByText('Adult')).toBeInTheDocument();
    expect(screen.getByText('All Ages')).toBeInTheDocument();
    expect(screen.getByText('General')).toBeInTheDocument();
    expect(screen.getByText('Amazon')).toBeInTheDocument();
  });

  it('selecting "All Ages" clears every other age selection', async () => {
    renderDetailsStep();
    await screen.findByText('Children');

    userEvent.click(screen.getByText('Children'));
    userEvent.click(screen.getByText('Adult'));
    userEvent.click(screen.getByText('All Ages'));

    expect(screen.getByText('All Ages').closest('button')).toHaveClass('bg-blue-50');
    expect(screen.getByText('Children').closest('button')).not.toHaveClass('bg-blue-50');
    expect(screen.getByText('Adult').closest('button')).not.toHaveClass('bg-blue-50');
  });

  it('selecting a specific age after "All Ages" removes the "All Ages" selection', async () => {
    renderDetailsStep();
    await screen.findByText('Children');

    userEvent.click(screen.getByText('All Ages'));
    userEvent.click(screen.getByText('Children'));

    expect(screen.getByText('Children').closest('button')).toHaveClass('bg-blue-50');
    expect(screen.getByText('All Ages').closest('button')).not.toHaveClass('bg-blue-50');
  });

  it('deselecting the only remaining specific age falls back to "All Ages"', async () => {
    renderDetailsStep();
    await screen.findByText('Children');

    userEvent.click(screen.getByText('Children'));
    userEvent.click(screen.getByText('Children')); // toggle off the only selection

    expect(screen.getByText('All Ages').closest('button')).toHaveClass('bg-blue-50');
  });

  it('toggles demographics and distribution channels independently (multi-select)', async () => {
    renderDetailsStep();
    await screen.findByText('General');

    userEvent.click(screen.getByText('General'));
    userEvent.click(screen.getByText('YA'));
    expect(screen.getByText('General').closest('button')).toHaveClass('bg-blue-50');
    expect(screen.getByText('YA').closest('button')).toHaveClass('bg-blue-50');

    userEvent.click(screen.getByText('General'));
    expect(screen.getByText('General').closest('button')).not.toHaveClass('bg-blue-50');
    expect(screen.getByText('YA').closest('button')).toHaveClass('bg-blue-50');
  });
});

describe('DetailsStep — publishing goals', () => {
  it('renders distribution channels, timeline, and experience level', async () => {
    renderDetailsStep();
    expect(await screen.findByText('Amazon')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Within 3 months/i)).toBeInTheDocument();
    expect(screen.getByText('First-time author')).toBeInTheDocument();
  });
});
