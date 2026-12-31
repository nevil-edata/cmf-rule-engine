import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActiveCompanyId } from '../auth/clientView';
import { getDataset, getDatasets, getDatasetsWithRulesets, getRulesetForDataset, getTreeById, getTreeDatasetLinks, getTrees } from './operations';
import { getCompanyPendingSlotRequest, registerCompanyUser } from './client-operations';

/** Filters used by each query, as "table.column=value" */
let filters: string[];
const invoke = vi.fn();

vi.mock('./supabase', () => {
  const query = (table: string) => {
    const result = { data: [], error: null };
    const q: Record<string, unknown> = {
      select: () => q,
      order: () => q,
      eq: (column: string, value: unknown) => {
        filters.push(`${table}.${column}=${value}`);
        return q;
      },
      single: async () => ({ data: null, error: { code: 'PGRST116', message: 'none' } }),
      maybeSingle: async () => ({ data: null, error: null }),
      then: (ok: (value: typeof result) => unknown) => Promise.resolve(result).then(ok),
    };
    return q;
  };
  return {
    supabase: {
      from: query,
      auth: { getUser: async () => ({ data: { user: { id: 'admin-1' } } }) },
      functions: { invoke: (...args: unknown[]) => invoke(...args) },
    },
  };
});

const reads: [string, () => Promise<unknown>, string][] = [
  ['getTrees', () => getTrees(), 'trees'],
  ['getTreeById', () => getTreeById('t-1'), 'trees'],
  ['getDatasets', () => getDatasets(), 'datasets'],
  ['getDataset', () => getDataset(1), 'datasets'],
  ['getDatasetsWithRulesets', () => getDatasetsWithRulesets(), 'datasets'],
  ['getRulesetForDataset', () => getRulesetForDataset(1), 'rule_sets'],
  ['getTreeDatasetLinks', () => getTreeDatasetLinks(), 'dataset_tree_associations'],
];

beforeEach(() => {
  filters = [];
  invoke.mockReset().mockResolvedValue({ data: { user_id: 'u' }, error: null });
  setActiveCompanyId(null);
});

describe('Data an Admin sees while working in a client', () => {
  it.each(reads)('%s returns only that client', async (_name, read, table) => {
    setActiveCompanyId('co-1');
    await read();
    expect(filters).toContain(`${table}.company_id=co-1`);
  });

  it.each(reads)('%s is not narrowed when no client is chosen', async (_name, read) => {
    await read();
    expect(filters.filter((f) => f.includes('company_id'))).toEqual([]);
  });

  it('registers users and reads slot requests for that client', async () => {
    setActiveCompanyId('co-1');
    await registerCompanyUser('a@b.co', 'A B', 'client_user');
    expect(invoke.mock.calls[0][1].body.company_id).toBe('co-1');

    await getCompanyPendingSlotRequest();
    expect(filters).toContain('slot_requests.company_id=co-1');
  });
});
