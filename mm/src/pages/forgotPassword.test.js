import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import ForgotPasswordPage from './forgotPassword';

const originalFetch = global.fetch;

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ForgotPasswordPage />
      <LocationProbe />
    </MemoryRouter>
  );
}

beforeEach(() => jest.clearAllMocks());
afterAll(() => {
  global.fetch = originalFetch;
});

describe('ForgotPasswordPage', () => {
  it('disables submit until a valid email is entered', () => {
    renderPage();
    const submit = screen.getByRole('button', { name: /forgot password/i });
    expect(submit).toBeDisabled();

    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'not-an-email');
    expect(submit).toBeDisabled();
  });

  it('enables submit once the email is valid', () => {
    renderPage();
    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'a@b.com');
    expect(screen.getByRole('button', { name: /forgot password/i })).not.toBeDisabled();
  });

  it('posts the email and a reset-password return URL, then shows the confirmation screen', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, message: 'Check your inbox for a reset link.' }),
    });

    renderPage();
    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'a@b.com');
    userEvent.click(screen.getByRole('button', { name: /forgot password/i }));

    expect(await screen.findByText('Request sent')).toBeInTheDocument();
    expect(screen.getByText('Check your inbox for a reset link.')).toBeInTheDocument();

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toContain('forgotpassword');
    const body = JSON.parse(options.body);
    expect(body.email).toBe('a@b.com');
    expect(body.resetUrl).toContain('/reset-password');
  });

  it('shows a server error message on failure and stays on the form', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false, status: 404,
      json: () => Promise.resolve({ message: 'No account with that email.' }),
    });

    renderPage();
    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'a@b.com');
    userEvent.click(screen.getByRole('button', { name: /forgot password/i }));

    expect(await screen.findByText('No account with that email.')).toBeInTheDocument();
    expect(screen.queryByText('Request sent')).not.toBeInTheDocument();
  });

  it('"Sign In" on the confirmation screen navigates to /login', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, message: 'Sent.' }),
    });

    renderPage();
    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'a@b.com');
    userEvent.click(screen.getByRole('button', { name: /forgot password/i }));
    await screen.findByText('Request sent');

    userEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/login'));
  });
});
