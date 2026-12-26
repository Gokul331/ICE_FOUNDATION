-- ============================================================================
-- ICE Foundation / college consultancy: Supabase schema
-- Run this whole file once in: Supabase Dashboard -> SQL Editor -> New query.
-- It is safe to re-run (uses IF NOT EXISTS / CREATE OR REPLACE).
--
-- Security model
--   * The public (anon key in the browser) can READ colleges and programmes.
--   * The public can NOT read or write the applications table directly.
--     Students submit through submit_application(); verified phone owners can
--     retrieve only their own records through the scoped lookup functions.
--   * Staff view and export applications in the Supabase dashboard
--     (Table Editor), which uses the service role and bypasses RLS.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Colleges and their programmes (imported from the public AICTE-based API)
-- ---------------------------------------------------------------------------
create table if not exists public.colleges (
  id               bigint generated always as identity primary key,
  aicte_id         text unique not null,
  other_id         text,
  name             text not null,
  address          text,
  district         text,
  state            text not null default 'Tamil Nadu',
  institution_type text,
  university       text,
  women_only       boolean not null default false,
  minority         boolean not null default false,
  -- your own fields (not in the public API); edit them in the Table Editor
  short_name       text,
  is_active        boolean not null default true,
  is_featured      boolean not null default false,
  is_partner       boolean not null default false,
  fees_range       text,
  website          text,
  logo_url         text,
  notes            text,
  created_at       timestamptz not null default now()
);

-- Safe migration for existing databases that already have public.colleges
alter table public.colleges
  add column if not exists short_name text,
  add column if not exists is_partner boolean not null default false;

create table if not exists public.college_programmes (
  id           bigint generated always as identity primary key,
  college_id   bigint not null references public.colleges(id) on delete cascade,
  programme    text,   -- e.g. ENGINEERING AND TECHNOLOGY, MANAGEMENT
  level        text,   -- UNDER GRADUATE / POST GRADUATE / DIPLOMA ...
  course       text not null,
  course_type  text,
  shift        text,
  availability text,
  intake       integer
);

create index if not exists colleges_district_idx on public.colleges (district);
create index if not exists programmes_college_idx on public.college_programmes (college_id);
create index if not exists programmes_level_course_idx on public.college_programmes (level, course);

-- ---------------------------------------------------------------------------
-- 3. Student applications
--    College/course details are stored as text on purpose: an application stays
--    correct even if you re-import the college list later.
-- ---------------------------------------------------------------------------
create table if not exists public.applications (
  id             bigint generated always as identity primary key,
  application_id text unique not null,
  status         text not null default 'new',   -- new / contacted / admitted / rejected
  staff_notes    text,
  created_at     timestamptz not null default now(),

  -- bio-data
  first_name     text not null,
  last_name      text,
  gender         text,
  date_of_birth  date,
  mobile_number  text not null,
  email_id       text not null,
  blood_group    text,
  community      text,
  aadhar_number  text,          -- sensitive: never exposed publicly (see RLS below)

  -- parents
  father_name    text,
  father_mobile  text,
  mother_name    text,
  mother_mobile  text,

  -- address
  address_line1  text,
  address_line2  text,
  city           text,
  pincode        text,

  -- education
  tenth_marks_percentage    numeric(5,2),
  twelfth_marks_percentage  numeric(5,2),
  has_diploma               boolean not null default false,
  diploma_marks_percentage  numeric(5,2),
  has_ug                    boolean not null default false,
  ug_marks_percentage       numeric(5,2),

  reference_name text,

  -- chosen college / course (denormalised text)
  college_aicte_id    text,
  college_name        text not null,
  college_city        text,
  college_state       text,
  selected_course_id  text,
  course_name         text not null,
  department_name     text,
  selected_category   text,
  selected_degree_type text,
  confirmation_email_sent_at timestamptz,
  whatsapp_sent_at           timestamptz,

  constraint applications_mobile_chk check (mobile_number ~ '^[0-9]{10}$'),
  constraint applications_marks_chk check (
    (tenth_marks_percentage   is null or tenth_marks_percentage   between 0 and 100) and
    (twelfth_marks_percentage is null or twelfth_marks_percentage between 0 and 100) and
    (diploma_marks_percentage is null or diploma_marks_percentage between 0 and 100) and
    (ug_marks_percentage      is null or ug_marks_percentage      between 0 and 100)
  )
);

