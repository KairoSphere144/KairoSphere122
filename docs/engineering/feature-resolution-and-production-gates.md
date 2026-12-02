# Feature resolution and production gates

**Status:** Reviewable engineering decision record  
**Baseline:** `main` at commit `6954585970625b68e56d87cf4dce9e38dec419c9`  
**Purpose:** Resolve what feature work is for, what is complete, and what is eligible to become production behavior.

## Product outcome

KairoSphere is an organization-scoped industrial supplier intelligence, sourcing, procurement and warehouse operations system, initially for Suriname. A feature is valuable only when it advances a traceable business workflow, protects data and authority boundaries, or improves reliability of those workflows.

The production baseline is the smallest secure, testable version that can complete its declared operations. A visible route, form, register or database table is not proof that the associated workflow is complete.

## Sources used for this decision

This disposition was cross-checked against the current `main` branch, not inferred from feature names alone:

- `README.md` — declared product scope and explicit implementation boundary.
- `docs/SUPPLIER_TO_PROCUREMENT_WORKFLOW.md` — end-to-end business process and controls.
- `docs/architecture/operating-model.md` — presentation, domain, data and persistence boundaries.
- `docs/architecture/data-contracts.md` — entity relationships and required evidence.
- `docs/architecture/page-route-module-bindings.md` — route-to-module and data bindings.
- `docs/security/owner-admin-client-isolation.md` — proposed access model; its status explicitly says it is not proof of implementation.
- `docs/engineering/retirement-register.md` — legacy opportunity module and data disposition.
- `.github/workflows/ci.yml` and `.github/workflows/static.yml` — test/build and Pages deployment behavior.
- Current `main` application/module files and the GitHub branch/PR comparison available at review time.

These sources have different authority: README/workflow documents state intended product behavior; implementation and tests establish actual behavior; security architecture documents define requirements but do not prove that live policies pass.

## Current feature disposition against `main`

| Feature / area | Intended job | Current documented state | Decision |
|---|---|---|---|
| Auth and organization workspace | Establish authenticated user and tenant context | Application supports authentication and organization creation; live multi-user authorization still requires verification | Keep; verify before client use |
| Supplier register | Record sourcing prospects and qualification evidence | Register/list/create behavior exists; qualification transition is intentionally restricted pending controlled actions | Keep; implement qualification workflow |
| Product catalogue and warehouse register | Maintain product identity, units, supplier links and receiving locations | Register/list/create behavior exists | Keep; add workflow bindings and validation |
| RFQ and quotation registers | Request offers and capture comparable supplier quotes | Headers/registers exist; detailed RFQ lines, invitations, quote comparison/scoring and award are not complete | Revise/complete as next sourcing increment |
| Requisition and approval | Capture need and enforce approval authority | Draft records exist; approval actions are not implemented and direct client approval writes are restricted | Keep; implement controlled approval transitions |
| Purchase orders | Turn approved sourcing into a supplier commitment | PO register exists; conversion from approved requisition/quote and controlled issue are not complete | Keep; implement PO generation and issue |
| Receiving and inventory | Reconcile physical delivery and maintain stock ledger | Registers/ledger model exist; receipt-to-ledger posting is not complete | Prioritize after PO; ledger must remain append-only |
| Invoice control | Match invoice to PO and accepted receipt | Register exists; three-way match and exception resolution are not complete | Defer until receiving is reliable; then implement |
| Supplier performance | Evaluate delivery and quality using evidence | Review/register model exists; derived performance from completed transactions is not complete | Defer until transaction evidence exists |
| Dashboard | Show operational queues and exceptions | Dashboard shell exists; only show metrics backed by real tenant data and defined calculations | Keep; remove/label placeholder metrics |
| Owner/client isolation | Keep platform owner and each client within correct authority | Architecture contract is documented; it explicitly is not proof of live implementation | Critical gate; verify RLS, roles, Storage and negative tests |
| Task-scoped automation | Assist with narrowly approved work | Proposed boundary documented; not an unrestricted production agent capability | Defer until isolation, audit and task permissions are proven |
| Legacy opportunity module | Preserve old opportunity-oriented app behavior | Removed from active runtime; historical migrations retained; no live data migration/deletion reported | Retired from active product; do not restore by default |

