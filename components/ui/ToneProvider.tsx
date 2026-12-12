'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { TONES, type Tone } from './tones';

const ToneContext = createContext<Tone>('blue');

/** Set once by ToolPage from the tool's section; every control below picks it up. */
export function ToneProvider({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <ToneContext.Provider value={tone}>{children}</ToneContext.Provider>;
}

export function useTone(override?: Tone) {
  const tone = useContext(ToneContext);
  return TONES[override ?? tone];
}