-- Safe migration if public.applications already exists without notification tracking columns
alter table public.applications
  add column if not exists confirmation_email_sent_at timestamptz;
alter table public.applications
  add column if not exists whatsapp_sent_at timestamptz;

create index if not exists applications_created_idx on public.applications (created_at desc);
create index if not exists applications_contact_idx on public.applications (mobile_number, created_at desc);

-- ---------------------------------------------------------------------------
-- 3b. Contact form enquiries
--     Public submits only via submit_contact_message(); staff view rows in
--     the Supabase Table Editor.
-- ---------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id                         bigint generated always as identity primary key,
  reference_id               text unique not null,
  full_name                  text not null,
  phone                      text not null,
  email                      text not null,
  subject                    text not null,
  message                    text not null,
  status                     text not null default 'new', -- new / contacted / resolved
  staff_notes                text,
  confirmation_email_sent_at timestamptz,
  whatsapp_sent_at           timestamptz,
  created_at                 timestamptz not null default now(),

  constraint contact_messages_phone_chk check (phone ~ '^[0-9]{10}$')
);

-- Safe migration if public.contact_messages already exists without notification tracking columns
alter table public.contact_messages
  add column if not exists confirmation_email_sent_at timestamptz;
alter table public.contact_messages
  add column if not exists whatsapp_sent_at timestamptz;

create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);

-- ---------------------------------------------------------------------------
-- 4. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.colleges            enable row level security;
alter table public.college_programmes  enable row level security;
alter table public.applications        enable row level security;
alter table public.contact_messages    enable row level security;

drop policy if exists "public read active colleges" on public.colleges;
create policy "public read active colleges"
  on public.colleges for select
  using (is_active);

drop policy if exists "public read programmes of active colleges" on public.college_programmes;
create policy "public read programmes of active colleges"
  on public.college_programmes for select
  using (exists (select 1 from public.colleges c where c.id = college_id and c.is_active));

-- Applications and contact messages have no direct client policies; writes go
-- strictly through validated RPCs and reads are restricted to staff (or verified
-- phone owners for applications via section 7).
revoke all on public.applications from anon, authenticated;
revoke all on public.contact_messages from anon, authenticated;
revoke all on public.colleges, public.college_programmes from anon, authenticated;
grant select on public.colleges, public.college_programmes to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. get_institutions(): one call returns every college with its programmes,
--    in the same shape as the public college-list API the frontend already
--    understands. (A single JSON value is not subject to the 1000-row API cap.)
-- ---------------------------------------------------------------------------
create or replace function public.get_institutions(p_state text default 'Tamil Nadu')
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'aicte_id',         c.id::text,
      'has_real_aicte_id', false,
      'other_id',         '',
      'institute_name',   c.name,
      'short_name',       coalesce(c.short_name, ''),
      'address',          c.address,
      'district',         c.district,
      'state',            c.state,
      'institution_type', c.institution_type,
      'university',       coalesce(c.university, ''),
      'is_featured',      coalesce(c.is_featured, false),
      'is_partner',       coalesce(c.is_partner, false),
      'fees_range',       coalesce(c.fees_range, ''),
      'website',          coalesce(c.website, ''),
      'logo_url',         coalesce(c.logo_url, ''),
      'notes',            coalesce(c.notes, ''),
      'women',            '',
      'minority',         '',
      'programmes', coalesce((
        select jsonb_agg(
                 jsonb_build_object(
                   'programme',    p.programme,
                   'level',        p.level,
                   'course',       p.course,
                   'course_type',  p.course_type,
                   'shift',        p.shift,
                   'availability', p.availability,
                   'intake',       p.intake
                 ) order by p.id)
        from public.college_programmes p
        where p.college_id = c.id
      ), '[]'::jsonb)
    ) order by c.is_partner desc, c.is_featured desc, c.id asc
  ), '[]'::jsonb)
  from public.colleges c
  where c.state = p_state;   -- RLS already hides inactive colleges
$$;

