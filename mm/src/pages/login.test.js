import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import LoginPage from './login';
import { saveAuth } from '../utils/auth';

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

jest.mock('../utils/auth');

const originalFetch = global.fetch;

function renderLogin() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>
  );
}

function mockFetchOnce(body, { ok = true, status = 200 } = {}) {
  global.fetch = jest.fn().mockResolvedValue({
    ok,
    status,
    json: () => Promise.resolve(body),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

afterAll(() => {
  global.fetch = originalFetch;
});

describe('LoginPage', () => {
  it('disables Sign In until a valid email and non-empty password are entered', () => {
    renderLogin();
    const submit = screen.getByRole('button', { name: /sign in/i });
    expect(submit).toBeDisabled();

    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'not-an-email');
    userEvent.type(screen.getByPlaceholderText('Your password'), 'pw');
    expect(submit).toBeDisabled();
  });

  it('enables Sign In once email is valid and a password is present', () => {
    renderLogin();
    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'a@b.com');
    userEvent.type(screen.getByPlaceholderText('Your password'), 'secret');
    expect(screen.getByRole('button', { name: /sign in/i })).not.toBeDisabled();
  });

  it('on success, saves auth tokens and navigates to /documents', async () => {
    mockFetchOnce({ success: true, userId: 'u1', accessToken: 'acc', refreshToken: 'ref', message: 'Welcome back' });

    render(
      <MemoryRouter>
        <LoginPage />
        <LocationProbe />
      </MemoryRouter>
    );

    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'a@b.com');
    userEvent.type(screen.getByPlaceholderText('Your password'), 'secret');
    userEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(saveAuth).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', accessToken: 'acc', refreshToken: 'ref', email: 'a@b.com' })
    ));
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/documents'));
  });

  it('shows a server-provided error message on a non-ok response', async () => {
    mockFetchOnce({ message: 'Invalid credentials' }, { ok: false, status: 401 });
    renderLogin();

    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'a@b.com');
    userEvent.type(screen.getByPlaceholderText('Your password'), 'wrongpw');
    userEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
    expect(saveAuth).not.toHaveBeenCalled();
  });

  it('shows an error when the response is missing tokens', async () => {
    mockFetchOnce({ success: true });
    renderLogin();

    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'a@b.com');
    userEvent.type(screen.getByPlaceholderText('Your password'), 'secret');
    userEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/did not include tokens/i)).toBeInTheDocument();
  });

  it('shows a network/CORS error message when fetch itself throws', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Failed to fetch'));
    renderLogin();

    userEvent.type(screen.getByPlaceholderText('you@email.com'), 'a@b.com');
    userEvent.type(screen.getByPlaceholderText('Your password'), 'secret');
    userEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/Network\/CORS error/i)).toBeInTheDocument();
  });

  it('links to /forgot-password and /register', () => {
    renderLogin();
    expect(screen.getByText('Forgot password?').closest('a')).toHaveAttribute('href', '/forgot-password');
    expect(screen.getByText('Create one').closest('a')).toHaveAttribute('href', '/register');
  });
});
