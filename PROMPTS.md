# Codex prompts

## 1. First session: read-only audit
Read root AGENTS.md and all linked docs. Inspect the current repository without modifying files. Report the applicable rules, expected technology stack, three primary menus and submenus, document folders, workflow, design constraints, current state, conflicts, missing information, and the phase plan from TASKS.md. Identify which choices are proposals rather than approved client requirements. Do not install dependencies, write code, migrate data, or edit any file. Stop for approval.

## 2. Implement one approved task
Implement only [TASK ID] in docs/TASKS.md. I approve its scope and the previously agreed design/architecture, not unrelated changes. Read AGENTS.md and relevant docs. Use existing components and real data paths where available; isolate fixtures if required for development. Preserve current working features and all approval boundaries. Run applicable checks in docs/TESTING.md, review the rendered UI where possible, and report changes, evidence, failures and remaining risks. Do not start the next task, change rules, push, or deploy. Stop for review.

## 3. Independent review (new session)
Read AGENTS.md, relevant docs and the current Git diff. Review only; do not modify files. Find requirement drift, UI anti-slop violations, security/authorization defects, fake functions, regressions, missing tests, and unsupported assumptions. Report severity, file/line evidence and suggested fixes. Do not mark unverified claims as passed.
