/** Parts and wires of every sheet, for panels that cover the whole project. */
import { useMemo } from 'react';
import { useEditorStore } from './editorStore';
import { everyComponent, everyWire } from './sheets';

function useSheeted() {
  const components = useEditorStore((s) => s.components);
  const wires = useEditorStore((s) => s.wires);
  const buses = useEditorStore((s) => s.buses);
  const shapes = useEditorStore((s) => s.shapes);
  const sheets = useEditorStore((s) => s.sheets);
  const activeSheet = useEditorStore((s) => s.activeSheet);
  const stash = useEditorStore((s) => s.stash);
  return useMemo(
    () => ({ components, wires, buses, shapes, sheets, activeSheet, stash }),
    [components, wires, buses, shapes, sheets, activeSheet, stash],
  );
}

export function useProjectParts() {
  const sheeted = useSheeted();
  return useMemo(() => everyComponent(sheeted), [sheeted]);
}

export function useProjectWires() {
  const sheeted = useSheeted();
  return useMemo(() => everyWire(sheeted), [sheeted]);
}
