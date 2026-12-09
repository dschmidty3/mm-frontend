import { render, screen } from '@testing-library/react';
import OrderSummary from './orderSummary';

describe('OrderSummary', () => {
  it('renders book title, assembled author name, format line, and total', () => {
    render(
      <OrderSummary
        bookTitle="My Book"
        details={{ prefix: 'Dr.', firstName: 'Jane', lastName: 'Doe', suffix: 'Jr.' }}
        design={{ trim: '6x9', typography: 'hybrid', layout: 'standard' }}
        packageId="standard"
        packagePrices={{ basic: 49, standard: 99, premium: 199 }}
      />
    );

    expect(screen.getByText('My Book')).toBeInTheDocument();
    expect(screen.getByText('Dr. Jane Doe Jr.')).toBeInTheDocument();
    expect(screen.getByText('6x9 • hybrid • standard')).toBeInTheDocument();
    expect(screen.getByText('$99')).toBeInTheDocument();
  });

  it('shows placeholders for missing title/author/design', () => {
    render(<OrderSummary details={{}} design={{}} packageId="standard" packagePrices={{ standard: 99 }} />);
    // Book title and author both render as a bare em dash placeholder.
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.getByText('— • — • —')).toBeInTheDocument();
  });

  it('defaults total to 0 for an unknown packageId', () => {
    render(<OrderSummary details={{}} design={{}} packageId="nonexistent" packagePrices={{ standard: 99 }} />);
    expect(screen.getByText('$0')).toBeInTheDocument();
  });

  it('omits empty name parts cleanly (no stray whitespace/placeholders)', () => {
    render(<OrderSummary details={{ firstName: 'Jane' }} design={{}} packageId="standard" packagePrices={{ standard: 99 }} />);
    expect(screen.getByText('Jane')).toBeInTheDocument();
  });
});
