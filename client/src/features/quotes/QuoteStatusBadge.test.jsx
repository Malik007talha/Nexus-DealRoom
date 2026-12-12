import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QUOTE_STATUS_LABELS } from '../../constants/index.js';
import { QuoteStatusBadge } from './QuoteStatusBadge.jsx';

// Every status the server can return (see QUOTE_STATUS in server/src/constants/index.js).
const STATUSES = ['draft', 'pending_approval', 'approved', 'rejected', 'superseded', 'sent', 'signed'];

describe('QuoteStatusBadge', () => {
  it.each(STATUSES)('shows a readable label for "%s"', (status) => {
    render(<QuoteStatusBadge status={status} />);
    expect(screen.getByText(QUOTE_STATUS_LABELS[status])).toBeInTheDocument();
  });

  it('has a label for every status, and no stray extras', () => {
    expect(Object.keys(QUOTE_STATUS_LABELS).sort()).toEqual([...STATUSES].sort());
  });
});