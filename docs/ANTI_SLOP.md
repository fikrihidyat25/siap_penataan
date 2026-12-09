# ANTI_SLOP — UI and implementation quality

- No marketing hero, generic purple gradients, random glass effects, glowing cards, needless pill labels, all-card layouts, oversized whitespace or decorative charts in the administrative dashboard.
- Use restrained enterprise hierarchy: meaningful headings, coherent alignment, consistent spacing, compact readable tables, clear actions and visible states. Use the component library as primitives, not a finished visual identity. Avoid icons without meaning and arbitrary animation.
- No invented user names, package counts, statistics, AI recommendations, fake notifications or fake signature status in production. Synthetic fixtures must be marked and isolated.
- No dead buttons, empty links, pretend save/download, client-only authorization, duplicate sources of truth or hiding backend errors. Real loading/error behavior is required. Incomplete functionality should be absent or explicitly unavailable.
- Avoid giant multi-purpose components, copy-paste implementations, unnecessary libraries, unjustified `any`, magic numbers, overly clever abstraction and suppressing lint/test failures. Preserve existing conventions; extract only meaningful reuse.
- Every change must be judged against actual screenshots/interaction where applicable, not only a compile or attractive static mockup. Compare visual result with DESIGN.md. Report concrete gaps rather than declaring perfection.
