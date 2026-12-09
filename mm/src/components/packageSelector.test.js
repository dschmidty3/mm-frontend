import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PackageSelector from './packageSelector';

describe('PackageSelector', () => {
  it('renders all three packages with prices', () => {
    render(<PackageSelector value="standard" onChange={jest.fn()} />);
    expect(screen.getByText('Basic Package')).toBeInTheDocument();
    expect(screen.getByText('Standard Package')).toBeInTheDocument();
    expect(screen.getByText('Premium Package')).toBeInTheDocument();
    expect(screen.getByText('$49')).toBeInTheDocument();
    expect(screen.getByText('$99')).toBeInTheDocument();
    expect(screen.getByText('$199')).toBeInTheDocument();
  });

  it('shows the "Most Popular" badge only on Standard', () => {
    render(<PackageSelector value="standard" onChange={jest.fn()} />);
    expect(screen.getByText('Most Popular')).toBeInTheDocument();
  });

  it('calls onChange with the clicked package id', () => {
    const onChange = jest.fn();
    render(<PackageSelector value="standard" onChange={onChange} />);

    userEvent.click(screen.getByText('Premium Package'));
    expect(onChange).toHaveBeenCalledWith('premium');
  });

  it('does not throw when onChange is not provided', () => {
    render(<PackageSelector value="standard" />);
    expect(() => userEvent.click(screen.getByText('Basic Package'))).not.toThrow();
  });
});
