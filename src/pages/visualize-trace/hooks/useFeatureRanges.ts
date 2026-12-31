import { useEffect, useState } from 'react';
import Papa from 'papaparse';
import { getDataset, getTreeDatasetLinks } from '@/lib/db/operations';
import { downloadRawDataset } from '@/lib/storage/helpers';
import { computeColumnRanges, type ColumnRange } from '../utils/columnRanges';

export interface FeatureRangesState {
  /** idle: no tree; loading; ready: ranges found; none: no linked dataset to learn from; error */
  status: 'idle' | 'loading' | 'ready' | 'none' | 'error';
  ranges: Record<string, ColumnRange>;
  /** Name of the dataset the ranges came from */
  source: string | null;
}

const idle: FeatureRangesState = { status: 'idle', ranges: {}, source: null };

// Reading a dataset is a large download, so each tree's ranges are looked up once per visit to the app
const cache = new Map<string, FeatureRangesState>();

/**
 * Typical values of the tree's numeric features, taken from the dataset linked to the tree.
 * They are hints for what to type, not limits: any number can still be entered.
 */
export function useFeatureRanges(treeId: string | null, numericFeatures: string[]): FeatureRangesState {
  const [state, setState] = useState<FeatureRangesState>(idle);
  const featureKey = [...numericFeatures].sort().join('|');

  useEffect(() => {
    if (!treeId) {
      setState(idle);
      return;
    }
    const cached = cache.get(`${treeId}:${featureKey}`);
    if (cached) {
      setState(cached);
      return;
    }

    let cancelled = false;
    setState({ status: 'loading', ranges: {}, source: null });

    async function load(id: string) {
      try {
        const links = (await getTreeDatasetLinks()).filter((l) => l.treeId === id);
        let result: FeatureRangesState = { status: 'none', ranges: {}, source: null };

        for (const link of links) {
          const dataset = await getDataset(link.datasetId);
          if (!dataset?.rawFilePath) continue;

          const blob = await downloadRawDataset(dataset.rawFilePath);
          const parsed = Papa.parse<Record<string, unknown>>(await blob.text(), {
            header: true,
            skipEmptyLines: true,
            dynamicTyping: true,
            transformHeader: (header) => header.trim(),
          });
          result = {
            status: 'ready',
            ranges: computeColumnRanges(parsed.data, numericFeatures),
            source: dataset.nickname || dataset.fileName || `Dataset #${dataset.id}`,
          };
          break;
        }

        cache.set(`${id}:${featureKey}`, result);
        if (!cancelled) setState(result);
      } catch (err) {
        console.error('Could not read typical ranges', err);
        if (!cancelled) setState({ status: 'error', ranges: {}, source: null });
      }
    }

    void load(treeId);
    return () => {
      cancelled = true;
    };
    // numericFeatures is represented by featureKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [treeId, featureKey]);

  return state;
}
