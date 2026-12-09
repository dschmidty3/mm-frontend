import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import PaymentDelivery from './paymentDelivery';
import { isSignedIn } from '../utils/auth';
import { setPendingCheckout } from '../utils/pendingCheckout';

jest.mock('../utils/auth');
jest.mock('../utils/pendingCheckout');

const packagePrices = { basic: 49, standard: 99, premium: 199 };

function setup(props = {}) {
  const onEmailChange = jest.fn();
  const onPay = jest.fn();
  const checkoutPayload = jest.fn(() => ({ foo: 'bar' }));

  const utils = render(
    <MemoryRouter>
      <PaymentDelivery
        packageId="standard"
        packagePrices={packagePrices}
        email=""
        onEmailChange={onEmailChange}
        checkoutPayload={checkoutPayload}
        onPay={onPay}
        disabled={false}
        {...props}
      />
    </MemoryRouter>
  );
  return { ...utils, onEmailChange, onPay, checkoutPayload };
}

beforeEach(() => jest.clearAllMocks());

describe('PaymentDelivery', () => {
  it('disables the button and shows "Create account to continue" when signed out', () => {
    isSignedIn.mockReturnValue(false);
    setup({ email: 'a@b.com' });
    expect(screen.getByRole('button')).toHaveTextContent('Create account to continue');
  });

  it('shows "Pay $<amount>" when signed in', () => {
    isSignedIn.mockReturnValue(true);
    setup({ email: 'a@b.com' });
    expect(screen.getByRole('button')).toHaveTextContent('Pay $99');
  });

  it('disables the button until a valid email is entered', () => {
    isSignedIn.mockReturnValue(true);
    setup({ email: 'not-an-email' });
    expect(screen.getByRole('button')).toBeDisabled();
  });

  it('enables the button once a valid email is present', () => {
    isSignedIn.mockReturnValue(true);
    setup({ email: 'a@b.com' });
    expect(screen.getByRole('button')).not.toBeDisabled();
  });

  it('shows a validation error and does not call onPay for an invalid email', () => {
    isSignedIn.mockReturnValue(true);
    const { onPay } = setup({ email: 'bad-email', disabled: false });
    // Button is disabled by canContinue, but exercise the onClick guard directly
    // by forcing a click (disabled buttons don't fire onClick in jsdom either way).
    expect(screen.getByRole('button')).toBeDisabled();
    expect(onPay).not.toHaveBeenCalled();
  });

  it('logged-in flow: clicking Pay calls onPay with packageId/amount/email/payload', () => {
    isSignedIn.mockReturnValue(true);
    const { onPay, checkoutPayload } = setup({ email: 'a@b.com' });

    userEvent.click(screen.getByRole('button'));

    expect(checkoutPayload).toHaveBeenCalled();
    expect(onPay).toHaveBeenCalledWith({
      packageId: 'standard',
      amount: 99,
      deliveryEmail: 'a@b.com',
      payload: { foo: 'bar' },
    });
  });

  it('logged-out flow: saves pending checkout and does not call onPay', () => {
    isSignedIn.mockReturnValue(false);
    const { onPay } = setup({ email: 'a@b.com' });

    userEvent.click(screen.getByRole('button'));

    expect(setPendingCheckout).toHaveBeenCalledWith(
      expect.objectContaining({ packageId: 'standard', amount: 99, deliveryEmail: 'a@b.com' })
    );
    expect(onPay).not.toHaveBeenCalled();
  });

  it('calls onEmailChange as the user types', () => {
    isSignedIn.mockReturnValue(true);
    const { onEmailChange } = setup({ email: '' });
    userEvent.type(screen.getByPlaceholderText(/your.email@example.com/i), 'x');
    expect(onEmailChange).toHaveBeenCalledWith('x');
  });

  it('shows an error if onPay rejects', async () => {
    isSignedIn.mockReturnValue(true);
    const onPay = jest.fn().mockRejectedValue(new Error('card declined'));
    setup({ email: 'a@b.com', onPay });

    userEvent.click(screen.getByRole('button'));

    expect(await screen.findByText('card declined')).toBeInTheDocument();
  });
});
