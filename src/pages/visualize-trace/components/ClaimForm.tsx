import type { ClaimData } from '@/lib/types/claim';
import type { FeatureInfo } from '../utils/extractFeatures';
import type { FeatureRangesState } from '../hooks/useFeatureRanges';
import { describeRange, formatRangeNumber } from '../utils/columnRanges';

interface ClaimFormProps {
  claim: ClaimData;
  onChange: (claim: ClaimData) => void;
  features: Map<string, FeatureInfo>;
  /** Typical values from the tree's linked dataset; hints only */
  rangeInfo?: FeatureRangesState;
}

export function ClaimForm({ claim, onChange, features, rangeInfo }: ClaimFormProps) {
  const updateField = (field: keyof ClaimData, value: string | number | boolean) => {
    onChange({ ...claim, [field]: value });
  };

  const handleNumberChange = (field: keyof ClaimData, value: string) => {
    const num = value === '' ? 0 : parseFloat(value);
    updateField(field, num);
  };

  const handleYesNo = (field: keyof ClaimData, yes: boolean) => {
    updateField(field, yes ? 1 : 0);
  };

  // Convert feature name to readable label
  const toLabel = (name: string): string => {
    return name
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  // Sort and group features by type
  const sortedFeatures = Array.from(features.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const booleanFeatures = sortedFeatures.filter((f) => f.type === 'boolean');
  const numericFeatures = sortedFeatures.filter((f) => f.type === 'number');

  return (
    <div className="p-4 space-y-6">
      {/* Claim label: a name for the result only, never used by the tree */}
      <section className="space-y-2">
        <h3
          className="text-[10px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--color-text-muted)' }}
        >
          Claim Label (optional)
        </h3>
        <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
          Only a name for this test claim. It does not change the score.
        </p>
        <input
          type="text"
          className="w-full h-8 px-3 rounded text-sm font-mono focus:outline-none focus:ring-1 focus:ring-input"
          style={{
            backgroundColor: 'var(--color-card)',
            border: '1px solid var(--color-input)',
            color: 'var(--color-foreground)',
          }}
          placeholder="Test claim"
          value={claim['Claim number'] || ''}
          onChange={(e) => updateField('Claim number', e.target.value)}
        />
      </section>

      {/* Yes / No features: facts about the claim the tree asks about */}
      {booleanFeatures.length > 0 && (
        <section className="space-y-3">
          <div className="space-y-1">
            <h3
              className="text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--color-text-muted)' }}
            >
              Yes / No Features ({booleanFeatures.length})
            </h3>
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              Choose Yes if the statement is true for this claim. Everything starts at No.
            </p>
          </div>
          <div className="space-y-1">
            {booleanFeatures.map((feature) => {
              const isYes = Number(claim[feature.name]) > 0.5;
              return (
                <div
                  key={feature.name}
                  className="flex items-center justify-between gap-3 rounded px-2 py-1.5 hover:bg-muted/50"
                >
                  <span className="min-w-0 truncate text-sm" style={{ color: 'var(--color-muted-foreground)' }} title={toLabel(feature.name)}>
                    {toLabel(feature.name)}
                  </span>
                  <div role="group" aria-label={toLabel(feature.name)} className="flex flex-shrink-0 overflow-hidden rounded-md border border-input text-xs">
                    <button
                      type="button"
                      aria-pressed={!isYes}
                      onClick={() => handleYesNo(feature.name, false)}
                      className={`px-3 py-1 transition-colors ${!isYes ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted/50'}`}
                    >
                      No
                    </button>
                    <button
                      type="button"
                      aria-pressed={isYes}
                      onClick={() => handleYesNo(feature.name, true)}
                      className={`px-3 py-1 transition-colors ${isYes ? 'bg-primary font-semibold text-primary-foreground' : 'text-muted-foreground hover:bg-muted/50'}`}
                    >
                      Yes
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Numeric Features - 2-column grid */}
      {numericFeatures.length > 0 && (
        <section className="space-y-3">
          <h3
            className="text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--color-text-muted)' }}
          >
            Number Features ({numericFeatures.length})
          </h3>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            {rangeInfo?.status === 'loading' && 'Looking up typical values...'}
            {rangeInfo?.status === 'ready' && `Typical = the middle 90% of values in ${rangeInfo.source}. Any number can be entered.`}
            {(rangeInfo?.status === 'none' || rangeInfo?.status === 'error') &&
              'No linked dataset to suggest typical values from. Any number can be entered.'}
          </p>
          <div className="grid grid-cols-2 gap-3">
            {numericFeatures.map((feature) => {
              const range = rangeInfo?.ranges[feature.name];
              return (
              <div key={feature.name} className="space-y-1">
                <label
                  className="text-xs truncate block"
                  style={{ color: 'var(--color-text-muted)' }}
                  htmlFor={`field-${feature.name}`}
                  title={toLabel(feature.name)}
                >
                  {toLabel(feature.name)}
                </label>
                <input
                  id={`field-${feature.name}`}
                  type="number"
                  step="0.01"
                  className="w-full h-8 px-3 rounded text-sm font-mono focus:outline-none focus:ring-1 focus:ring-input"
                  style={{
                    backgroundColor: 'var(--color-card)',
                    border: '1px solid var(--color-input)',
                    color: 'var(--color-foreground)',
                  }}
                  value={claim[feature.name] !== undefined ? String(claim[feature.name]) : ''}
                  onChange={(e) => handleNumberChange(feature.name, e.target.value)}
                  placeholder={range ? `e.g. ${formatRangeNumber(range.median)}` : '0'}
                />
                {range && (
                  <p
                    className="text-[11px] leading-tight"
                    style={{ color: 'var(--color-text-muted)' }}
                    title={`Lowest ${formatRangeNumber(range.min)}, highest ${formatRangeNumber(range.max)}, median ${formatRangeNumber(range.median)}`}
                  >
                    Typical: {describeRange(range)}
                  </p>
                )}
              </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Empty state */}
      {sortedFeatures.length === 0 && (
        <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          Select a tree to see available features.
        </p>
      )}
    </div>
  );
}
