import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import ResetPasswordPage from './resetPassword';

const originalFetch = global.fetch;

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function renderPage(search = '?email=a@b.com&token=tok123') {
  return render(
    <MemoryRouter initialEntries={[`/reset-password${search}`]}>
      <ResetPasswordPage />
      <LocationProbe />
    </MemoryRouter>
  );
}

beforeEach(() => jest.clearAllMocks());
afterAll(() => {
  global.fetch = originalFetch;
});

describe('ResetPasswordPage — bad/missing link', () => {
  it('shows a warning when the link is missing email and/or token', () => {
    renderPage('');
    expect(screen.getByText(/missing required information/i)).toBeInTheDocument();
  });

  it('does not show the warning when both email and token are present', () => {
    renderPage();
    expect(screen.queryByText(/missing required information/i)).not.toBeInTheDocument();
  });

  it('displays the email from the URL in the page copy', () => {
    renderPage('?email=jane@doe.com&token=tok123');
    expect(screen.getByText('jane@doe.com')).toBeInTheDocument();
  });
});

describe('ResetPasswordPage — form gating', () => {
  it('disables submit until password is 8+ chars and matches confirm', () => {
    renderPage();
    const submit = screen.getByRole('button', { name: /reset password/i });
    expect(submit).toBeDisabled();

    userEvent.type(screen.getByPlaceholderText('At least 8 characters'), 'short');
    userEvent.type(screen.getByPlaceholderText('Re-enter new password'), 'short');
    expect(submit).toBeDisabled();
  });

  it('shows a mismatch message and keeps submit disabled when passwords differ', () => {
    renderPage();
    userEvent.type(screen.getByPlaceholderText('At least 8 characters'), 'longenough1');
    userEvent.type(screen.getByPlaceholderText('Re-enter new password'), 'longenough2');

    expect(screen.getByText('Passwords must match.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reset password/i })).toBeDisabled();
  });

  it('enables submit once password is long enough and both fields match', () => {
    renderPage();
    userEvent.type(screen.getByPlaceholderText('At least 8 characters'), 'longenough1');
    userEvent.type(screen.getByPlaceholderText('Re-enter new password'), 'longenough1');
    expect(screen.getByRole('button', { name: /reset password/i })).not.toBeDisabled();
  });

  it('stays disabled even with a valid password if the link has no token', () => {
    renderPage('?email=a@b.com');
    userEvent.type(screen.getByPlaceholderText('At least 8 characters'), 'longenough1');
    userEvent.type(screen.getByPlaceholderText('Re-enter new password'), 'longenough1');
    expect(screen.getByRole('button', { name: /reset password/i })).toBeDisabled();
  });
});

describe('ResetPasswordPage — submission', () => {
  it('posts email/token/newPassword and shows a success screen', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, message: 'Password updated.' }),
    });

    renderPage('?email=a@b.com&token=tok123');
    userEvent.type(screen.getByPlaceholderText('At least 8 characters'), 'longenough1');
    userEvent.type(screen.getByPlaceholderText('Re-enter new password'), 'longenough1');
    userEvent.click(screen.getByRole('button', { name: /reset password/i }));

    expect(await screen.findByText('Password updated')).toBeInTheDocument();
    expect(screen.getByText('Password updated.')).toBeInTheDocument();

    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toContain('resetpassword');
    const body = JSON.parse(options.body);
    expect(body).toEqual({ email: 'a@b.com', token: 'tok123', newPassword: 'longenough1' });
  });

  it('shows a server error message on failure', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false, status: 400,
      json: () => Promise.resolve({ message: 'Reset token expired.' }),
    });

    renderPage();
    userEvent.type(screen.getByPlaceholderText('At least 8 characters'), 'longenough1');
    userEvent.type(screen.getByPlaceholderText('Re-enter new password'), 'longenough1');
    userEvent.click(screen.getByRole('button', { name: /reset password/i }));

    expect(await screen.findByText('Reset token expired.')).toBeInTheDocument();
  });

  it('"Sign In" on the success screen navigates to /login', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, message: 'Done.' }),
    });

    renderPage();
    userEvent.type(screen.getByPlaceholderText('At least 8 characters'), 'longenough1');
    userEvent.type(screen.getByPlaceholderText('Re-enter new password'), 'longenough1');
    userEvent.click(screen.getByRole('button', { name: /reset password/i }));
    await screen.findByText('Password updated');

    userEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/login'));
  });
});
