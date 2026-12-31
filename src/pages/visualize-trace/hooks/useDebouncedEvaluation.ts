import { useState, useEffect, useRef } from 'react';
import { evaluateClaim } from '@/lib/scoring/engine';
import type { ClaimData } from '@/lib/types/claim';
import type { TreeNode } from '@/lib/types/tree';
import type { TraceResult } from '@/lib/types/trace';

/** Name used on the result when the person leaves the claim number empty */
export const DEFAULT_CLAIM_LABEL = 'Test claim';

export function useDebouncedEvaluation(
  claim: ClaimData,
  trees: { title: string; root: TreeNode }[] | undefined,
  debounceMs: number = 300
) {
  const [result, setResult] = useState<TraceResult | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Clear any pending timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Don't evaluate if no trees. The claim number is only a label, so it is not required.
    if (!trees || trees.length === 0) {
      setResult(null);
      setError(null);
      setIsEvaluating(false);
      return;
    }

    setIsEvaluating(true);
    setError(null);

    // Debounced evaluation
    timeoutRef.current = setTimeout(() => {
      try {
        const traceResult = evaluateClaim(
          { ...claim, 'Claim number': claim['Claim number'] || DEFAULT_CLAIM_LABEL },
          trees
        );
        setResult(traceResult);
        setError(null);
      } catch (err) {
        console.error('Evaluation error:', err);
        setError(err instanceof Error ? err.message : 'Failed to evaluate claim');
        setResult(null);
      } finally {
        setIsEvaluating(false);
      }
    }, debounceMs);

    // Cleanup on unmount or dependency change
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [claim, trees, debounceMs]);

  return { result, isEvaluating, error };
}
