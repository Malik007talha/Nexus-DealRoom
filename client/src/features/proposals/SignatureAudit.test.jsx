import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { proposalsService } from '../../services/proposals.service.js';
import { SignatureAudit } from './SignatureAudit.jsx';

vi.mock('../../services/proposals.service.js', () => ({ proposalsService: { signature: vi.fn() } }));

const record = {
  signerName: 'Bilal Ahmed',
  consent: true,
  signedAt: '2026-12-11T09:30:00.000Z',
  ip: '203.0.113.7',
  userAgent: 'Mozilla/5.0 TestBrowser',
  unsignedPdfSha256: 'a'.repeat(64),
  signedPdfSha256: 'b'.repeat(64),
  signatureImageSha256: 'c'.repeat(64),
};

describe('SignatureAudit', () => {
  beforeEach(() => {
    proposalsService.signature.mockReset();
  });

  it('shows who signed, from where, the consent, and all three fingerprints', async () => {
    proposalsService.signature.mockResolvedValue(record);
    render(<SignatureAudit proposalId="p1" />);

    expect(await screen.findByText('Bilal Ahmed')).toBeInTheDocument();
    expect(screen.getByText('203.0.113.7')).toBeInTheDocument();
    expect(screen.getByText('Mozilla/5.0 TestBrowser')).toBeInTheDocument();
    expect(screen.getByText('Agreed to sign electronically')).toBeInTheDocument();
    ['a', 'b', 'c'].forEach((ch) => expect(screen.getByText(ch.repeat(64))).toBeInTheDocument());
    expect(proposalsService.signature).toHaveBeenCalledWith('p1');
  });

  it('shows an error with a retry button when the record cannot be loaded', async () => {
    proposalsService.signature.mockRejectedValue(new Error('Could not load the signing record'));
    render(<SignatureAudit proposalId="p1" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the signing record');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});