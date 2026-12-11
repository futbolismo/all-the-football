# all-the-football — Agent Guide

## Repository State

**Empty repository** — no code, config, or documentation exists yet. This file will need to be updated once the project is initialized.

## Initial Setup (when project is created)

When the project is scaffolded, document here:

- **Package manager & commands** — e.g., `pnpm install`, `pnpm dev`, `pnpm test`
- **Build/typecheck/lint/test commands** — exact commands and required order
- **Monorepo structure** — package boundaries, workspace config
- **Framework quirks** — generated code locations, env loading, dev servers
- **Testing conventions** — fixtures, integration test setup, snapshot workflow
- **CI/pre-commit** — any hooks or required checks before push

## Notes for Future Agents

- Verify all commands against `package.json` / config files, not this document
- Update this file when project structure solidifies
- Keep entries minimal: only what an agent would likely miss without help