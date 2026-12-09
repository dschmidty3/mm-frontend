import { setPendingCheckout, getPendingCheckout, clearPendingCheckout } from './pendingCheckout';

beforeEach(() => localStorage.clear());

describe('pendingCheckout', () => {
  it('returns null when nothing has been saved', () => {
    expect(getPendingCheckout()).toBeNull();
  });

  it('round-trips a saved payload', () => {
    const payload = { packageId: 'standard', amount: 99, deliveryEmail: 'a@b.com' };
    setPendingCheckout(payload);
    expect(getPendingCheckout()).toEqual(payload);
  });

  it('defaults to an empty object when saving null/undefined', () => {
    setPendingCheckout(undefined);
    expect(getPendingCheckout()).toEqual({});
  });

  it('clearPendingCheckout removes the saved payload', () => {
    setPendingCheckout({ packageId: 'basic' });
    clearPendingCheckout();
    expect(getPendingCheckout()).toBeNull();
  });

  it('returns null (not a throw) for corrupted JSON in storage', () => {
    localStorage.setItem('mm_pendingCheckout_v1', '{not valid json');
    expect(getPendingCheckout()).toBeNull();
  });

  it('returns null for valid JSON that is not an object (e.g. a bare number)', () => {
    localStorage.setItem('mm_pendingCheckout_v1', '42');
    expect(getPendingCheckout()).toBeNull();
  });
});
