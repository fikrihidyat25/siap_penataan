# WORKFLOW — Business rules draft

## Packages
Perencanaan -> Pelaksanaan (APBD or APBD-P) -> Pencairan is the stage organization in the brief. It does not establish an automatic linear transition rule; confirm whether a package can appear in multiple stages. Standard folders and correspondence remain linked to their package. Create folder records consistently with package creation.

## Correspondence
Client sequence: Admin/Petugas drafts and attaches documents -> Kasi examines and gives notes -> Kabid examines/approves -> authorized official signs -> final archive. Kasi or Kabid may return for revision with notes. Proposed states: draft, pending_kasi, pending_kabid, pending_signature, revision_required, signed, archived. These are internal draft names, not confirmed SOP. Do not implement official transitions/numbering/signing until approved. Define resubmission rules, version snapshots and delegation before release.

Validate every transition against role, current state and record access on server. Use transactions/concurrency checks so duplicate clicks or concurrent approvals cannot bypass a stage. Preserve review/revision history. Final records are immutable under normal edit operations; corrections follow approved SOP. Display actor, date, state and relevant notes to authorized roles.

## QR and storage
QR can link to a scoped verification record after finalization. Never represent QR alone as certified TTE. Do not expose original sensitive documents from public verification. Keep Drive integration read-only or otherwise limited until approved; no migration/deletion of existing files. Actual verification fields, certified TTE provider, and production permissions are unresolved.
