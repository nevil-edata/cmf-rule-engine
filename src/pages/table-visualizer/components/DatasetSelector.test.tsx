import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { DatasetSelector } from './DatasetSelector';
import type { Tree } from '@/lib/types/tree';

vi.mock('@/lib/db/operations', () => ({
  getDatasets: async () => [
    { id: 9, fileName: 'sample_motor.csv', insuranceCompany: 'Sample Motor', country: 'Saudi', rows: 10, columns: 5, companyId: 'mut', rawFilePath: 'a' },
    { id: 13, fileName: 'gig_egypt.csv', insuranceCompany: 'GIG', country: 'Egypt', rows: 20, columns: 5, companyId: 'gig', rawFilePath: 'b' },
  ],
}));
vi.mock('@/lib/storage/helpers', () => ({ downloadRawDataset: vi.fn() }));

const gigTree = { id: 't1', name: 'gig claims 2', companyId: 'gig', treeType: 'motor', structure: [], createdAt: new Date() } as Tree;
const pairing = { links: [{ treeId: 't1', datasetId: 13 }], companyNames: { gig: 'GIG (Egypt)', mut: 'Sample Motor (Saudi)' } };

describe('DatasetSelector with a tree chosen', () => {
  it('pre-selects the dataset linked to the tree and says so', async () => {
    render(<DatasetSelector onDatasetSelect={vi.fn()} isLoading={false} tree={gigTree} pairing={pairing} />);
    expect(await screen.findByText(/Pre-selected: this dataset is linked to gig claims 2/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Load Dataset/ })).toBeEnabled();
  });

  it('selects nothing for a tree with no link', async () => {
    const other = { ...gigTree, id: 't2' } as Tree;
    render(<DatasetSelector onDatasetSelect={vi.fn()} isLoading={false} tree={other} pairing={pairing} />);
    await waitFor(() => expect(screen.queryByText(/Loading datasets/)).not.toBeInTheDocument());
    expect(screen.queryByText(/Pre-selected/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Load Dataset/ })).toBeDisabled();
  });

  it('behaves as before when no tree is chosen', async () => {
    render(<DatasetSelector onDatasetSelect={vi.fn()} isLoading={false} />);
    await waitFor(() => expect(screen.queryByText(/Loading datasets/)).not.toBeInTheDocument());
    expect(screen.queryByText(/Pre-selected/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Load Dataset/ })).toBeDisabled();
  });
});
