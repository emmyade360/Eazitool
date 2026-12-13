'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { isAcceptedParam } from './presets';

const PresetContext = createContext<{ toolId: string; preset: Readonly<Record<string, string>> } | null>(null);

/** Gives a tool its task page's starting settings. */
export function ToolPresetProvider({
  toolId,
  preset,
  children,
}: {
  toolId: string;
  preset: Readonly<Record<string, string>>;
  children: ReactNode;
}) {
  return <PresetContext.Provider value={{ toolId, preset }}>{children}</PresetContext.Provider>;
}

/**
 * The task page's preset for `key`, if it is one the tool accepts. Reads no
 * URL, so it is safe in components that render the page heading (no
 * client-only bailout).
 */
export function usePresetParam(toolId: string, key: string): string | null {
  const context = useContext(PresetContext);
  if (!context || context.toolId !== toolId) return null;
  const value = context.preset[key];
  return isAcceptedParam(toolId, key, value) ? value : null;
}

/**
 * A starting setting from the URL (`?mode=compress`, which old links use) or
 * else from the task page. Invalid values are ignored. Uses
 * `useSearchParams`, so the caller must sit inside a Suspense boundary.
 */
export function useToolParam(toolId: string, key: string): string | null {
  const fromPreset = usePresetParam(toolId, key);
  const fromUrl = useSearchParams().get(key);
  return isAcceptedParam(toolId, key, fromUrl) ? fromUrl : fromPreset;
}
