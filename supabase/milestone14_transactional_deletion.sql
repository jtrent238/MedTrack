-- Review table names, key columns, and any additional user-owned tables before applying.
-- Called only by the server-side Edge Function using the service-role key.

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

  -- A SQL error rolls back the entire function call.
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