revoke execute on function public.get_institutions(text) from public;
grant  execute on function public.get_institutions(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. submit_application(): the ONLY way the public can create an application.
--    Validates every field on the server (the browser checks can be bypassed),
--    blocks quick duplicates, and returns the generated application id.
--    Error messages raised here are shown to the student by the frontend.
-- ---------------------------------------------------------------------------
create or replace function public.submit_application(p jsonb)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_first    text := nullif(btrim(p->>'first_name'), '');
  v_last     text := nullif(btrim(p->>'last_name'), '');
  v_mobile   text := nullif(btrim(p->>'mobile_number'), '');
  v_email    text := nullif(btrim(p->>'email_id'), '');
  v_dob_txt  text := nullif(btrim(p->>'date_of_birth'), '');
  v_dob      date;
  v_gender   text := lower(nullif(btrim(p->>'gender'), ''));
  v_comm     text := upper(nullif(btrim(p->>'community'), ''));
  v_blood    text := upper(nullif(btrim(p->>'blood_group'), ''));
  v_aadhar   text := nullif(regexp_replace(coalesce(p->>'aadhar_number', ''), '\s', '', 'g'), '');
  v_fmobile  text := nullif(btrim(p->>'father_mobile'), '');
  v_mmobile  text := nullif(btrim(p->>'mother_mobile'), '');
  v_pincode  text := nullif(btrim(p->>'pincode'), '');
  v_college  text := nullif(btrim(p->>'college_name'), '');
  v_course   text := nullif(btrim(p->>'course_name'), '');
  v_aicte    text := nullif(btrim(coalesce(p->>'college_id', p->>'college')), '');
  v_tenth    numeric;
  v_twelfth  numeric;
  v_app_id   text;
  v_t        text;
begin
  -- required fields
  if v_first   is null or length(v_first) > 100 then raise exception 'Please enter a valid first name.'; end if;
  if v_last    is not null and length(v_last) > 100 then raise exception 'Last name is too long.'; end if;
  if v_mobile  is null or v_mobile !~ '^[0-9]{10}$' then raise exception 'Mobile number must be 10 digits.'; end if;
  if v_email   is null or length(v_email) > 254
     or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid email address.'; end if;
  if v_college is null or length(v_college) > 200 then raise exception 'Please select a college.'; end if;
  if v_course  is null or length(v_course)  > 255 then raise exception 'Please select a course.'; end if;

  -- date of birth
  if v_dob_txt is null or v_dob_txt !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Please enter a valid date of birth.';
  end if;
  begin
    v_dob := v_dob_txt::date;
  exception when others then
    raise exception 'Please enter a valid date of birth.';
  end;
  if v_dob > current_date - interval '14 years' or v_dob < current_date - interval '45 years' then
    raise exception 'Date of birth is out of the accepted range.';
  end if;

  -- optional / enumerated fields
  if v_gender is not null and v_gender not in ('male', 'female', 'other') then raise exception 'Invalid gender.'; end if;
  if v_comm   is not null and v_comm not in ('OC','BC','MBC','SC','ST','SCA','BCM','DNC') then raise exception 'Invalid community.'; end if;
  if v_blood  is not null and v_blood not in ('A+','A-','B+','B-','AB+','AB-','O+','O-') then raise exception 'Invalid blood group.'; end if;
  if v_aadhar is not null and v_aadhar !~ '^[0-9]{12}$' then raise exception 'Aadhar number must be 12 digits.'; end if;
  if v_fmobile is not null and v_fmobile !~ '^[0-9]{10}$' then raise exception 'Father''s mobile number must be 10 digits.'; end if;
  if v_mmobile is not null and v_mmobile !~ '^[0-9]{10}$' then raise exception 'Mother''s mobile number must be 10 digits.'; end if;
  if v_pincode is not null and v_pincode !~ '^[0-9]{6}$' then raise exception 'Pincode must be 6 digits.'; end if;

  -- marks (0-100, up to 2 decimals)
  v_t := nullif(btrim(p->>'tenth_marks_percentage'), '');
  if v_t is not null then
    if v_t !~ '^\d{1,3}(\.\d{1,2})?$' or v_t::numeric > 100 then raise exception '10th percentage must be between 0 and 100.'; end if;
    v_tenth := v_t::numeric;
  end if;
  v_t := nullif(btrim(p->>'twelfth_marks_percentage'), '');
  if v_t is not null then
    if v_t !~ '^\d{1,3}(\.\d{1,2})?$' or v_t::numeric > 100 then raise exception '12th percentage must be between 0 and 100.'; end if;
    v_twelfth := v_t::numeric;
  end if;

  -- free-text length caps
  if length(coalesce(p->>'father_name', ''))    > 100 or length(coalesce(p->>'mother_name', ''))    > 100
     or length(coalesce(p->>'address_line1', '')) > 500 or length(coalesce(p->>'address_line2', '')) > 500
     or length(coalesce(p->>'city', ''))         > 100 or length(coalesce(p->>'reference_name', '')) > 200 then
    raise exception 'One of the fields is too long.';
  end if;

  -- simple duplicate guard (double-click / refresh)
  if exists (
    select 1 from public.applications a
    where a.mobile_number = v_mobile
      and a.course_name = v_course
      and a.college_name = v_college
      and a.created_at > now() - interval '5 minutes'
  ) then
    raise exception 'This application was just submitted. Please wait a few minutes before trying again.';
  end if;

  v_app_id := 'APP-' || to_char(timezone('Asia/Kolkata', now()), 'YYYYMMDD')
              || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.applications (
    application_id, first_name, last_name, gender, date_of_birth, mobile_number, email_id,
    blood_group, community, aadhar_number,
    father_name, father_mobile, mother_name, mother_mobile,
    address_line1, address_line2, city, pincode,
    tenth_marks_percentage, twelfth_marks_percentage,
    reference_name,
    college_aicte_id, college_name, college_city, college_state,
    selected_course_id, course_name, department_name, selected_category, selected_degree_type
  ) values (
    v_app_id, v_first, v_last, v_gender, v_dob, v_mobile, v_email,
    v_blood, v_comm, v_aadhar,
    left(nullif(btrim(p->>'father_name'), ''), 100), v_fmobile, left(nullif(btrim(p->>'mother_name'), ''), 100), v_mmobile,
    left(nullif(btrim(p->>'address_line1'), ''), 500), left(nullif(btrim(p->>'address_line2'), ''), 500),
    left(nullif(btrim(p->>'city'), ''), 100), v_pincode,
    v_tenth, v_twelfth,
    left(nullif(btrim(p->>'reference_name'), ''), 200),
    v_aicte, v_college, left(nullif(btrim(p->>'college_city'), ''), 100), left(nullif(btrim(p->>'college_state'), ''), 100),
    left(nullif(btrim(p->>'selected_course_id'), ''), 100), v_course,
    left(nullif(btrim(p->>'department_name'), ''), 255),
    left(nullif(btrim(p->>'selected_category'), ''), 100),
    left(nullif(btrim(p->>'selected_degree_type'), ''), 50)
  );

  return v_app_id;
end;
$$;

revoke execute on function public.submit_application(jsonb) from public;
grant  execute on function public.submit_application(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6b. submit_contact_message(): validated entry point for Contact form.
-- ---------------------------------------------------------------------------
create or replace function public.submit_contact_message(p jsonb)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name    text := nullif(btrim(coalesce(p->>'name', p->>'full_name')), '');
  v_phone   text := nullif(regexp_replace(coalesce(p->>'phone', ''), '\D', '', 'g'), '');
  v_email   text := nullif(btrim(coalesce(p->>'email', '')), '');
  v_subject text := nullif(btrim(coalesce(p->>'subject', '')), '');
  v_message text := nullif(btrim(coalesce(p->>'message', '')), '');
  v_ref_id  text;
begin
  if v_name is null or length(v_name) < 2 or length(v_name) > 100 then
    raise exception 'Please enter a valid full name.';
  end if;
  if v_phone is null or v_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'Enter a valid 10-digit mobile number.';
  end if;
  if v_email is null or length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address.';
  end if;
  if v_subject is null or length(v_subject) > 150 then
    raise exception 'Please select a valid subject.';
  end if;
  if v_message is null or length(v_message) < 10 or length(v_message) > 2000 then
    raise exception 'Message must be between 10 and 2000 characters.';
  end if;

  if exists (
    select 1 from public.contact_messages m
    where m.phone = v_phone
      and m.email = v_email
      and m.subject = v_subject
      and m.created_at > now() - interval '2 minutes'
  ) then
    raise exception 'This enquiry was just sent. Please wait a couple of minutes before submitting again.';
  end if;

  v_ref_id := 'MSG-' || to_char(timezone('Asia/Kolkata', now()), 'YYYYMMDD')
              || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.contact_messages (
    reference_id, full_name, phone, email, subject, message
  ) values (
    v_ref_id, v_name, v_phone, v_email, v_subject, v_message
  );

  return v_ref_id;
end;
$$;

revoke execute on function public.submit_contact_message(jsonb) from public;
grant  execute on function public.submit_contact_message(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Student application lookup via verified email ownership (Email OTP)
--    Enable Email Auth / Magic Link or OTP in Supabase Authentication.
--    These functions never expose Aadhaar numbers or staff-only notes.
-- ---------------------------------------------------------------------------
create index if not exists applications_email_lower_idx
  on public.applications (lower(email_id), created_at desc);

create or replace function public.get_my_applications()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(
    to_jsonb(a) - 'aadhar_number' - 'staff_notes'
    order by a.created_at desc
  ), '[]'::jsonb)
  from public.applications a
  where auth.uid() is not null
    and lower(trim(coalesce(auth.jwt()->>'email', ''))) <> ''
    and lower(trim(a.email_id)) = lower(trim(coalesce(auth.jwt()->>'email', '')));
$$;

create or replace function public.get_my_application_detail(p_application_id text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select to_jsonb(a) - 'aadhar_number' - 'staff_notes'
  from public.applications a
  where auth.uid() is not null
    and lower(trim(coalesce(auth.jwt()->>'email', ''))) <> ''
    and lower(trim(a.email_id)) = lower(trim(coalesce(auth.jwt()->>'email', '')))
    and a.application_id = p_application_id
  limit 1;
$$;

revoke execute on function public.get_my_applications() from public, anon;
revoke execute on function public.get_my_application_detail(text) from public, anon;
grant execute on function public.get_my_applications() to authenticated;
grant execute on function public.get_my_application_detail(text) to authenticated;

-- Custom 5-minute Email OTP storage (strictly service_role only; Edge Function
-- student-email-otp stores salted SHA-256 hashes — never plaintext OTP codes).
create table if not exists public.email_otp_codes (
  id          bigint generated always as identity primary key,
  email       text not null,
  code_salt   text not null,
  code_hash   text not null,
  attempts    integer not null default 0,
  expires_at  timestamptz not null,
  consumed_at timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists email_otp_codes_lookup_idx
  on public.email_otp_codes (lower(email), created_at desc);

alter table public.email_otp_codes enable row level security;
revoke all on table public.email_otp_codes from public, anon, authenticated;

-- Exact case-insensitive check used by the student-email-otp Edge Function.
-- Returns only applicant name & staff flag (never Aadhaar, phone, or notes).
create or replace function public.find_application_owner_by_email(p_email text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_email    text := lower(trim(coalesce(p_email, '')));
  v_name     text;
  v_found    boolean := false;
  v_is_staff boolean := false;
begin
  if v_email = '' or length(v_email) > 254 then
    return jsonb_build_object('found', false, 'is_staff', false, 'full_name', '');
  end if;

  select exists (
    select 1 from public.staff_users s
    where lower(trim(coalesce(s.email, ''))) = v_email
  ) into v_is_staff;

  select trim(concat_ws(' ', a.first_name, a.last_name))
    into v_name
  from public.applications a
  where lower(trim(a.email_id)) = v_email
  order by a.created_at desc
  limit 1;

  v_found := found;

  return jsonb_build_object(
    'found', v_found,
    'is_staff', v_is_staff,
    'full_name', coalesce(v_name, '')
  );
end;
$$;

revoke execute on function public.find_application_owner_by_email(text) from public, anon, authenticated;
grant execute on function public.find_application_owner_by_email(text) to service_role;

-- ---------------------------------------------------------------------------
-- 8. Staff Admin Dashboard (allowlisted Supabase Auth users only)
--    1) Create your staff account in: Supabase Dashboard -> Authentication -> Users
--    2) Add that user to public.staff_users via SQL Editor:
--         insert into public.staff_users (user_id, email)
--         select id, email from auth.users where email = 'admin@yourdomain.com'
--         on conflict (user_id) do nothing;
--    Aadhaar numbers are intentionally excluded from staff listings.
-- ---------------------------------------------------------------------------
create table if not exists public.staff_users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

alter table public.staff_users enable row level security;
revoke all on table public.staff_users from public, anon, authenticated;

create or replace function public.is_staff_user()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null
     and exists (
       select 1 from public.staff_users s where s.user_id = auth.uid()
     );
$$;

revoke execute on function public.is_staff_user() from public, anon;
grant execute on function public.is_staff_user() to authenticated;

create or replace function public.admin_list_applications()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_staff_user() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(
      to_jsonb(a) - 'aadhar_number'
      order by a.created_at desc
    )
    from public.applications a
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_update_application_status(
  p_application_id text,
  p_status text,
  p_staff_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text := lower(trim(coalesce(p_status, '')));
  v_notes  text := nullif(left(trim(coalesce(p_staff_notes, '')), 2000), '');
  v_row    jsonb;
begin
  if not public.is_staff_user() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if v_status not in ('new', 'contacted', 'admitted', 'rejected') then
    raise exception 'Invalid status value.';
  end if;

  update public.applications
  set status = v_status,
      staff_notes = case when p_staff_notes is not null then v_notes else staff_notes end
  where application_id = p_application_id
  returning to_jsonb(applications) - 'aadhar_number' into v_row;

  if v_row is null then
    raise exception 'Application not found.';
  end if;

  return v_row;
end;
$$;

create or replace function public.admin_list_colleges_meta()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_staff_user() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'name', c.name,
        'short_name', c.short_name,
        'district', c.district,
        'institution_type', c.institution_type,
        'is_featured', c.is_featured,
        'is_partner', c.is_partner,
        'fees_range', c.fees_range,
        'is_active', c.is_active
      )
      order by c.is_partner desc, c.is_featured desc, c.name asc
    )
    from public.colleges c
  ), '[]'::jsonb);
