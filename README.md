# Molecule Builder

A public, responsive atomic playground for children. Drag elements into a real-time Three.js scene, inspect nuclei and electron shells, edit particles, and explore electrostatic attraction and repulsion.

## Run

Requires Node.js 22 or newer.

```sh
npm ci
npm run dev
npm test
npm run build
```

Vercel: Vite preset, build `npm run build`, output `dist`. Every build runs the scientific model tests before bundling. Production branch: `main`.

## Scope and scientific conventions

- First 20 elements, up to 24 atoms per workspace. Protons determine element, neutrons determine isotope, protons minus electrons determines charge.
- Nucleons are large shaded 3D spheres; electrons are smaller spheres on schematic shell rings. Positions, speeds, sizes, forces and distances are educational illustrations, not physical scale.
- Shells use 2, 8, 8, 2 for the first 20 electrons (ground-state introductory model); no orbitals or electron clouds.
- `A` is mass number, not measured isotope mass. `wt` is the element's standard atomic weight, not the selected isotope's exact mass. Atomic weights are rounded educational values.
- Opposite ions attract; equal-sign ions repel; short-range repulsion prevents collapse. Neutral atoms do not bond automatically. This MVP does not simulate covalent bonding, valence, molecular geometries, nuclear stability/decay, or an ionic crystal lattice. The salt experiment is an isolated ion pair.
- Particle edits allow hypothetical/unstable configurations. Electron and proton counts are capped at 20, neutrons at 30.

## Guided electron-transfer and covalent-sharing labs

Four ionic guided presets (NaCl, LiF, MgO, CaO) start with neutral atoms. Drag the atoms close together to trigger a visible 1- or 2-electron transfer, followed by the existing charge-attraction simulation. The original pre-ionized Na⁺/Cl⁻ and like-ion repulsion buttons, manual electron editing, and existing physics are unchanged. Guided transfer only activates for the selected neutral preset and never changes manually configured ions.

Four covalent presets (H₂, H₂O, CH₄, CO₂) show animated shared electron pairs while their neutral atoms are close enough. These are **schematic Lewis-style illustrations**, not literal electron orbits or quantum-mechanical simulations. No covalent forces or 3D bond-angle solver are added. Moving atoms apart hides the shared-pair overlay; editing particles exits the guided mode. The guided overlay is temporary and does not change the existing per-browser saved workspace format.

The first-20 shell model (2, 8, 8, 2) remains intentionally introductory. Do not interpret moving dots as measured electron paths. The ionic presets illustrate isolated ion pairs, not extended salt crystals. The baseline before these additions is commit `b880bc0c942bfa9569fec64b9638200a790c7708`.

## Controls

Drag or tap an element to add it. Drag atoms to move them. Select an atom and choose Zoom into atom. Drag a particle from the inspector into the scene to add it; drag a visible particle to the removal tray to subtract it. Plus/minus buttons provide keyboard/tap alternatives. Use zoom controls or mouse wheel. Clear is reversible using Undo. Presets replace the current scene and can be undone.

## Persistence and privacy

Molecule Builder uses a dedicated Turso database behind the same-origin `/api/workspace` Vercel function. The browser retains its original random 256-bit capability in localStorage. The server validates the capability and derives its SHA-256 hash; only that hash is stored. The database credential stays server-side. The API never accepts a caller-selected workspace hash, does not expose a list operation, and disables response caching. No names, emails or profiles are collected. Clearing browser storage loses access; no cross-device login is included.

Cloud saves use parameterized SQL, validate the existing 24-atom model, enforce a 24KB request limit, and refuse older writes. Local saving stays available if cloud saving fails. Anonymous workspace creation remains open: monitor free-tier and function usage and add bounded rate limiting before broad promotion.

### CC-01B staging and cutover

- Supabase baseline: `f2c84dd3291b978886b81946f2a2c30fed4aa310` / `dpl_EeKuuM5MYfnqqk4C8dWPue4h7Nre`. Reversible Git branch `baseline/cc-01b-20261217`.
- Configure `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` as server-only variables for the isolated Preview branch. Never use a VITE_ prefix. Do not connect this preview to production data before explicit cutover approval.
- The private export and backup are kept outside the repository. Import into an empty preview database using `node scripts/import-workspaces.mjs /private/live-db.json file:/tmp/molecule.db` for local rehearsal. Remote import requires a dedicated preview target, `TURSO_PREVIEW_DATABASE_URL`, `TURSO_PREVIEW_AUTH_TOKEN` and `--confirm-preview` as documented in the script. It refuses nonempty targets and checks every imported row. Use synthetic data for public previews; private live snapshots stay private.
- Validate API GET/POST isolation and cloud restore on a preview, with synthetic sessions. Browser localStorage is origin-specific: the preview cannot test production's existing browser capability directly.
- Before a separately approved production cutover, provision a separate empty production DB, capture a fresh backup and reconcile writes. Coordinate a brief write freeze on the old service, final data verification, deploy and test using the unchanged production hostname. Existing old tabs must reload; local saves remain available. Retain the old project and deployment for rollback. If new production writes occur, reconcile them before rollback. Never delete Supabase until Dion accepts the release and separately approves retirement.
- Measure usage and errors before and after. The production security and database change is not complete until the target deployment is verified.

## Architecture

- `src/chemistry.js`: pure atomic model, validation, force integration.
- `src/scene.js`: Three.js scene, lighting, picking, labels and camera.
- `src/canvas-scene.js`: projected software rendering fallback when WebGL is unavailable.
- `src/main.js`: pointer interactions, application state and inspector.
- `src/storage.js`: local fallback and private cloud workspace persistence.
- `src/style.css`: responsive dark interface.
- `database/schema.sql`: exact original Supabase schema and RLS policies; `database/turso-schema.sql` defines the new store.
- `tests/chemistry.test.js`: model invariants and force behavior.

## Changes and rollback

Make focused commits; run `npm test` and `npm run build`. Verify mouse/touch interactions, cloud isolation and responsive layouts after relevant changes. For a bad UI release, promote the last healthy deployment in Vercel and revert its Git commit. Avoid destructive schema changes; use additive migrations. Do not delete the Supabase project or workspace table to roll back frontend code.

## Initial verification

Seven model tests and production build passed. Browser checks confirmed proton transmutation, drag-to-remove particles, electron edits, preset loading, and restoration after reload. Live cloud save was observed and the database RLS owner/cross-session isolation checks passed. The test browser disables WebGL, so visual checks exercised the software fallback; physical iPad/touch and GPU rendering still merit device testing.
