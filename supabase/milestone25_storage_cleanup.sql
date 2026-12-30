-- MedTrack Milestone 25: include attachment metadata in transactional account cleanup.
-- Run after Milestone 23 and Milestone 14. Storage object bytes are removed by the
-- delete-account Edge Function before this SQL function is called.

create or replace function public.delete_medtrack_user_data(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if target_user_id is null then
    raise exception 'target_user_id is required';
  end if;

  -- Metadata first; the Storage objects themselves are removed by the Edge Function.
  delete from public.medication_note_attachments where user_id = target_user_id;
  delete from public.medication_logs where user_id = target_user_id;
  delete from public.medication_reminders where user_id = target_user_id;
  delete from public.medications where user_id = target_user_id;
  delete from public.profiles where id = target_user_id;
end;
$$;

revoke all on function public.delete_medtrack_user_data(uuid) from public;
revoke all on function public.delete_medtrack_user_data(uuid) from anon;
revoke all on function public.delete_medtrack_user_data(uuid) from authenticated;
grant execute on function public.delete_medtrack_user_data(uuid) to service_role;
