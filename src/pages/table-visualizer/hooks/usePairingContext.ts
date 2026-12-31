import { useEffect, useState } from 'react';
import { getTreeDatasetLinks } from '@/lib/db/operations';
import { supabase } from '@/lib/db/supabase';
import { getActiveCompanyId } from '@/lib/auth/clientView';
import { emptyPairingContext, type PairingContext } from '../utils/pairing';

/** The tree-to-dataset links and company names that let Score Claims say which pairs belong together. */
export function usePairingContext(): PairingContext {
  const [context, setContext] = useState<PairingContext>(emptyPairingContext);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const companyId = getActiveCompanyId();
      let companyQuery = supabase.from('companies').select('id, name, country');
      if (companyId) companyQuery = companyQuery.eq('id', companyId);

      const [links, companies] = await Promise.all([
        getTreeDatasetLinks().catch(() => []),
        Promise.resolve(companyQuery)
          .then(({ data }) => data ?? [])
          .catch(() => []),
      ]);
      if (cancelled) return;

      const companyNames: Record<string, string> = {};
      for (const c of companies as { id: string; name: string; country: string | null }[]) {
        companyNames[c.id] = c.country ? `${c.name} (${c.country})` : c.name;
      }
      setContext({ links, companyNames });
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return context;
}
