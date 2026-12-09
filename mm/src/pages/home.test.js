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

describe('Home', () => {
  it('renders the headline, trust badges, and social proof', () => {
    renderHome();
    expect(screen.getByText(/From Manuscript to Published/i)).toBeInTheDocument();
    expect(screen.getByText('99.5% Platform Acceptance')).toBeInTheDocument();
    expect(screen.getByText('AI-Powered Formatting')).toBeInTheDocument();
    expect(screen.getByText('Professional Quality')).toBeInTheDocument();
    expect(screen.getByText('All Major Platforms')).toBeInTheDocument();
    expect(screen.getByText(/Trusted by 10,000\+ authors/i)).toBeInTheDocument();
  });

  it('"Start Formatting Now" navigates to /workflow/start', async () => {
    renderHome();
    userEvent.click(screen.getByText('Start Formatting Now'));
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/start'));
  });

  it('"See How It Works" also navigates to /workflow/start', async () => {
    renderHome();
    userEvent.click(screen.getByText('See How It Works'));
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/start'));
  });
});
