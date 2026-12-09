import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import RegisterPage from './register';
import { saveAuth } from '../utils/auth';
import { getPendingCheckout } from '../utils/pendingCheckout';

jest.mock('../utils/auth');
jest.mock('../utils/pendingCheckout');

const originalFetch = global.fetch;

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function renderRegister() {
  return render(
    <MemoryRouter>
      <RegisterPage />
      <LocationProbe />
    </MemoryRouter>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  getPendingCheckout.mockReturnValue(null);
});

afterAll(() => {
  global.fetch = originalFetch;
});

function fillForm({ firstName = 'Jane', lastName = 'Doe', email = 'a@b.com', password = 'longpassword' } = {}) {
  const inputs = screen.getAllByRole('textbox');
  // Order in the DOM: firstName, lastName, email (password is type="password", not a textbox role)
  userEvent.type(inputs[0], firstName);
  userEvent.type(inputs[1], lastName);
  userEvent.type(inputs[2], email);
  const pwInput = document.querySelector('input[type="password"]');
  userEvent.type(pwInput, password);
}

describe('RegisterPage', () => {
  it('disables Register until name, email, and an 8+ char password are all valid', () => {
    renderRegister();
    expect(screen.getByRole('button', { name: /register/i })).toBeDisabled();

    fillForm({ password: 'short' });
    expect(screen.getByRole('button', { name: /register/i })).toBeDisabled();
  });

  it('enables Register once all fields are valid', () => {
    renderRegister();
    fillForm();
    expect(screen.getByRole('button', { name: /register/i })).not.toBeDisabled();
  });

  it('saves auth and navigates to /account when register.php returns tokens directly', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, userId: 'u1', accessToken: 'acc', refreshToken: 'ref' }),
    });

    renderRegister();
    fillForm();
    userEvent.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => expect(saveAuth).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', accessToken: 'acc', refreshToken: 'ref', email: 'a@b.com' })
    ));
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/account'));
    expect(global.fetch).toHaveBeenCalledTimes(1); // no fallback login call needed
  });

  it('redirects to /workflow/order instead when a checkout was pending', async () => {
    getPendingCheckout.mockReturnValue({ packageId: 'standard', amount: 99 });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, accessToken: 'acc', refreshToken: 'ref' }),
    });

    renderRegister();
    fillForm();
    userEvent.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/order'));
  });

  it('falls back to an auto-login call when register.php returns no tokens', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ success: true }) }) // register.php
      .mockResolvedValueOnce({ // login.php fallback
        ok: true,
        json: () => Promise.resolve({ success: true, userId: 'u2', accessToken: 'acc2', refreshToken: 'ref2' }),
      });

    renderRegister();
    fillForm();
    userEvent.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
    expect(global.fetch.mock.calls[0][0]).toContain('register.php');
    expect(global.fetch.mock.calls[1][0]).toContain('login.php');
    await waitFor(() => expect(saveAuth).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u2', accessToken: 'acc2', refreshToken: 'ref2' })
    ));
    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/account'));
  });

  it('shows an error when registration itself fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false, status: 409,
      json: () => Promise.resolve({ message: 'Email already registered' }),
    });

    renderRegister();
    fillForm();
    userEvent.click(screen.getByRole('button', { name: /register/i }));

    expect(await screen.findByText('Email already registered')).toBeInTheDocument();
    expect(saveAuth).not.toHaveBeenCalled();
  });

  it('shows a specific message when registration succeeds but auto sign-in fails', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ success: true }) })
      .mockResolvedValueOnce({ ok: false, status: 500, json: () => Promise.resolve({}) });

    renderRegister();
    fillForm();
    userEvent.click(screen.getByRole('button', { name: /register/i }));

    expect(await screen.findByText(/auto sign-in failed/i)).toBeInTheDocument();
  });

  it('links to /login', () => {
    renderRegister();
    expect(screen.getByText('Sign in').closest('a')).toHaveAttribute('href', '/login');
  });
});
