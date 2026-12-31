import { useState, useEffect } from 'react';
import { AlertTriangle, Database, Loader2, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { getDatasets, type DatasetWithStatus } from '@/lib/db/operations';
import { downloadRawDataset } from '@/lib/storage/helpers';
import type { Tree } from '@/lib/types/tree';
import { emptyPairingContext, pairingFor, pairingLabel, sortByPairing, type PairingContext } from '../utils/pairing';

interface DatasetSelectorProps {
  onDatasetSelect: (file: File, datasetName: string, datasetId: number) => Promise<void>;
  isLoading: boolean;
  /** The tree chosen in Step 1; datasets are then ordered and labelled by how well they fit it */
  tree?: Tree | null;
  pairing?: PairingContext;
}

export function DatasetSelector({ onDatasetSelect, isLoading, tree = null, pairing = emptyPairingContext }: DatasetSelectorProps) {
  const [datasets, setDatasets] = useState<DatasetWithStatus[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<number | null>(null);
  const [loadingDatasets, setLoadingDatasets] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [autoPickedId, setAutoPickedId] = useState<number | null>(null);

  useEffect(() => {
    loadDatasets();
  }, []);

  async function loadDatasets() {
    try {
      const data = await getDatasets();
      setDatasets(data);
    } catch (err) {
      console.error('Failed to load datasets:', err);
    } finally {
      setLoadingDatasets(false);
    }
  }

  async function handleLoadDataset() {
    if (!selectedDatasetId) return;

    const dataset = datasets.find(d => d.id === selectedDatasetId);
    if (!dataset?.rawFilePath) {
      alert('No raw file available for this dataset');
      return;
    }

    setDownloading(true);
    try {
      // Download raw CSV from storage (for tree evaluation)
      const blob = await downloadRawDataset(dataset.rawFilePath);

      // Convert blob to File
      const file = new File(
        [blob],
        dataset.fileName || `dataset_${dataset.id}.csv`,
        { type: 'text/csv' }
      );

      // Pass to parent component with dataset_id for financial metrics
      await onDatasetSelect(file, dataset.fileName || `Dataset ${dataset.id}`, dataset.id);
    } catch (err) {
      console.error('Failed to load dataset:', err);
      alert('Failed to load dataset from storage');
    } finally {
      setDownloading(false);
    }
  }

  // When a tree is chosen and nothing is picked yet, pre-select the dataset linked to it
  const treeId = tree?.id ?? null;
  const linksKey = pairing.links.length;
  useEffect(() => {
    // Never override a dataset the person picked themselves
    if (!tree || datasets.length === 0) return;
    if (selectedDatasetId !== null && selectedDatasetId !== autoPickedId) return;
    const best = sortByPairing(tree, datasets, pairing.links)[0];
    if (best && pairingFor(tree, best, pairing.links) === 'linked') {
      setSelectedDatasetId(best.id);
      setAutoPickedId(best.id);
    } else if (selectedDatasetId !== null) {
      // The earlier automatic choice no longer fits the new tree
      setSelectedDatasetId(null);
      setAutoPickedId(null);
    }
    // Only when the tree, the list or the links change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [treeId, datasets, linksKey]);

  const ordered = tree ? sortByPairing(tree, datasets, pairing.links) : datasets;
  const selectedDataset = datasets.find(d => d.id === selectedDatasetId);
  const selectedFit = tree && selectedDataset ? pairingFor(tree, selectedDataset, pairing.links) : null;

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <SearchableSelect
          aria-label="Dataset"
          value={selectedDatasetId?.toString() ?? ''}
          onChange={(v) => {
            setSelectedDatasetId(v ? Number(v) : null);
            setAutoPickedId(null);
          }}
          placeholder="-- Select a dataset --"
          searchPlaceholder="Type a file or company name…"
          options={ordered.map(d => {
            const fit = tree ? pairingLabel[pairingFor(tree, d, pairing.links)] : null;
            return {
              value: d.id.toString(),
              label: d.fileName || `Dataset ${d.id}`,
              hint: `${fit ? `${fit} - ` : ''}${d.insuranceCompany} - ${d.country} (${d.rows} rows)`,
            };
          })}
          disabled={loadingDatasets || isLoading || downloading}
        />

        {selectedDataset && (
          <div className="rounded border p-2" style={{ borderColor: 'var(--color-input)', backgroundColor: 'var(--color-muted)' }}>
            <div className="flex items-start gap-2">
              <Database className="h-4 w-4 text-info flex-shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground">
                  {selectedDataset.fileName || `Dataset #${selectedDataset.id}`}
                </p>
                <div className="mt-1 space-y-0.5">
                  <p className="text-[10px] text-muted-foreground">
                    <span className="font-medium">Company:</span> {selectedDataset.insuranceCompany}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    <span className="font-medium">Country:</span> {selectedDataset.country}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    <span className="font-medium">Size:</span> {selectedDataset.rows} rows × {selectedDataset.columns} columns
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {selectedFit === 'linked' && selectedDataset && (
          <p className="text-xs text-success">
            {autoPickedId === selectedDataset.id ? 'Pre-selected: ' : ''}this dataset is linked to {tree?.name}.
          </p>
        )}
        {selectedFit === 'other-company' && (
          <div className="flex items-start gap-2 rounded p-2 text-xs text-warning" role="alert">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
            <span>
              This dataset belongs to a different company than {tree?.name}
              {tree && pairing.companyNames[tree.companyId] ? ` (${pairing.companyNames[tree.companyId]})` : ''}. The
              tree&apos;s columns are probably not in it.
            </span>
          </div>
        )}

        <Button
          onClick={handleLoadDataset}
          disabled={!selectedDatasetId || isLoading || downloading}
          className="w-full h-8"
          size="sm"
        >
          {downloading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" />
              Load Dataset
            </>
          )}
        </Button>
      </div>

      {loadingDatasets && (
        <div className="flex items-center justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mr-2" />
          <span className="text-sm text-muted-foreground">Loading datasets...</span>
        </div>
      )}
    </div>
  );
}
