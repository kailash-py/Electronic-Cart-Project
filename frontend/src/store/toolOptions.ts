/** Choices that belong to the active tool, not to the drawing. */
import { create } from 'zustand';
import { DEFAULT_STYLE, type ShapeKind, type ShapeStyle } from '../drawing';

export type WireMode = 'orthogonal' | '45' | 'free';

interface ToolOptions {
  wireMode: WireMode;
  /** Name given to the next supply flag. */
  flagName: string;
  style: ShapeStyle;
  /** Pin whose whole net is highlighted. */
  netRef: string | null;
  /** Shape being drawn. */
  shapeDraft: { kind: ShapeKind; points: number[] } | null;
}

export const useToolOptions = create<ToolOptions>()(() => ({
  wireMode: 'orthogonal',
  flagName: 'VCC',
  style: DEFAULT_STYLE,
  netRef: null,
  shapeDraft: null,
}));
