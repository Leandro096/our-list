-- Allow deleting users that are referenced as author / scanner / assigner.
-- Without ON DELETE rules these FKs are NO ACTION, so Postgres rejects the
-- delete as soon as the user has created a guest, a table, scanned a ticket
-- or assigned a role to someone else.

ALTER TABLE public.scan_logs ALTER COLUMN scanned_by DROP NOT NULL;

ALTER TABLE public.guests         DROP CONSTRAINT IF EXISTS guests_created_by_fkey;
ALTER TABLE public.tables         DROP CONSTRAINT IF EXISTS tables_created_by_fkey;
ALTER TABLE public.scan_logs      DROP CONSTRAINT IF EXISTS scan_logs_scanned_by_fkey;
ALTER TABLE public.user_roles     DROP CONSTRAINT IF EXISTS user_roles_assigned_by_fkey;
ALTER TABLE public.user_roles     DROP CONSTRAINT IF EXISTS user_roles_user_id_fkey;
ALTER TABLE public.users          DROP CONSTRAINT IF EXISTS users_id_fkey;

ALTER TABLE public.guests     ADD CONSTRAINT guests_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.tables     ADD CONSTRAINT tables_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.scan_logs  ADD CONSTRAINT scan_logs_scanned_by_fkey
  FOREIGN KEY (scanned_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_assigned_by_fkey
  FOREIGN KEY (assigned_by) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
-- Deleting the auth account removes the profile row.
ALTER TABLE public.users      ADD CONSTRAINT users_id_fkey
  FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
