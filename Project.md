
# PROJECT: Electronics Schematic Editor (MVP)

## 1. What You Have To Build
Build an MVP of an electronics schematic editor web app, similar to EasyEDA.
Users drag electronic components onto a canvas, connect them with wires, and save/export their circuit.

Build ONLY the MVP features listed in Section 4. Do NOT add extra features like PCB design, simulation, payment, or e-commerce in this version.

## 2. Tech Stack (Use Exactly This)
| Layer | Technology |
|---|---|
| Frontend | React + TypeScript |
| UI | Tailwind CSS |
| Canvas | React-Konva |
| Components | KiCad Symbol Library |
| Wiring | Custom Wiring Engine |
| State Management | Zustand |
| Backend | FastAPI |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Hosting | Vercel + Supabase |

## 3. Layout
- Left Panel: Component Library (search + categories, drag from here)
- Center: Canvas (grid background, drop components here, draw wires)
- Top Toolbar: Undo, Redo, Copy, Paste, Delete, Zoom In, Zoom Out, Save, Load, Export PNG, Export SVG
- Right Panel: Selected Component Details (name, value, pin numbers)

## 4. MVP Features Checklist
Complete these one by one. After finishing each feature, mark it as [x] and tell me what you built. Do not move to the next category until the current one works.

### Category 1: Electronic Component Library
- [x] Resistor
- [x] Capacitor
- [x] Inductor
- [x] Diode / LED
- [x] Transistor
- [x] Battery / Voltage Source
- [x] Ground (GND)
- [x] Basic Logic Gates (AND, OR, NOT, NAND, NOR, XOR)
- [x] Common ICs (e.g. 555 Timer, LM358, 7805)

Each component must have: a proper schematic symbol, name, value, and clearly defined pins with pin numbers and pin positions (x, y) for wiring.

### Category 2: Schematic Editor
- [x] Drag & Drop components from library to canvas
- [x] Move components on canvas
- [x] Delete selected component (Delete key + button)
- [x] Zoom In / Zoom Out (mouse wheel + buttons)
- [x] Pan canvas (drag empty area / space + drag)
- [x] Grid & Snap-to-Grid (components snap to grid while moving)

### Category 3: Wiring & Connections
- [x] Connect component pins (click a pin to start wire, click another pin to end)
- [x] Draw wires (orthogonal / 90-degree wires like EasyEDA, not diagonal)
- [x] Move components with connected wires (wires must stay attached and update automatically)
- [x] Delete / Edit wires (select a wire and delete it)

### Category 4: Component Information
- [x] View component details on selection (in right panel)
- [x] View pin numbers on the component symbol

### Category 5: Editing & Project Management
- [x] Undo / Redo
- [x] Copy / Paste component
- [ ] Save / Load circuit (save circuit data as JSON in database, load it back exactly)
- [x] Export circuit as PNG
- [ ] Export circuit as SVG
- [ ] Autosave (auto-save changes every few seconds, show "Saved" status)

Total: 5 Categories | 25 Features

## 5. Data Model (Important)
Store the circuit as JSON like this:
```json
{
  "components": [
    { "id": "comp_1", "type": "resistor", "x": 200, "y": 150, "rotation": 0, "value": "220 ohm" }
  ],
  "wires": [
    { "id": "wire_1", "fromPin": "comp_1.pin2", "toPin": "comp_2.pin1", "points": [200,150,300,150] }
  ]
}
```
Use Zustand store to manage components, wires, selection, zoom, and history (undo/redo).

## 6. Rules For You (Claude)
1. Build step-by-step, category by category, in the order given above.
2. First give me the project folder structure and setup commands.
3. Then start with Category 1 and 2 together (library + drag-drop canvas), because wiring depends on them.
4. Give complete, working code for each file. Do not give half code or placeholders.
5. After each category, update the checklist above with [x] for completed features.
6. If something is unclear, ask me before assuming.
7. Keep the UI clean and professional like EasyEDA.

## 7. Start Now
Start with: Project setup + folder structure + Category 1 (Component Library) + Category 2 (Schematic Editor).
