import { useState } from 'react';
import { CheckCircle2, AlertCircle, Download, Loader2 } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { SearchBar } from './SearchBar';
import { CsvUploader } from './CsvUploader';
import { DatasetSelector } from './DatasetSelector';
import { RulesDatasetSelector } from './RulesDatasetSelector';
import { AnalysisModeSelector } from './AnalysisModeSelector';
import type { Tree } from '@/lib/types/tree';
import { linkedDatasetCount, type PairingContext } from '../utils/pairing';
import type { ValidationResult } from '@/lib/processing/TabularClaimsProcessor';
import type { AnalysisMode } from '@/store/atoms/tableVisualization';
import type { RuleItem } from '@/lib/types/ruleBuilder';

interface SidebarProps {
  // Analysis mode
  analysisMode: AnalysisMode;
  onAnalysisModeChange: (mode: AnalysisMode) => void;

  // Tree selection (for trees mode)
  trees: Tree[];
  /** Which datasets are linked to which tree, and company names, for the pairing hints */
  pairing: PairingContext;
  selectedTreeId: string | null;
  onTreeSelect: (id: string) => void;

  // Data source (trees mode)
  onDatasetSelect: (file: File, name: string, datasetId: number) => Promise<void>;
  onCsvUpload: (file: File) => void;
  isParsing: boolean;

  // Data source (rules mode)
  onRulesDatasetSelect: (file: File, name: string, datasetId: number, rules: RuleItem[]) => Promise<void>;

  // Search
  searchQuery: string;
  onSearchChange: (query: string) => void;
  claimNumbers?: string[];

  // Validation
  validation: ValidationResult | null;
  onClaimNumberChange: (column: string) => void;

  // Actions
  onProcess: () => void;
  onExport: () => void;
  isProcessing: boolean;
  hasResults: boolean;
  isExporting: boolean;

  // File management
  fileMetadata: { name: string; size: number } | null;
  onClearFile: () => void;
  selectedFile: File | null;

  // Rules mode specific
  ruleCount?: number;
}