end;
$$;

drop function if exists public.admin_update_college_meta(bigint, boolean, text, boolean);

create or replace function public.admin_update_college_meta(
  p_college_id bigint,
  p_is_featured boolean,
  p_fees_range text,
  p_is_active boolean,
  p_short_name text default null,
  p_is_partner boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_fees       text := nullif(left(trim(coalesce(p_fees_range, '')), 120), '');
  v_short_name text := nullif(left(trim(coalesce(p_short_name, '')), 12), '');
  v_row        jsonb;
begin
  if not public.is_staff_user() then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  update public.colleges
  set is_featured = coalesce(p_is_featured, is_featured),
      is_partner  = coalesce(p_is_partner, is_partner),
      short_name  = v_short_name,
      fees_range  = v_fees,
      is_active   = coalesce(p_is_active, is_active)
  where id = p_college_id
  returning jsonb_build_object(
    'id', id,
    'name', name,
    'short_name', short_name,
    'district', district,
    'institution_type', institution_type,
    'is_featured', is_featured,
    'is_partner', is_partner,
    'fees_range', fees_range,
    'is_active', is_active
  ) into v_row;

  if v_row is null then
    raise exception 'College not found.';
  end if;

  return v_row;
end;
$$;

revoke execute on function public.admin_list_applications() from public, anon;
revoke execute on function public.admin_update_application_status(text, text, text) from public, anon;
revoke execute on function public.admin_list_colleges_meta() from public, anon;
revoke execute on function public.admin_update_college_meta(bigint, boolean, text, boolean, text, boolean) from public, anon;

grant execute on function public.admin_list_applications() to authenticated;
grant execute on function public.admin_update_application_status(text, text, text) to authenticated;
grant execute on function public.admin_list_colleges_meta() to authenticated;
grant execute on function public.admin_update_college_meta(bigint, boolean, text, boolean, text, boolean) to authenticated;

