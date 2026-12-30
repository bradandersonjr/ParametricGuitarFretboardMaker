# Palette UI

The React and TypeScript app that runs in the add-in's palette. Vite builds it into `../ui_dist`, which is committed, so the add-in works without a build step.

```bash
npm install
npm run dev      # Development server
npm run build    # Type-check, then build into ../ui_dist
npm run lint
```

- `src/pages` - one file per page of the sidebar
- `src/components` - shared components, with the drawings in `board` and `studio`
- `src/lib` - the fretboard's geometry, the report figures, units, and the messages to and from Python (`fusion-bridge.ts`)

The version shown in the palette comes from `package.json`.