export function Sidebar(props: SidebarProps) {
  const {
    analysisMode,
    onAnalysisModeChange,
    trees,
    pairing,
    selectedTreeId,
    onTreeSelect,
    onDatasetSelect,
    onCsvUpload,
    isParsing,
    onRulesDatasetSelect,
    searchQuery,
    onSearchChange,
    claimNumbers,
    validation,
    onClaimNumberChange,
    onProcess,
    onExport,
    isProcessing,
    hasResults,
    isExporting,
    fileMetadata,
    onClearFile,
    selectedFile,
    ruleCount,
  } = props;

  const [dataSourceTab, setDataSourceTab] = useState('upload');

  // Why Evaluate is not available yet, in the order the steps are done
  const hasData = Boolean(fileMetadata && fileMetadata.name);
  let evaluateBlocker: string | null = null;
  if (analysisMode === 'trees' && !selectedTreeId) {
    evaluateBlocker = 'Step 1: choose a decision tree';
  } else if (!hasData) {
    evaluateBlocker = analysisMode === 'trees' ? 'Step 2: upload a CSV or load a dataset' : 'Step 1: load a dataset that has rules';
  } else if (!validation) {
    evaluateBlocker = 'Reading the file...';
  } else if (analysisMode === 'trees' && validation.missingColumns.length > 0) {
    evaluateBlocker = 'Step 3: the file is missing columns this tree needs';
  } else if (analysisMode === 'trees' && !validation.claimNumberColumn) {
    evaluateBlocker = 'Step 3: pick the claim number column';
  } else if (analysisMode === 'rules' && !ruleCount) {
    evaluateBlocker = 'This dataset has no rules yet. Add some on the Rules page';
  }
  const stepNumber = (n: number) => (analysisMode === 'trees' ? n : n - 1);

  return (
    <aside
      className="w-[10%] min-w-[280px] max-w-[400px] flex-shrink-0 border-r flex flex-col overflow-y-auto"
      style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-card)' }}
    >
      {/* Section 0: Analysis Mode Selector */}
      <div className="border-b p-4" style={{ borderBottomWidth: '1px', borderColor: 'var(--color-border)' }}>
        <Label className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2 block">
          Analysis Mode
        </Label>
        <AnalysisModeSelector
          value={analysisMode}
          onChange={onAnalysisModeChange}
          disabled={isParsing || isProcessing}
        />
      </div>

      {/* Section 1: Tree Selection (Trees mode only) */}
      {analysisMode === 'trees' && (
        <div className="border-b p-4" style={{ borderBottomWidth: '1px', borderColor: 'var(--color-border)' }}>
          <Label className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2 block">
            Step {stepNumber(1)} - Decision Tree Model
          </Label>
          <SearchableSelect
            aria-label="Decision tree model"
            value={selectedTreeId || ''}
            onChange={onTreeSelect}
            placeholder="-- Select a tree --"
            searchPlaceholder="Type a tree name…"
            clearLabel="-- No tree --"
            className="h-8 font-mono"
            options={trees.map((tree) => {
              const linked = linkedDatasetCount(tree.id, pairing.links);
              const company = pairing.companyNames[tree.companyId];
              return {
                value: tree.id,
                label: tree.name,
                hint: [tree.treeType, company, linked > 0 ? `${linked} linked dataset${linked === 1 ? '' : 's'}` : 'no linked dataset']
                  .filter(Boolean)
                  .join(' - '),
              };
            })}
          />
        </div>
      )}

      {/* Rules mode: Show loaded rule count */}
      {analysisMode === 'rules' && ruleCount !== undefined && ruleCount > 0 && (
        <div className="border-b px-4 py-2" style={{ borderBottomWidth: '1px', borderColor: 'var(--color-border)' }}>
          <div className="flex items-center gap-2 text-xs text-success">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{ruleCount} rules loaded</span>
          </div>
        </div>
      )}

      {/* Section 2: Data Source */}
      <div className="border-b p-4" style={{ borderBottomWidth: '1px', borderColor: 'var(--color-border)' }}>
        <Label className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2 block">
          Step {stepNumber(2)} - Data Source
        </Label>

        {fileMetadata && fileMetadata.name ? (
          <div className="rounded border p-3 mb-3" style={{ borderColor: 'var(--color-input)', backgroundColor: 'var(--color-muted)' }}>
            <div className="flex items-start justify-between mb-2">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground truncate">
                  {fileMetadata.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {(fileMetadata.size / 1024).toFixed(1)} KB
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClearFile}
                className="h-6 px-2"
              >
                <span className="text-xs">Clear</span>
              </Button>
            </div>
          </div>
        ) : analysisMode === 'trees' ? (
          // Trees mode: Upload CSV or select raw dataset
          <Tabs value={dataSourceTab} onValueChange={setDataSourceTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 h-8 bg-card">
              <TabsTrigger value="upload" className="text-xs">Upload</TabsTrigger>
              <TabsTrigger value="dataset" className="text-xs">Dataset</TabsTrigger>
            </TabsList>

            <TabsContent value="upload" className="mt-3">
              <CsvUploader
                onFileSelect={onCsvUpload}
                selectedFile={selectedFile}
                onClear={onClearFile}
                isProcessing={isParsing}
              />
            </TabsContent>

            <TabsContent value="dataset" className="mt-3">
              <DatasetSelector
                onDatasetSelect={onDatasetSelect}
                isLoading={isParsing}
                tree={trees.find((t) => t.id === selectedTreeId) ?? null}
                pairing={pairing}
              />
            </TabsContent>
          </Tabs>
        ) : (
          // Rules mode: Select dataset with rules (loads aligned data)
          <RulesDatasetSelector
            onDatasetSelect={onRulesDatasetSelect}
            isLoading={isParsing}
          />
        )}
      </div>

      {/* Section 3: Validation Status */}
      <div className="border-b p-4" style={{ borderBottomWidth: '1px', borderColor: 'var(--color-border)' }}>
        <Label className="text-[10px] uppercase tracking-wider text-muted-foreground mb-3 block">
          Step {stepNumber(3)} - Check the File
        </Label>

        {!validation ? (
          <p className="text-xs text-muted-foreground">
            {analysisMode === 'trees' && fileMetadata && !selectedTreeId
              ? 'Select a decision tree to check this file’s columns'
              : 'Load data to check its columns'}
          </p>
        ) : (
          <div className="space-y-3">
            {/* Claim Number Selector */}
            <div>
              <Label className="text-xs text-muted-foreground mb-1 block">Claim Number Column</Label>
              <SearchableSelect
                aria-label="Claim number column"
                value={validation.claimNumberColumn || ''}
                onChange={onClaimNumberChange}
                placeholder="-- Select column --"
                searchPlaceholder="Type a column name…"
                className="h-8 text-xs"
                options={validation.availableColumns.map((col) => ({ value: col, label: col }))}
              />
            </div>

            {/* Validation Result */}
            <div className="flex items-center gap-2">
              {validation.isValid ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  <span className="text-xs text-success font-medium">Ready</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <span className="text-xs text-destructive font-medium">Invalid</span>
                </>
              )}
            </div>

            {/* Missing Columns Warning */}
            {validation.missingColumns.length > 0 && (
              <div className="rounded p-2 text-xs" style={{ backgroundColor: 'color-mix(in srgb, var(--color-destructive) 14%, transparent)', borderColor: 'color-mix(in srgb, var(--color-destructive) 40%, transparent)', border: '1px solid' }}>
                <p className="font-medium text-destructive mb-1">Missing:</p>
                <p className="text-destructive font-mono">{validation.missingColumns.join(', ')}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 4: Actions (Sticky Bottom) */}
      <div className="mt-auto p-4 border-t" style={{ borderTopWidth: '1px', borderColor: 'var(--color-border)' }}>
        <Label className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2 block">
          Step {stepNumber(4)} - Evaluate
        </Label>
        <Button
          onClick={onProcess}
          disabled={!validation?.isValid || isProcessing || (analysisMode === 'rules' && !ruleCount)}
          className="w-full mb-2 h-9"
        >
          {isProcessing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {analysisMode === 'trees' ? 'Evaluating Trees...' : 'Evaluating Rules...'}
            </>
          ) : (
            analysisMode === 'trees' ? 'Evaluate with Trees' : 'Evaluate with Rules'
          )}
        </Button>

        {evaluateBlocker && !isProcessing && (
          <p className="mb-3 text-xs text-muted-foreground" data-testid="evaluate-blocker">
            {evaluateBlocker}
          </p>
        )}

        {/* Find a claim once results are on screen */}
        <div className="mb-3">
          <SearchBar
            value={searchQuery}
            onChange={onSearchChange}
            placeholder="Search by claim number..."
            claimNumberColumn={validation?.claimNumberColumn || null}
            suggestions={claimNumbers}
          />
        </div>

        <Button
          onClick={onExport}
          disabled={!hasResults || isExporting}
          variant="outline"
          className="w-full h-9"
        >
          {isExporting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Exporting...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" />
              Export Results
            </>
          )}
        </Button>
      </div>
    </aside>
  );
}
