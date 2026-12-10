import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { WorkflowProvider, useWorkflow } from '../store/workflowContext';
import { getWorkflowOptions } from '../api/options';
import { clearWorkflowFiles } from '../utils/fileStore';

jest.mock('../api/options');
jest.mock('../utils/fileStore');

// PaymentSuccessStep reads REACT_APP_API_BASE_URL once at module-load time
// to decide dev-mock vs. real-backend verification. Deleting it here (before
// the dynamic require below) — rather than via jest.resetModules() later —
// keeps this file's module registry single and shared with the statically
// imported workflowContext.js, so useWorkflow() resolves against the same
// Context instance as the <WorkflowProvider> these tests render.
delete process.env.REACT_APP_API_BASE_URL;
const PaymentSuccessStep = require('./paymentSuccessStep').default;

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname}</div>;
}

function OrderStatusProbe() {
  const { order } = useWorkflow();
  return <div data-testid="order-status">{order?.paymentStatus || ''}</div>;
}

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <WorkflowProvider>
        <OrderStatusProbe />
        <Routes>
          <Route path="/workflow/payment/success" element={<PaymentSuccessStep />} />
          <Route path="/workflow/order" element={<div>Order page</div>} />
        </Routes>
      </WorkflowProvider>
      <LocationProbe />
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  getWorkflowOptions.mockResolvedValue({
    ages: [], categories: [], channels: [], demographics: [], experiences: [], subcategories: [], tags: [],
  });
  clearWorkflowFiles.mockResolvedValue(undefined);
});

describe('PaymentSuccessStep — dev mock path (no backend configured)', () => {
  it('marks the order paid', async () => {
    // The mock branch has no real async boundary (no backend call to await),
    // so it resolves within the same render — nothing to catch mid-flight.
    renderAt('/workflow/payment/success?session_id=sess_123');

    await waitFor(() => expect(screen.getByTestId('order-status')).toHaveTextContent('paid'));
    expect(screen.getByText('Payment Confirmed')).toBeInTheDocument();
  });

  it('redirects to /workflow/order — the route that actually renders the paid Download view', async () => {
    // Regression test: this used to redirect to /workflow/download, a path
    // with no matching route in workflowPage.js, which left the order stuck
    // showing a blank page instead of the "Order Complete" / download screen.
    renderAt('/workflow/payment/success?session_id=sess_123');

    await waitFor(() => expect(screen.getByTestId('loc')).toHaveTextContent('/workflow/order'), { timeout: 2000 });
  });

  it('stores the Stripe session id onto order.lastCheckoutSessionId', async () => {
    renderAt('/workflow/payment/success?session_id=sess_abc');

    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem('mm_workflow_order_v1') || '{}').lastCheckoutSessionId).toBe('sess_abc')
    );
  });
});
