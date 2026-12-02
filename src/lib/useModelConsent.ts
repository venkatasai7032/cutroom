"use client";

import { useCallback, useRef, useState } from "react";
import {
  AI_MODELS,
  isModelReady,
  markModelReady,
  type ModelId,
  type ModelInfo,
} from "./modelConsent";

/**
 * Gates a one-off on-device AI model download behind a user confirm dialog.
 * Consent is remembered per model in localStorage (wrapped in try/catch).
 * Returns `dialogOpen` plus `request()` which resolves to `true` when the model
 * is ready to use (already cached or user just consented) and `false` when the
 * user cancelled — callers must abort cleanly on `false`.
 */
export function useModelConsent(modelId: ModelId) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const resolveRef = useRef<((v: boolean) => void) | null>(null);
  const model: ModelInfo = AI_MODELS[modelId];
  const ready = isModelReady(modelId);

  const request = useCallback((): Promise<boolean> => {
    if (isModelReady(modelId)) return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
      setDialogOpen(true);
    });
  }, [modelId]);

  const onConfirm = useCallback(() => {
    markModelReady(modelId);
    setDialogOpen(false);
    resolveRef.current?.(true);
    resolveRef.current = null;
  }, [modelId]);

  const onCancel = useCallback(() => {
    setDialogOpen(false);
    resolveRef.current?.(false);
    resolveRef.current = null;
  }, []);

  return { model, ready, dialogOpen, request, onConfirm, onCancel };
}
