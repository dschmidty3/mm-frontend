import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import Home from './home';

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function renderHome() {
  return render(
    <MemoryRouter>
      <Home />
      <LocationProbe />
    </MemoryRouter>
  );
}

describe('Home — hero', () => {
  it('renders the headline and trust stats', () => {
    renderHome();
    expect(screen.getByText(/From Manuscript to/i)).toBeInTheDocument();
    expect(screen.getByText('Published')).toBeInTheDocument();
    expect(screen.getByText('10,000+')).toBeInTheDocument();
    expect(screen.getByText('99.5%')).toBeInTheDocument();
    expect(screen.getByText('Platform acceptance rate')).toBeInTheDocument();
  });

  it('renders the stylized book mockup preview', () => {
    renderHome();
    expect(screen.getByText('Chapter One')).toBeInTheDocument();
    expect(screen.getByText('The Beginning')).toBeInTheDocument();
    expect(screen.getByText('KDP Ready')).toBeInTheDocument();
  });

  it('"Start Formatting Free" navigates to /workflow/start', async () => {
    renderHome();
    userEvent.click(screen.getByText('Start Formatting Free'));
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/start'));
  });

  it('"See How It Works" also navigates to /workflow/start', async () => {
    renderHome();
    userEvent.click(screen.getByText('See How It Works'));
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/start'));
  });
});

describe('Home — section anchors (match App.js navbar links)', () => {
  it('renders a #how section with the three-step walkthrough', () => {
    const { container } = renderHome();
    expect(container.querySelector('#how')).toBeInTheDocument();
    expect(screen.getByText('Upload your manuscript')).toBeInTheDocument();
    expect(screen.getByText('AI formats everything')).toBeInTheDocument();
    expect(screen.getByText('Preview, then publish')).toBeInTheDocument();
  });

  it('renders a #features section with the feature grid', () => {
    const { container } = renderHome();
    expect(container.querySelector('#features')).toBeInTheDocument();
    expect(screen.getByText('Amazon KDP-Compliant')).toBeInTheDocument();
    expect(screen.getByText('Image & Resolution Checks')).toBeInTheDocument();
    expect(screen.getByText('True Live Preview')).toBeInTheDocument();
  });

  it('renders a #pricing section with all three packages', () => {
    const { container } = renderHome();
    expect(container.querySelector('#pricing')).toBeInTheDocument();
    expect(screen.getByText('Basic')).toBeInTheDocument();
    expect(screen.getByText('Standard')).toBeInTheDocument();
    expect(screen.getByText('Premium')).toBeInTheDocument();
    expect(screen.getByText('$49')).toBeInTheDocument();
    expect(screen.getByText('$99')).toBeInTheDocument();
    expect(screen.getByText('$199')).toBeInTheDocument();
  });

  it('each pricing card\'s CTA navigates to /workflow/start', async () => {
    renderHome();
    const ctas = screen.getAllByText('Get Started');
    expect(ctas).toHaveLength(3);
    userEvent.click(ctas[1]);
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/start'));
  });
});

describe('Home — closing CTA', () => {
  it('renders the closing call to action and navigates on click', async () => {
    renderHome();
    expect(screen.getByText(/Your book deserves to look professional/i)).toBeInTheDocument();

    userEvent.click(screen.getByText('Start Formatting Now'));
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/start'));
  });

  it('still shows the social-proof line', () => {
    renderHome();
    expect(screen.getByText(/Trusted by 10,000\+ authors/i)).toBeInTheDocument();
  });
});
