# Electronic Cart — Schematic Editor (MVP)

Build spec: [Project.md](Project.md). Product vision (cart and assembly service, later phase): [Projectinfo.txt](Projectinfo.txt).

## Setup

Needs Node.js 18 or newer.

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # type-check + production build
npm run symbols  # regenerate symbols from the KiCad libraries (needs internet)
```

## Folder structure

```
frontend/
  scripts/build-symbols.mjs   KiCad .kicad_sym -> JSON converter
  src/
    kicad/                    symbol types and generated symbol data
    library/catalog.ts        the parts shown in the library
    store/editorStore.ts      Zustand store
    geometry.ts               grid, rotation and zoom maths
    canvasSettings.ts         themes, colours, grid, units and sheet sizes
    circuit.ts                design check, netlist and bill of materials
    project.ts                save/open project files, browser autosave
    exportImage.ts            PNG export
    shortcuts.ts              keyboard shortcuts
    store/history.ts          undo and redo
    wiring/engine.ts          90-degree wire routing
    cart/cart.ts              sample prices and cart totals
    components/
      LibraryPanel.tsx        search, categories, drag source
      CartPanel.tsx           cart, bill and assembly service (right side)
      AssemblyDialog.tsx      assembly request and circuit photo upload
      PropertiesCard.tsx      selected part: value and pins
      Header.tsx, ToolRail.tsx  top bar and wiring tools
      SymbolThumbnail.tsx
      canvas/                 React-Konva stage, grid, component drawing
backend/                      (added with Category 5) FastAPI + PostgreSQL + Supabase Auth
```

## Credits

Schematic symbols come from the [KiCad symbol libraries](https://gitlab.com/kicad/libraries/kicad-symbols)
(tag 8.0.0), licensed CC-BY-SA 4.0 with the KiCad library exception. `symbols.generated.json` is a converted
copy and stays under that licence.
