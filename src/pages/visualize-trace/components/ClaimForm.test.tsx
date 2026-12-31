import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ClaimForm } from './ClaimForm';
import type { FeatureInfo } from '../utils/extractFeatures';

const features = new Map<string, FeatureInfo>([
  ['Damage_Left', { name: 'Damage_Left', type: 'boolean', conditions: [] }],
  ['ClaimRatio', { name: 'ClaimRatio', type: 'number', conditions: [] }],
]);

describe('ClaimForm', () => {
  it('shows each yes/no feature as a No / Yes choice that starts at No', () => {
    render(<ClaimForm claim={{}} onChange={vi.fn()} features={features} />);
    const group = screen.getByRole('group', { name: 'Damage Left' });
    expect(within(group).getByRole('button', { name: 'No' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: 'Yes' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/Choose Yes if the statement is true/)).toBeInTheDocument();
  });

  it('sets 1 for Yes and 0 for No', async () => {
    const onChange = vi.fn();
    render(<ClaimForm claim={{}} onChange={onChange} features={features} />);
    const group = screen.getByRole('group', { name: 'Damage Left' });
    await userEvent.click(within(group).getByRole('button', { name: 'Yes' }));
    expect(onChange).toHaveBeenLastCalledWith({ Damage_Left: 1 });
  });

  it('shows the typical range and its source under a number box', () => {
    render(
      <ClaimForm
        claim={{}}
        onChange={vi.fn()}
        features={features}
        rangeInfo={{
          status: 'ready',
          source: 'gig.csv',
          ranges: { ClaimRatio: { min: 0, max: 9, low: 0.1, high: 4.5, median: 1.2, count: 10 } },
        }}
      />
    );
    expect(screen.getByText('Typical: 0.1 - 4.5')).toBeInTheDocument();
    expect(screen.getByText(/middle 90% of values in gig.csv/)).toBeInTheDocument();
    expect(screen.getByLabelText('ClaimRatio')).toHaveAttribute('placeholder', 'e.g. 1.2');
  });

  it('says so when there is no linked dataset, and still allows any number', () => {
    render(<ClaimForm claim={{}} onChange={vi.fn()} features={features} rangeInfo={{ status: 'none', ranges: {}, source: null }} />);
    expect(screen.getByText(/No linked dataset to suggest typical values/)).toBeInTheDocument();
    expect(screen.getByLabelText('ClaimRatio')).toBeEnabled();
  });
});
