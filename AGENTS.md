# AGENTS.md — Engineering and Anti-AI-Slop Rules

## Project identity

Build an internal government web application for document management, work package administration, correspondence, approval workflows, and digital archiving. Prioritize usability, reliability, security, accessibility, and maintainability. The first release is a focused MVP; implement only the agreed workflows.

## Approved stack

- Frontend and application framework: Next.js App Router, React, TypeScript.
- Styling: Tailwind CSS. Use shadcn/ui primitives and Lucide icons when they genuinely help a user task.
- Backend for the MVP: Supabase (Postgres, Auth, and Storage as needed by the agreed workflows).
- Do not introduce Laravel, Inertia, or Vite into this project.
- Google Drive integration requires explicit approval.

## Before implementation

- Inspect the current code and dependencies.
- Read any relevant documentation in `docs/` when present. If documentation conflicts with the implementation, report the conflict before architectural changes.
- Agree on the smallest complete workflow, including its data, permissions, and success criteria. Do not invent business requirements.
- Keep secrets in local environment variables. Never commit credentials or service role keys.

## Product and UI

- Use clear Indonesian throughout the interface.
- Design for desktop use, with usable tablet and mobile layouts.
- Use consistent navigation, page headings, breadcrumbs, and actions.
- Provide real loading, empty, error, success, and disabled states.
- Make data tables searchable, filterable, and paginated when appropriate.
- Keep keyboard navigation and visible focus indicators. Target WCAG 2.2 AA.
- Review rendered pages at representative desktop and mobile sizes.

## Anti-AI-slop design

- Follow the screen patterns, Indonesian copy examples, and UI review criteria in [docs/DESIGN.md](docs/DESIGN.md).
- Avoid generic AI dashboard styling, decorative gradients, glow, glass effects, excessive shadows, oversized rounding, and meaningless statistics.
- Do not use emojis as interface icons or ship unmodified component templates.
- Every element must serve a user task. Prioritize typography, alignment, spacing, hierarchy, and useful information density.
- Use consistent design tokens for color, type, spacing, and radius.
- Use animation only when it explains state or improves interaction.

## Copywriting

- Write concise, specific Indonesian labels and instructions that match the user's actual work.
- Name actions by their result. Explain validation failures and recovery steps plainly.
- Do not invent policy claims, legal status, processing times, or successful outcomes.

## Code quality

- Keep TypeScript strict. Avoid `any` unless the reason is documented.
- Separate business and data access logic from presentation components.
- Reuse components where duplication is real; avoid premature abstraction and unnecessary dependencies.
- Use meaningful names. Remove dead code, unused imports, debug statements, and error suppression.
- Follow existing project conventions and change only relevant files.

## Data integrity and security

- Do not create fake functional buttons or simulate successful backend operations.
- Do not hardcode users, permissions, document records, or dashboard statistics in production paths.
- Implement real validation, persistence, and error handling for completed workflows.
- Enforce authorization in Supabase policies or trusted server code, not only in the UI.
- Validate input and uploads. Restrict document access and use least privilege.
- Record critical changes and approval actions in audit logs when those workflows are implemented.
- Never expose credentials, service role keys, or private document URLs.
- Never delete or migrate production documents without explicit approval.
- Do not treat a QR code alone as a legally valid digital signature.

## Performance and verification

- Paginate large datasets on the server. Avoid unnecessary requests and queries; add indexes for actual query patterns.
- Optimize assets and avoid unnecessary client components or React re-renders.
- After changes, run relevant lint, type checks, tests, and build commands. Verify actual behavior, not compilation alone.
- For UI changes, inspect responsive layouts. Report changed files, checks run, assumptions, and open issues accurately.

## Definition of done

A feature is done when its agreed user flow works with real data, handles errors, respects permissions, and is usable, responsive, accessible, and maintainable. Do not describe unfinished features as complete.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
