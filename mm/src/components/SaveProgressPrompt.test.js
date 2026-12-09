import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SaveProgressPrompt from './SaveProgressPrompt';

describe('SaveProgressPrompt', () => {
  it('renders nothing when isOpen is false', () => {
    const { container } = render(<SaveProgressPrompt isOpen={false} onClose={jest.fn()} onSaveWithoutAccount={jest.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the prompt and wires both buttons when isOpen is true', () => {
    const onClose = jest.fn();
    const onSaveWithoutAccount = jest.fn();

    render(<SaveProgressPrompt isOpen onClose={onClose} onSaveWithoutAccount={onSaveWithoutAccount} />);

    expect(screen.getByRole('heading', { name: /Save your progress/i })).toBeInTheDocument();

    userEvent.click(screen.getByText('Cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);

    userEvent.click(screen.getByText('Save & Continue'));
    expect(onSaveWithoutAccount).toHaveBeenCalledTimes(1);
  });
});
