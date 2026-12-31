/**
 * Which client an Admin is working in.
 *
 * An Admin can read every company's data, so "work as this client" cannot rely on the database to
 * narrow the lists: the data functions ask getActiveCompanyId() and filter by it. For everyone
 * else it is always null and the database rules do the narrowing.
 */

export interface ClientView {
  id: string;
  name: string;
  country: string | null;
}

/** 'all' = the normal Admin view over every client */
export type ClientChoice = 'all' | ClientView;

const STORAGE_KEY = 'claimcpu-client-view';

/** What the pages remember in the browser about one client's work (see src/store/atoms) */
const REMEMBERED_WORK = [
  'ruleBuilder:datasetId',
  'ruleBuilder:rules',
  'selected-tree-id',
  'tree-search-query',
  'tree-current-page',
  'tableVisualizer:treeId',
  'tableVisualizer:datasetId',
  'tableVisualizer:selectedClaimIndex',
  'tableVisualizer:searchQuery',
  'tableVisualizer:fileMetadata',
];

let activeCompanyId: string | null = null;

export function getActiveCompanyId(): string | null {
  return activeCompanyId;
}

export function setActiveCompanyId(id: string | null) {
  activeCompanyId = id;
}

/** The choice made in this browser tab since signing in, or null if none was made yet. */
export function readClientChoice(userId: string): ClientChoice | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as
      | { userId?: string; choice?: ClientChoice }
      | null;
    if (!stored || stored.userId !== userId || !stored.choice) return null;
    if (stored.choice === 'all') return 'all';
    return typeof stored.choice.id === 'string' && stored.choice.id ? stored.choice : null;
  } catch {
    return null;
  }
}

export function saveClientChoice(userId: string, choice: ClientChoice) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ userId, choice }));
}

/** So that one client's tree, dataset or draft rules never open in another client */
export function forgetRememberedWork() {
  REMEMBERED_WORK.forEach((key) => localStorage.removeItem(key));
}

export function clearClientChoice() {
  sessionStorage.removeItem(STORAGE_KEY);
}