## Repository branch disposition

At the initial branch/PR inspection, no open pull requests were returned. Branch search returned `feature/kairosphere-foundation-import` as a non-`main` branch.

Comparison against `main` reports **0 commits ahead and 24 behind**. It contains no unique commits to merge into the current production baseline. Decision: **do not merge**. Treat it as stale/superseded; archive or delete only after the owner confirms no local work or external dependency remains. This record does not delete or modify that branch.

## Production acceptance contract

A feature may be considered production-ready only when all applicable gates pass:

1. **Purpose:** named user, operational problem, and expected result.
2. **Workflow:** real data moves through valid states; no button or screen falsely implies completion.
3. **Data integrity:** constraints and tenant-aware relationships enforce invariants at the database boundary.
4. **Authorization:** role and tenant access are enforced by database/server policies; UI-only checks do not count.
5. **Evidence:** actor, source, status, timestamps and consequential decisions are recorded where required.
6. **Failure behavior:** loading, invalid input, duplicate submission, network failure and partial failure are handled visibly and safely.
7. **Tests:** unit/domain tests plus integration/negative authorization tests for the affected boundary.
8. **Compatibility:** existing main behavior, migration history and deployment base path remain valid.
9. **Build:** locked install, tests and production build pass on the exact reviewed commit.
10. **Operations:** documentation, backup/restore implications, monitoring and rollback/recovery are stated.

## Required first end-to-end vertical slice

Use synthetic data in a non-production Supabase environment:

1. Create an organization and test buyer/warehouse/finance users.
2. Create a supplier prospect; verify it cannot be treated as qualified without the controlled qualification action.
3. Create a product and warehouse.
4. Create an RFQ with line items and invite a supplier.
5. Record a quote and compare price, currency, lead time and validity without mixing currencies.
6. Create a requisition and require an authorized approval decision.
7. Generate a PO only from approved source records.
8. Receive against that PO; record accepted/rejected quantities and inspection evidence.
9. Post accepted quantities to the append-only inventory ledger and verify derived balance.
10. Record an invoice and match supplier, PO, accepted receipt, quantities, prices and currency; create exceptions for discrepancies.
11. Verify audit evidence and supplier performance inputs.

The first vertical slice ends at **verified invoice matching and settlement evidence recording**. KairoSphere does not execute payments.

## Mandatory security test set before real client data

Use two separate test organizations and users:

- Client A cannot read, update, delete, export or download Client B records/files, including guessed UUIDs and object keys.
- Client users cannot self-promote, change tenant assignment, or access platform-internal administration.
- Unauthenticated users cannot access operational records or private files.
- Revoked membership blocks subsequent access.
- Test table access, views, RPC/functions, Storage, exports and background jobs—not only UI routes.
- Verify owner administration through a protected server/data-plane assignment, never a browser-only hidden route.
- Confirm no service-role or secret key is included in browser assets or public repository content.

## Branch review rule

For every feature branch or PR, record: purpose; current `main` behavior; changed files/data; workflow state added; security/tenant impact; tests and exact results; decision (**keep, revise, defer, retire**); remaining work.

Do not merge a branch merely because its name sounds relevant or it adds a screen. Merge only the reviewed delta that passes the acceptance contract. Production deployment and live migrations remain separate approval gates.

## Validation evidence for this PR

- Changed scope: one engineering decision document; no app code, schema, migration, secrets, live data or production configuration changed.
- GitHub Actions **KairoSphere CI** on commit `0e738dfbb00b2cbad78e9af0146352dc7e03bde5`: completed successfully (unit tests and production build job).
- Codex PR review was still running at the last observed PR snapshot; treat it as pending until its final result is posted.
- PR #12 was reported mergeable by GitHub at the last metadata check. Recheck the latest head/status checks before merging.

## Immediate sequence

1. Confirm clean `main` install, tests and build.
2. Verify Auth and organization membership with two synthetic tenants.
3. Verify RLS and private Storage negative tests.
4. Complete supplier → RFQ → quote → approval → PO → receiving → inventory.
5. Add invoice three-way matching.
6. Derive performance and dashboard metrics from validated records.
7. Add task-scoped automation only after authorization, audit and recovery tests pass.
