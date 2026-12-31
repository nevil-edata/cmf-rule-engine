import { describe, it, expect } from 'vitest';
import { linkedDatasetCount, pairingFor, sortByPairing } from './pairing';

const tree = { id: 't1', companyId: 'gig' };
const links = [{ treeId: 't1', datasetId: 13 }];
const datasets = [
  { id: 9, companyId: 'sample_motor' },
  { id: 12, companyId: 'gig' },
  { id: 13, companyId: 'gig' },
];

describe('tree and dataset pairing', () => {
  it('calls a linked dataset linked, even from the same company', () => {
    expect(pairingFor(tree, datasets[2], links)).toBe('linked');
  });

  it('calls an unlinked dataset of the same company same-company', () => {
    expect(pairingFor(tree, datasets[1], links)).toBe('same-company');
  });

  it('calls another company\'s dataset other-company', () => {
    expect(pairingFor(tree, datasets[0], links)).toBe('other-company');
  });

  it('puts linked first, then same company, then other companies', () => {
    expect(sortByPairing(tree, datasets, links).map((d) => d.id)).toEqual([13, 12, 9]);
  });

  it('counts each linked dataset once', () => {
    expect(linkedDatasetCount('t1', [...links, ...links])).toBe(1);
    expect(linkedDatasetCount('other', links)).toBe(0);
  });
});
