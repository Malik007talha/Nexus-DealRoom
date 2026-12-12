import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signingService } from '../../services/signing.service.js';
import { SignForm } from './SignForm.jsx';

// jsdom has no canvas, so the drawing pad is replaced by a button that reports "ink drawn".
vi.mock('./SignaturePad.jsx', async () => {
  const React = await import('react');
  return {
    SignaturePad: React.forwardRef(function FakePad({ onInkChange }, ref) {
      React.useImperativeHandle(ref, () => ({
        clear: () => onInkChange(false),
        toDataUrl: () => 'data:image/png;base64,TEST',
      }));
      return React.createElement('button', { type: 'button', onClick: () => onInkChange(true) }, 'Simulate drawing');
    }),
  };
});

vi.mock('../../services/signing.service.js', () => ({ signingService: { sign: vi.fn() } }));

const submitButton = () => screen.getByRole('button', { name: 'Sign proposal' });

async function fillEverything(user, name = 'Bilal Ahmed') {
  await user.click(screen.getByRole('button', { name: 'Simulate drawing' }));
  await user.type(screen.getByLabelText('Your full name'), name);
  await user.click(screen.getByRole('checkbox'));
}

describe('SignForm', () => {
  beforeEach(() => {
    signingService.sign.mockReset();
  });

  it('stays disabled and says what is missing, in order', async () => {
    const user = userEvent.setup();
    render(<SignForm token="tok" onSigned={() => {}} />);

    expect(submitButton()).toBeDisabled();
    expect(screen.getByText('Draw your signature in the box.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Simulate drawing' }));
    expect(screen.getByText('Enter your full name.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Your full name'), 'Bilal Ahmed');
    expect(screen.getByText('Tick the box to agree.')).toBeInTheDocument();
    expect(submitButton()).toBeDisabled();

    await user.click(screen.getByRole('checkbox'));
    expect(submitButton()).toBeEnabled();
  });

  it('will not enable for a one-letter name', async () => {
    const user = userEvent.setup();
    render(<SignForm token="tok" onSigned={() => {}} />);
    await fillEverything(user, 'B');
    expect(submitButton()).toBeDisabled();
  });

  it('goes back to disabled when the signature is cleared', async () => {
    const user = userEvent.setup();
    render(<SignForm token="tok" onSigned={() => {}} />);
    await fillEverything(user);
    expect(submitButton()).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /clear and redraw/i }));
    expect(submitButton()).toBeDisabled();
    expect(screen.getByText('Draw your signature in the box.')).toBeInTheDocument();
  });

  it('sends the trimmed name, consent and the drawn image, then reports success', async () => {
    const user = userEvent.setup();
    const onSigned = vi.fn();
    signingService.sign.mockResolvedValue({ status: 'signed' });
    render(<SignForm token="tok123" onSigned={onSigned} />);

    await fillEverything(user, '  Bilal Ahmed  ');
    await user.click(submitButton());

    await waitFor(() => expect(onSigned).toHaveBeenCalledTimes(1));
    expect(signingService.sign).toHaveBeenCalledWith('tok123', {
      signerName: 'Bilal Ahmed',
      consent: true,
      signature: 'data:image/png;base64,TEST',
    });
  });

  it('shows the server message and stays open when signing fails', async () => {
    const user = userEvent.setup();
    const onSigned = vi.fn();
    signingService.sign.mockRejectedValue(Object.assign(new Error('Something broke on the server'), { status: 500 }));
    render(<SignForm token="tok" onSigned={onSigned} />);

    await fillEverything(user);
    await user.click(submitButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Something broke on the server');
    expect(onSigned).not.toHaveBeenCalled();
  });

  it('reloads the page state when the proposal was already signed elsewhere (409)', async () => {
    const user = userEvent.setup();
    const onSigned = vi.fn();
    signingService.sign.mockRejectedValue(Object.assign(new Error('Already signed'), { status: 409 }));
    render(<SignForm token="tok" onSigned={onSigned} />);

    await fillEverything(user);
    await user.click(submitButton());

    await waitFor(() => expect(onSigned).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});