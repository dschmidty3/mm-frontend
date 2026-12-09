import React, { useEffect } from 'react';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import DesignStep from './designStep';
import { WorkflowProvider, useWorkflow } from '../store/workflowContext';
import { getWorkflowOptions } from '../api/options';

jest.mock('../api/options');

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  // design/order now persist to localStorage (workflowContext.js) — clear it
  // so one test's seeded design state can't leak into the next.
  localStorage.clear();
  getWorkflowOptions.mockResolvedValue({
    ages: [], categories: [], channels: [], demographics: [], experiences: [], subcategories: [], tags: [],
  });
});

afterEach(() => {
  jest.useRealTimers();
});

// Seeds design state (stage/typography/layout/trim/saving) via an effect after
// mount. This works for everything DesignStep reads fresh from context on each
// render (design.stage, design.typography, ...) — but NOT for its one-time
// `useState(design.analyzed ? 'recommend' : 'analyzing')` initializer, which
// only ever looks at design.analyzed as it was at first mount. That's why
// every test below still advances past the real 1200ms "analyzing" timer
// instead of trying to seed past it.
function Seed({ design, children }) {
  const { setDesign } = useWorkflow();
  useEffect(() => {
    setDesign((d) => ({ ...d, ...design }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return children;
}

function renderDesignStep(design = {}) {
  const utils = render(
    <MemoryRouter>
      <WorkflowProvider>
        <Seed design={design}>
          <DesignStep />
        </Seed>
      </WorkflowProvider>
    </MemoryRouter>
  );
  // Past the "analyzing" spinner's internal 1200ms timer -> 'recommend' phase,
  // with design.stage now whatever Seed set it to (defaults to 'typography').
  act(() => jest.advanceTimersByTime(1300));
  return utils;
}

describe('DesignStep — analyzing phase', () => {
  it('shows an analyzing spinner immediately, then flips to recommendations after ~1.2s', () => {
    render(
      <MemoryRouter>
        <WorkflowProvider>
          <DesignStep />
        </WorkflowProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Analyzing your book/i)).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(1300));
    expect(screen.getByRole('heading', { name: 'Typography' })).toBeInTheDocument();
  });
});

describe('DesignStep — typography stage', () => {
  it('shows the AI recommendation and all three typography options', () => {
    renderDesignStep({ stage: 'typography' });
    expect(screen.getByText(/Why hybrid/i)).toBeInTheDocument();
    expect(screen.getByText('Hybrid Approach')).toBeInTheDocument();
    expect(screen.getByText('Serif Fonts')).toBeInTheDocument();
    expect(screen.getByText('Sans-Serif Fonts')).toBeInTheDocument();
  });

  it('selecting a typography option updates the live preview font class', () => {
    renderDesignStep({ stage: 'typography', typography: 'hybrid' });
    userEvent.click(screen.getByText('Serif Fonts'));
    // Live preview heading should now use font-serif for a pure serif choice.
    expect(screen.getByText('Chapter One')).toHaveClass('font-serif');
  });
});

describe('DesignStep — layout stage', () => {
  it('shows all three layout density options', () => {
    renderDesignStep({ stage: 'layout' });
    expect(screen.getByText('Layout Density')).toBeInTheDocument();
    expect(screen.getByText('Standard')).toBeInTheDocument();
    expect(screen.getByText('Spacious')).toBeInTheDocument();
    expect(screen.getByText('Compact')).toBeInTheDocument();
  });
});

describe('DesignStep — trim stage', () => {
  it('shows all three trim size options', () => {
    renderDesignStep({ stage: 'trim' });
    expect(screen.getByText('Trim Size')).toBeInTheDocument();
    expect(screen.getByText('5.5" × 8.5"')).toBeInTheDocument();
    expect(screen.getByText('5" × 8"')).toBeInTheDocument();
    expect(screen.getByText('6" × 9"')).toBeInTheDocument();
  });

  it('selecting a trim updates the live preview label', () => {
    renderDesignStep({ stage: 'trim', trim: '5x8' });
    userEvent.click(screen.getByText('6" × 9"'));
    expect(screen.getByText(/Live Preview – 6×9" Format/)).toBeInTheDocument();
  });
});

describe('DesignStep — summary stage', () => {
  it('shows the chosen typography/layout/trim', () => {
    renderDesignStep({ stage: 'summary', typography: 'serif', layout: 'spacious', trim: '5x8' });
    expect(screen.getByText('Design Summary')).toBeInTheDocument();
    expect(screen.getByText('Serif Fonts')).toBeInTheDocument();
    expect(screen.getByText('Spacious')).toBeInTheDocument();
    expect(screen.getByText('5" × 8"')).toBeInTheDocument();
  });

  it('shows a saving progress bar once design.saving flips to true', () => {
    // design.saving is seeded true only AFTER the analyzing spinner has
    // cleared and the test asserts immediately — seeding it up front would
    // let DesignStep's own 220ms saveProgress-increment interval run for the
    // whole 1300ms spinner-clearing advance and blow straight past 40%+100%.
    function StartSavingButton() {
      const { setDesign } = useWorkflow();
      return (
        <button onClick={() => setDesign((d) => ({ ...d, saving: true, saveProgress: 40 }))}>
          start-saving
        </button>
      );
    }

    render(
      <MemoryRouter>
        <WorkflowProvider>
          <Seed design={{ stage: 'summary' }}>
            <StartSavingButton />
            <DesignStep />
          </Seed>
        </WorkflowProvider>
      </MemoryRouter>
    );
    act(() => jest.advanceTimersByTime(1300));

    userEvent.click(screen.getByText('start-saving'));

    expect(screen.getByText(/Saving your design… 40%/)).toBeInTheDocument();
  });
});
