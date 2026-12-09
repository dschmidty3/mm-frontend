import { render } from '@testing-library/react';
import Progress from './Progress';

describe('Progress', () => {
  // RTL's own render() wraps output in a <div> too, so container.firstChild
  // (not querySelector('div > div'), which also matches that wrapper) is the
  // unambiguous way to reach the component's own outer/inner bar elements.
  it('renders the inner bar width proportional to value', () => {
    const { container } = render(<Progress value={42} />);
    expect(container.firstChild.firstChild).toHaveStyle({ width: '42%' });
  });

  it('defaults to 0% when no value is given', () => {
    const { container } = render(<Progress />);
    expect(container.firstChild.firstChild).toHaveStyle({ width: '0%' });
  });
});
