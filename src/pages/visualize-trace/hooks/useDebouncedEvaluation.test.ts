import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useDebouncedEvaluation } from './useDebouncedEvaluation';
import type { TreeNode } from '@/lib/types/tree';

const trees: { title: string; root: TreeNode }[] = [
  {
    title: 'tree 1',
    root: { condition: 'amount > 100', true_branch: { value: 0.9 }, false_branch: { value: 0.1 } },
  },
];

describe('useDebouncedEvaluation', () => {
  it('scores a claim even when no claim number is entered, using a default label', async () => {
    const { result } = renderHook(() => useDebouncedEvaluation({ amount: 500 }, trees, 0));
    await waitFor(() => expect(result.current.result).not.toBeNull());
    expect(result.current.result?.claimNumber).toBe('Test claim');
    expect(result.current.error).toBeNull();
  });

  it('keeps the claim number the person typed', async () => {
    const { result } = renderHook(() => useDebouncedEvaluation({ 'Claim number': 'CLM-7', amount: 5 }, trees, 0));
    await waitFor(() => expect(result.current.result).not.toBeNull());
    expect(result.current.result?.claimNumber).toBe('CLM-7');
  });

  it('shows nothing when there is no tree', () => {
    const { result } = renderHook(() => useDebouncedEvaluation({ amount: 5 }, undefined, 0));
    expect(result.current.result).toBeNull();
  });
});
