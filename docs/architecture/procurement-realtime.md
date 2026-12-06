# Procurement Realtime — implementation and review

**Status:** Code and SQL proposal prepared on `feature/procurement-realtime-broadcast`. The SQL below is a proposal, not an applied migration. Production remains unchanged.

## Scope

- Purchase-order creation/status changes.
- Approval decision creation/changes.
- Private Broadcast topic per organization: `org:<organization-uuid>:procurement`.
- Authenticated organization membership is checked by RLS on `realtime.messages`.
- No client Broadcast write policy is added.
- Payloads exclude supplier details, amounts, approval comments, and full database rows.

## Runtime behavior

The browser client subscribes to two events for the active organization. On either event, it confirms the current session and organization still match before refreshing the visible module. Subscription state is surfaced in the workspace header. The channel is removed when the user signs out or a new session initializes.

This is a notification path only. PostgreSQL remains authoritative; clients should re-fetch the records under existing table RLS rather than treating event payloads as canonical records.

## Database proposal

The SQL in [procurement-realtime-broadcast.sql](../supabase/proposals/procurement-realtime-broadcast.sql) adds:
1. A SELECT-only Broadcast authorization policy for members of the topic's organization.
2. A narrowly scoped SECURITY DEFINER trigger function in the existing private schema.
3. Triggers on purchase-order status and approval decision changes.

The trigger function uses an empty search path, fully qualifies database objects, emits a minimal payload, and has direct EXECUTE revoked from public client roles. It is invoked only by the table triggers. No changes are made to the protected `realtime` schema itself.

## Required setup and verification

1. Review the SQL proposal and verify the current project's Realtime setting for private-channel enforcement.
2. On a local development checkout, create the migration with `supabase migration new procurement_realtime_broadcast`; paste the reviewed proposal into that generated file.
3. Apply to a disposable development database first. The available Supabase development-branch operation currently quotes **US$0.01344 per hour**; no paid branch was created for this change.
4. Verify migration status, trigger definitions, RLS policy, and Supabase security/performance issues.
5. Test with two authenticated users in the same organization and a third user outside it. Only organization members should join/receive that organization's events. Also test sign-out/account switch while a subscription is active.
6. After review and explicit approval, apply the migration to the production project and run the same verification there.

## Current verification limits

- Exact-head GitHub Actions run **47700364305** completed successfully for commit `11b3baf00403a9f39e410df46c09faae04d9f772`; locked dependency install, `npm test`, and `npm run build` all passed.
- The SQL proposal has not been executed.
- No Supabase development branch was created because it incurs hourly cost.
- No production schema, Realtime setting, data, or permissions were changed.
- End-to-end WebSocket delivery and cross-organization denial remain unverified pending disposable-database testing.
