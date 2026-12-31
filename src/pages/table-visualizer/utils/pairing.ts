import type { Tree } from '@/lib/types/tree';
import type { TreeDatasetLink } from '@/lib/db/operations';

/**
 * How well a dataset fits a tree.
 * - linked: someone linked this tree to this dataset (the intended pair)
 * - same-company: same company, not linked; probably fine
 * - other-company: a different company's file; the tree's columns almost certainly will not be there
 */
export type Pairing = 'linked' | 'same-company' | 'other-company';

export interface PairingContext {
  links: TreeDatasetLink[];
  /** company id -> display name, for labels */
  companyNames: Record<string, string>;
}

export const emptyPairingContext: PairingContext = { links: [], companyNames: {} };

export function pairingFor(
  tree: Pick<Tree, 'id' | 'companyId'>,
  dataset: { id: number; companyId: string },
  links: TreeDatasetLink[]
): Pairing {
  if (links.some((l) => l.treeId === tree.id && l.datasetId === dataset.id)) return 'linked';
  return tree.companyId === dataset.companyId ? 'same-company' : 'other-company';
}

const rank: Record<Pairing, number> = { linked: 0, 'same-company': 1, 'other-company': 2 };

/** Best fits first; keeps the original order within a group. */
export function sortByPairing<T extends { id: number; companyId: string }>(
  tree: Pick<Tree, 'id' | 'companyId'>,
  datasets: T[],
  links: TreeDatasetLink[]
): T[] {
  return datasets
    .map((d, index) => ({ d, index, p: rank[pairingFor(tree, d, links)] }))
    .sort((a, b) => a.p - b.p || a.index - b.index)
    .map((x) => x.d);
}

export const pairingLabel: Record<Pairing, string> = {
  linked: 'Linked to this tree',
  'same-company': 'Same company',
  'other-company': 'Different company',
};

export function linkedDatasetCount(treeId: string, links: TreeDatasetLink[]): number {
  return new Set(links.filter((l) => l.treeId === treeId).map((l) => l.datasetId)).size;
}
