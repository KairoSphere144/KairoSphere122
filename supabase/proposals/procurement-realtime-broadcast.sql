-- REVIEW PROPOSAL ONLY.
-- Do not execute against production until this SQL has been reviewed and
-- promoted into a timestamped migration generated with:
--   supabase migration new procurement_realtime_broadcast
--
-- Private channel topic: org:<organization-uuid>:procurement
-- Event payloads intentionally contain identifiers and status/decision only.
-- Do not include supplier details, amounts, approval comments, or full rows.

create policy "organization members can receive procurement broadcasts"
on realtime.messages
for select
to authenticated
using (
  extension = 'broadcast'
  and realtime.topic() ~ '^org:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}:procurement$'
  and exists (
    select 1
    from public.organization_members as member
    where member.organization_id::text = split_part(realtime.topic(), ':', 2)
      and member.user_id = (select auth.uid())
  )
);

create or replace function private.broadcast_procurement_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  event_name text;
  event_payload jsonb;
  organization_id uuid;
begin
  organization_id := new.organization_id;

  if tg_table_name = 'purchase_orders' then
    if tg_op = 'UPDATE' and old.status is not distinct from new.status then
      return new;
    end if;

    event_name := 'purchase_order.status_changed';
    event_payload := jsonb_build_object(
      'organization_id', new.organization_id,
      'record_id', new.id,
      'status', new.status,
      'occurred_at', transaction_timestamp()
    );
  elsif tg_table_name = 'approvals' then
    if tg_op = 'UPDATE' and old.decision is not distinct from new.decision then
      return new;
    end if;

    event_name := 'approval.recorded';
    event_payload := jsonb_build_object(
      'organization_id', new.organization_id,
      'record_id', new.id,
      'record_type', new.record_type,
      'decision', new.decision,
      'occurred_at', transaction_timestamp()
    );
  else
    raise exception 'Unsupported procurement broadcast source: %', tg_table_name;
  end if;

  perform realtime.send(
    event_payload,
    event_name,
    'org:' || organization_id::text || ':procurement',
    true
  );

  return new;
end;
$$;

revoke all on function private.broadcast_procurement_event() from public;
revoke all on function private.broadcast_procurement_event() from anon;
revoke all on function private.broadcast_procurement_event() from authenticated;

create trigger broadcast_purchase_order_status
after insert or update of status on public.purchase_orders
for each row
execute function private.broadcast_procurement_event();

create trigger broadcast_approval_decision
after insert or update of decision on public.approvals
for each row
execute function private.broadcast_procurement_event();
