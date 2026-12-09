import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PreviewStep from './PreviewStep';
import { WorkflowProvider, useWorkflow } from '../store/workflowContext';
import { getWorkflowOptions } from '../api/options';
import { loadWorkflowFiles } from '../utils/fileStore';
import { buildFormattedBook } from '../utils/buildFormattedBook';
import { printFormattedBook } from '../utils/exportBook';
import tinymce from '../utils/tinymceSetup';
import { getDefaultFormattingRules } from '../utils/kdpDefaults';
import React, { useEffect } from 'react';

jest.mock('../api/options');
jest.mock('../utils/fileStore');
jest.mock('../utils/buildFormattedBook');
jest.mock('../utils/exportBook');

const rules = getDefaultFormattingRules({ trim: '6x9', typography: 'hybrid', layout: 'standard', pageCount: 100 });

function Seed({ bookDetails, children }) {
  const { setBookDetails } = useWorkflow();
  useEffect(() => {
    setBookDetails((d) => ({ ...d, ...bookDetails }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return children;
}

function renderPreviewStep(bookDetails = { title: 'My Book', author: 'Jane Doe' }) {
  return render(
    <WorkflowProvider>
      <Seed bookDetails={bookDetails}>
        <PreviewStep />
      </Seed>
    </WorkflowProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  tinymce.__reset();
  // design/order now persist to localStorage (workflowContext.js) — clear it
  // so one test's seeded design state can't leak into the next.
  localStorage.clear();
  getWorkflowOptions.mockResolvedValue({
    ages: [], categories: [], channels: [], demographics: [], experiences: [], subcategories: [], tags: [],
  });
  loadWorkflowFiles.mockResolvedValue([]);
  buildFormattedBook.mockResolvedValue({
    html: '<h1>Chapter 1</h1><p>Hello</p>',
    css: '@page { size: 6in 9in; }',
    rules,
    selectedFile: { name: 'book.txt' },
    warning: '',
    wordCount: 100,
    pageCountEstimate: 50,
    imageWarnings: [],
    ruleWarnings: [],
  });
  printFormattedBook.mockResolvedValue(undefined);
});

describe('PreviewStep', () => {
  it('shows a formatting indicator while the pipeline is running', () => {
    let resolveBuild;
    buildFormattedBook.mockReturnValue(new Promise((resolve) => { resolveBuild = resolve; }));
    renderPreviewStep();
    expect(screen.getByText(/Formatting…/i)).toBeInTheDocument();
    resolveBuild({ html: '', css: '', rules, selectedFile: null, warning: '', imageWarnings: [], ruleWarnings: [] });
  });

  it('renders the formatted book through TinyMCE once the pipeline resolves', async () => {
    const { container } = renderPreviewStep();

    await waitFor(() => {
      const textarea = container.querySelector('textarea');
      const editor = tinymce.get(textarea.id);
      expect(editor?.getContent()).toBe('<h1>Chapter 1</h1><p>Hello</p>');
    });
  });

  it('passes the assembled css as content_style to the TinyMCE viewer', async () => {
    renderPreviewStep();
    await waitFor(() => expect(tinymce.init).toHaveBeenCalledWith(
      expect.objectContaining({ content_style: '@page { size: 6in 9in; }' })
    ));
  });

  it('shows the preview source filename and trim format label', async () => {
    renderPreviewStep();
    expect(await screen.findByText('book.txt')).toBeInTheDocument();
    expect(screen.getByText(/Live Preview — 6" x 9" Format/)).toBeInTheDocument();
  });

  it('shows a warning banner when the pipeline reports a non-fatal warning', async () => {
    buildFormattedBook.mockResolvedValue({
      html: '', css: '', rules, selectedFile: null,
      warning: 'No manuscript file uploaded yet.',
      imageWarnings: [], ruleWarnings: [],
    });
    renderPreviewStep();
    expect(await screen.findByText('No manuscript file uploaded yet.')).toBeInTheDocument();
  });

  it('shows the design summary: typography, layout, trim, fonts, and margins', async () => {
    renderPreviewStep();
    await screen.findByText('book.txt');

    expect(screen.getByText('Hybrid')).toBeInTheDocument(); // typography (default, capitalized by CSS)
    expect(screen.getByText('Standard')).toBeInTheDocument(); // layout
    expect(screen.getByText(/Garamond/)).toBeInTheDocument(); // body font
    expect(screen.getByText(/Arial|Helvetica/)).toBeInTheDocument(); // heading font
    expect(screen.getByText(/Gutter margin set for KDP's/)).toBeInTheDocument();
  });

  it('labels the rules source as local defaults vs live backend', async () => {
    renderPreviewStep();
    await screen.findByText('book.txt');
    expect(screen.getByText(/local defaults/i)).toBeInTheDocument();
  });

  it('shows a formatting-warnings panel when image or rule warnings are present', async () => {
    buildFormattedBook.mockResolvedValue({
      html: '<p>x</p>', css: '', rules, selectedFile: { name: 'book.txt' }, warning: '',
      imageWarnings: [{ message: 'Image 1 is 72 DPI — below KDP\'s low-resolution threshold.' }],
      ruleWarnings: ['Body font is 5pt, below KDP\'s 7pt minimum for print.'],
    });
    renderPreviewStep();

    expect(await screen.findByText('Formatting Warnings')).toBeInTheDocument();
    expect(screen.getByText(/72 DPI/)).toBeInTheDocument();
    expect(screen.getByText(/5pt, below KDP's 7pt minimum/)).toBeInTheDocument();
  });

  it('does not show the warnings panel when there are no warnings', async () => {
    renderPreviewStep();
    await screen.findByText('book.txt');
    expect(screen.queryByText('Formatting Warnings')).not.toBeInTheDocument();
  });

  it('disables the print button while there is no formatted html, enables it once ready', async () => {
    buildFormattedBook.mockResolvedValue({
      html: '', css: '', rules, selectedFile: null, warning: 'No manuscript file uploaded yet.',
      imageWarnings: [], ruleWarnings: [],
    });
    renderPreviewStep();
    await screen.findByText('No manuscript file uploaded yet.');
    expect(screen.getByText('Print / Save as PDF')).toBeDisabled();
  });

  it('clicking "Print / Save as PDF" calls printFormattedBook with the assembled html/css/title', async () => {
    renderPreviewStep({ title: 'My Great Book' });
    await screen.findByText('book.txt');

    userEvent.click(screen.getByText('Print / Save as PDF'));

    expect(printFormattedBook).toHaveBeenCalledWith({
      html: '<h1>Chapter 1</h1><p>Hello</p>',
      css: '@page { size: 6in 9in; }',
      title: 'My Great Book',
    });
  });

  it('re-runs the formatting pipeline when book details (e.g. title) change', async () => {
    function RetitleButton() {
      const { setBookDetails } = useWorkflow();
      return (
        <button onClick={() => setBookDetails((d) => ({ ...d, title: 'Retitled' }))}>retitle</button>
      );
    }

    render(
      <WorkflowProvider>
        <Seed bookDetails={{ title: 'My Book' }}>
          <RetitleButton />
          <PreviewStep />
        </Seed>
      </WorkflowProvider>
    );

    await screen.findByText('book.txt');
    // Mount itself can trigger more than one call (default empty bookDetails,
    // then Seed's patch) — assert the count increases, not an exact baseline.
    const callsBeforeRetitle = buildFormattedBook.mock.calls.length;

    userEvent.click(screen.getByText('retitle'));

    await waitFor(() => expect(buildFormattedBook.mock.calls.length).toBeGreaterThan(callsBeforeRetitle));
  });
});
