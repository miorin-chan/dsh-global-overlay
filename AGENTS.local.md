# AGENTS.local

Project rules for `@miorin/dsh-global-overlay`.
This file supplements [AGENTS.md](AGENTS.md); read that file first.
Where the two conflict, this file wins.

## Scope

- This package is a build-time client library for coordinating mutually exclusive DSH overlays, not a DSH plugin.
  Keep it within the scope and invariants recorded in [DESIGN.md](DESIGN.md).
- Keep DSH-specific shortcut scope naming and `shell.overlay` integration in consumer plugins.
  This package owns only shared overlay state, provider outlets, focus handoff, and the shared modal scope constant.

## Project documentation

- `README.md` is for consumers and prefers English; `README.zh.md` is its Chinese version.
- [DESIGN.md](DESIGN.md) is the product design entry point in Chinese.
- `CHANGELOG.md` records changes for each release.

## Implementation

- Use TypeScript and keep `react` external (`peerDependencies`); never bundle `react` or depend on `@deepseek-ai/*`.
- Published type declarations must not leak `@deepseek-ai/*` or Node ambient declarations to consumers.
- All bundled plugin copies must resolve the same manager through the namespaced `globalThis` symbol.
  Changing the key or manager contract requires a new versioned key.

## Markdown

- From the workspace root, run `python3 -B tools/reflow/src md <path>` to format edited Markdown.
- Keep the generated `AGENTS.md` byte-for-byte identical to the shared template.
