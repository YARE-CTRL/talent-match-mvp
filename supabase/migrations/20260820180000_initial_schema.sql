-- Talent Match MVP - Initial normalized schema
-- Apply through the Supabase CLI as a migration. Do not expose the resumes
-- bucket publicly: CV files and extracted text are personal data.

create extension if not exists pgcrypto;

create type public.resume_status as enum (
  'uploaded', 'processing', 'ready', 'failed', 'archived'
);

create type public.workplace_type as enum (
  'remote', 'hybrid', 'on_site', 'unspecified'
);

create type public.job_status as enum (
  'active', 'closed', 'expired', 'draft'
);

create type public.requirement_priority as enum (
  'required', 'preferred', 'nice_to_have'
);

create type public.match_status as enum (
  'pending', 'processing', 'matched', 'not_matched', 'failed', 'archived'
);

create type public.match_reason_kind as enum (
  'strength', 'gap', 'blocker', 'note'
);

create type public.application_event_type as enum (
  'created', 'status_changed', 'note_added', 'interview_scheduled', 'withdrawn'
);

create table public.subscription_plans (
  code text primary key,
  display_name text not null,
  created_at timestamptz not null default now()
);

insert into public.subscription_plans (code, display_name)
values ('free', 'Gratis')
on conflict (code) do nothing;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  country_code char(2),
  locale text not null default 'es-CO',
  plan_code text not null default 'free'
    references public.subscription_plans(code) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_country_code_format check (
    country_code is null or country_code ~ '^[A-Z]{2}$'
  )
);

create table public.candidate_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  minimum_match_score numeric(5,2) not null default 70.00,
  desired_workplace_type public.workplace_type,
  preferred_country_code char(2),
  preferred_city text,
  minimum_salary numeric(14,2),
  salary_currency char(3),
  notification_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint candidate_preferences_score_range check (
    minimum_match_score between 0 and 100
  ),
  constraint candidate_preferences_salary_nonnegative check (
    minimum_salary is null or minimum_salary >= 0
  ),
  constraint candidate_preferences_country_code_format check (
    preferred_country_code is null or preferred_country_code ~ '^[A-Z]{2}$'
  ),
  constraint candidate_preferences_currency_format check (
    salary_currency is null or salary_currency ~ '^[A-Z]{3}$'
  )
);

create table public.candidate_target_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_name text not null,
  created_at timestamptz not null default now(),
  unique (user_id, role_name)
);

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  storage_path text not null unique,
  original_filename text not null,
  mime_type text not null,
  byte_size bigint not null,
  language_code text,
  status public.resume_status not null default 'uploaded',
  is_primary boolean not null default false,
  uploaded_at timestamptz not null default now(),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resumes_size_positive check (byte_size > 0)
);

create unique index resumes_one_primary_per_user_idx
  on public.resumes (user_id)
  where is_primary and archived_at is null;

create table public.resume_parses (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes(id) on delete cascade,
  parser_version text not null,
  raw_text text not null,
  structured_data jsonb not null default '{}'::jsonb,
  parse_error text,
  parsed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint resume_parses_success_has_timestamp check (
    parsed_at is not null or parse_error is not null
  )
);

create index resume_parses_resume_id_idx on public.resume_parses (resume_id);

create table public.skill_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.skill_categories(id) on delete set null,
  canonical_name text not null,
  created_at timestamptz not null default now(),
  unique (category_id, canonical_name)
);

create unique index skills_canonical_name_ci_idx
  on public.skills (lower(canonical_name));

create table public.skill_aliases (
  id uuid primary key default gen_random_uuid(),
  skill_id uuid not null references public.skills(id) on delete cascade,
  alias text not null,
  unique (skill_id, alias)
);

create unique index skill_aliases_alias_ci_idx
  on public.skill_aliases (lower(alias));

create table public.languages (
  id uuid primary key default gen_random_uuid(),
  iso_639_1 char(2) not null unique,
  name text not null unique,
  created_at timestamptz not null default now(),
  constraint languages_code_format check (iso_639_1 ~ '^[a-z]{2}$')
);

create table public.resume_languages (
  resume_parse_id uuid not null references public.resume_parses(id) on delete cascade,
  language_id uuid not null references public.languages(id) on delete restrict,
  proficiency_level text,
  evidence text,
  primary key (resume_parse_id, language_id)
);

create table public.resume_skills (
  resume_parse_id uuid not null references public.resume_parses(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete restrict,
  proficiency_level text,
  years_experience numeric(4,1),
  evidence text,
  primary key (resume_parse_id, skill_id),
  constraint resume_skills_years_nonnegative check (
    years_experience is null or years_experience >= 0
  )
);

create table public.resume_experiences (
  id uuid primary key default gen_random_uuid(),
  resume_parse_id uuid not null references public.resume_parses(id) on delete cascade,
  employer_name text not null,
  role_title text not null,
  started_on date,
  ended_on date,
  is_current boolean not null default false,
  description text,
  sort_order smallint not null default 0,
  constraint resume_experiences_dates_valid check (
    ended_on is null or started_on is null or ended_on >= started_on
  ),
  constraint resume_experiences_current_has_no_end_date check (
    not is_current or ended_on is null
  )
);

create index resume_experiences_parse_id_idx
  on public.resume_experiences (resume_parse_id, sort_order);

create table public.resume_educations (
  id uuid primary key default gen_random_uuid(),
  resume_parse_id uuid not null references public.resume_parses(id) on delete cascade,
  institution_name text not null,
  program_name text not null,
  education_level text,
  started_on date,
  ended_on date,
  is_current boolean not null default false,
  sort_order smallint not null default 0,
  constraint resume_educations_dates_valid check (
    ended_on is null or started_on is null or ended_on >= started_on
  ),
  constraint resume_educations_current_has_no_end_date check (
    not is_current or ended_on is null
  )
);

create table public.job_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  homepage_url text,
  source_type text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.job_ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.job_sources(id) on delete restrict,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  records_received integer not null default 0,
  records_created integer not null default 0,
  records_updated integer not null default 0,
  error_message text,
  constraint job_ingestion_runs_counts_nonnegative check (
    records_received >= 0 and records_created >= 0 and records_updated >= 0
  )
);

create table public.employers (
  id uuid primary key default gen_random_uuid(),
  normalized_name text not null unique,
  display_name text not null,
  website_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.job_sources(id) on delete restrict,
  ingestion_run_id uuid references public.job_ingestion_runs(id) on delete set null,
  employer_id uuid references public.employers(id) on delete set null,
  source_job_id text,
  title text not null,
  description text not null,
  application_url text not null,
  workplace_type public.workplace_type not null default 'unspecified',
  country_code char(2),
  city text,
  seniority_level text,
  employment_type text,
  salary_minimum numeric(14,2),
  salary_maximum numeric(14,2),
  salary_currency char(3),
  posted_at timestamptz,
  expires_at timestamptz,
  status public.job_status not null default 'active',
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint jobs_country_code_format check (
    country_code is null or country_code ~ '^[A-Z]{2}$'
  ),
  constraint jobs_currency_format check (
    salary_currency is null or salary_currency ~ '^[A-Z]{3}$'
  ),
  constraint jobs_salary_range_valid check (
    salary_minimum is null or salary_maximum is null or salary_maximum >= salary_minimum
  ),
  constraint jobs_dates_valid check (
    expires_at is null or posted_at is null or expires_at >= posted_at
  )
);

create unique index jobs_source_external_id_idx
  on public.jobs (source_id, source_job_id)
  where source_job_id is not null;

create index jobs_status_posted_at_idx
  on public.jobs (status, posted_at desc);

create index jobs_employer_id_idx on public.jobs (employer_id);

create table public.job_skill_requirements (
  job_id uuid not null references public.jobs(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete restrict,
  priority public.requirement_priority not null default 'required',
  minimum_years numeric(4,1),
  evidence text,
  primary key (job_id, skill_id),
  constraint job_skill_requirements_years_nonnegative check (
    minimum_years is null or minimum_years >= 0
  )
);

create table public.job_language_requirements (
  job_id uuid not null references public.jobs(id) on delete cascade,
  language_id uuid not null references public.languages(id) on delete restrict,
  minimum_proficiency_level text,
  is_required boolean not null default true,
  primary key (job_id, language_id)
);

create table public.match_runs (
  id uuid primary key default gen_random_uuid(),
  resume_parse_id uuid not null references public.resume_parses(id) on delete cascade,
  matching_version text not null,
  status public.match_status not null default 'pending',
  started_at timestamptz,
  completed_at timestamptz,
  error_message text,
  created_at timestamptz not null default now(),
  constraint match_runs_dates_valid check (
    completed_at is null or started_at is null or completed_at >= started_at
  )
);

create index match_runs_resume_parse_id_idx
  on public.match_runs (resume_parse_id, created_at desc);

create table public.job_matches (
  id uuid primary key default gen_random_uuid(),
  match_run_id uuid not null references public.match_runs(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  overall_score numeric(5,2) not null,
  rule_score numeric(5,2),
  semantic_score numeric(5,2),
  recommendation text,
  summary text,
  evaluated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_run_id, job_id),
  constraint job_matches_overall_score_range check (overall_score between 0 and 100),
  constraint job_matches_rule_score_range check (
    rule_score is null or rule_score between 0 and 100
  ),
  constraint job_matches_semantic_score_range check (
    semantic_score is null or semantic_score between 0 and 100
  )
);

create index job_matches_job_id_idx on public.job_matches (job_id);
create index job_matches_score_idx on public.job_matches (overall_score desc);

create table public.match_reasons (
  id uuid primary key default gen_random_uuid(),
  job_match_id uuid not null references public.job_matches(id) on delete cascade,
  skill_id uuid references public.skills(id) on delete set null,
  reason_kind public.match_reason_kind not null,
  source text not null,
  description text not null,
  weight numeric(7,3),
  created_at timestamptz not null default now()
);

create index match_reasons_job_match_id_idx on public.match_reasons (job_match_id);

create table public.application_statuses (
  id smallint generated always as identity primary key,
  code text not null unique,
  label text not null,
  sort_order smallint not null unique
);

insert into public.application_statuses (code, label, sort_order)
values
  ('saved', 'Guardada', 10),
  ('applied', 'Aplicada', 20),
  ('interviewing', 'En entrevista', 30),
  ('offer', 'Oferta', 40),
  ('rejected', 'Rechazada', 50),
  ('withdrawn', 'Retirada', 60)
on conflict (code) do nothing;

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  job_match_id uuid not null unique references public.job_matches(id) on delete cascade,
  status_id smallint not null references public.application_statuses(id) on delete restrict,
  applied_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  event_type public.application_event_type not null,
  from_status_id smallint references public.application_statuses(id) on delete restrict,
  to_status_id smallint references public.application_statuses(id) on delete restrict,
  note text,
  occurred_at timestamptz not null default now()
);

create index application_events_application_id_idx
  on public.application_events (application_id, occurred_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.email));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();
create trigger candidate_preferences_set_updated_at
  before update on public.candidate_preferences
  for each row execute procedure public.set_updated_at();
create trigger resumes_set_updated_at
  before update on public.resumes
  for each row execute procedure public.set_updated_at();
create trigger job_sources_set_updated_at
  before update on public.job_sources
  for each row execute procedure public.set_updated_at();
create trigger employers_set_updated_at
  before update on public.employers
  for each row execute procedure public.set_updated_at();
create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute procedure public.set_updated_at();
create trigger job_matches_set_updated_at
  before update on public.job_matches
  for each row execute procedure public.set_updated_at();
create trigger applications_set_updated_at
  before update on public.applications
  for each row execute procedure public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.candidate_preferences enable row level security;
alter table public.candidate_target_roles enable row level security;
alter table public.resumes enable row level security;
alter table public.resume_parses enable row level security;
alter table public.resume_languages enable row level security;
alter table public.resume_skills enable row level security;
alter table public.resume_experiences enable row level security;
alter table public.resume_educations enable row level security;
alter table public.skill_categories enable row level security;
alter table public.skills enable row level security;
alter table public.skill_aliases enable row level security;
alter table public.languages enable row level security;
alter table public.job_sources enable row level security;
alter table public.job_ingestion_runs enable row level security;
alter table public.employers enable row level security;
alter table public.jobs enable row level security;
alter table public.job_skill_requirements enable row level security;
alter table public.job_language_requirements enable row level security;
alter table public.match_runs enable row level security;
alter table public.job_matches enable row level security;
alter table public.match_reasons enable row level security;
alter table public.application_statuses enable row level security;
alter table public.applications enable row level security;
alter table public.application_events enable row level security;

create policy "Users can read their profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "Users can update their profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users manage their preferences"
  on public.candidate_preferences for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their target roles"
  on public.candidate_target_roles for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users manage their resumes"
  on public.resumes for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users read their resume parses"
  on public.resume_parses for select to authenticated
  using (exists (
    select 1 from public.resumes r
    where r.id = resume_id and r.user_id = (select auth.uid())
  ));

create policy "Users read their resume languages"
  on public.resume_languages for select to authenticated
  using (exists (
    select 1
    from public.resume_parses rp
    join public.resumes r on r.id = rp.resume_id
    where rp.id = resume_parse_id and r.user_id = (select auth.uid())
  ));

create policy "Users read their resume skills"
  on public.resume_skills for select to authenticated
  using (exists (
    select 1
    from public.resume_parses rp
    join public.resumes r on r.id = rp.resume_id
    where rp.id = resume_parse_id and r.user_id = (select auth.uid())
  ));

create policy "Users read their resume experiences"
  on public.resume_experiences for select to authenticated
  using (exists (
    select 1
    from public.resume_parses rp
    join public.resumes r on r.id = rp.resume_id
    where rp.id = resume_parse_id and r.user_id = (select auth.uid())
  ));

create policy "Users read their resume education"
  on public.resume_educations for select to authenticated
  using (exists (
    select 1
    from public.resume_parses rp
    join public.resumes r on r.id = rp.resume_id
    where rp.id = resume_parse_id and r.user_id = (select auth.uid())
  ));

create policy "Authenticated users read reference skills"
  on public.skill_categories for select to authenticated using (true);
create policy "Authenticated users read skills"
  on public.skills for select to authenticated using (true);
create policy "Authenticated users read skill aliases"
  on public.skill_aliases for select to authenticated using (true);
create policy "Authenticated users read languages"
  on public.languages for select to authenticated using (true);
create policy "Authenticated users read job sources"
  on public.job_sources for select to authenticated using (true);
create policy "Authenticated users read employers"
  on public.employers for select to authenticated using (true);
create policy "Authenticated users read active jobs"
  on public.jobs for select to authenticated using (status = 'active');
create policy "Authenticated users read job skills"
  on public.job_skill_requirements for select to authenticated using (true);
create policy "Authenticated users read job languages"
  on public.job_language_requirements for select to authenticated using (true);
create policy "Authenticated users read application statuses"
  on public.application_statuses for select to authenticated using (true);

create policy "Users read their match runs"
  on public.match_runs for select to authenticated
  using (exists (
    select 1
    from public.resume_parses rp
    join public.resumes r on r.id = rp.resume_id
    where rp.id = resume_parse_id and r.user_id = (select auth.uid())
  ));

create policy "Users read their job matches"
  on public.job_matches for select to authenticated
  using (exists (
    select 1
    from public.match_runs mr
    join public.resume_parses rp on rp.id = mr.resume_parse_id
    join public.resumes r on r.id = rp.resume_id
    where mr.id = match_run_id and r.user_id = (select auth.uid())
  ));

create policy "Users read their match reasons"
  on public.match_reasons for select to authenticated
  using (exists (
    select 1
    from public.job_matches jm
    join public.match_runs mr on mr.id = jm.match_run_id
    join public.resume_parses rp on rp.id = mr.resume_parse_id
    join public.resumes r on r.id = rp.resume_id
    where jm.id = job_match_id and r.user_id = (select auth.uid())
  ));

create policy "Users read their applications"
  on public.applications for select to authenticated
  using (exists (
    select 1
    from public.job_matches jm
    join public.match_runs mr on mr.id = jm.match_run_id
    join public.resume_parses rp on rp.id = mr.resume_parse_id
    join public.resumes r on r.id = rp.resume_id
    where jm.id = job_match_id and r.user_id = (select auth.uid())
  ));

create policy "Users create applications from their matches"
  on public.applications for insert to authenticated
  with check (exists (
    select 1
    from public.job_matches jm
    join public.match_runs mr on mr.id = jm.match_run_id
    join public.resume_parses rp on rp.id = mr.resume_parse_id
    join public.resumes r on r.id = rp.resume_id
    where jm.id = job_match_id and r.user_id = (select auth.uid())
  ));

create policy "Users update their applications"
  on public.applications for update to authenticated
  using (exists (
    select 1
    from public.job_matches jm
    join public.match_runs mr on mr.id = jm.match_run_id
    join public.resume_parses rp on rp.id = mr.resume_parse_id
    join public.resumes r on r.id = rp.resume_id
    where jm.id = job_match_id and r.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1
    from public.job_matches jm
    join public.match_runs mr on mr.id = jm.match_run_id
    join public.resume_parses rp on rp.id = mr.resume_parse_id
    join public.resumes r on r.id = rp.resume_id
    where jm.id = job_match_id and r.user_id = (select auth.uid())
  ));

create policy "Users read their application events"
  on public.application_events for select to authenticated
  using (exists (
    select 1
    from public.applications a
    join public.job_matches jm on jm.id = a.job_match_id
    join public.match_runs mr on mr.id = jm.match_run_id
    join public.resume_parses rp on rp.id = mr.resume_parse_id
    join public.resumes r on r.id = rp.resume_id
    where a.id = application_id and r.user_id = (select auth.uid())
  ));

create policy "Users add events to their applications"
  on public.application_events for insert to authenticated
  with check (exists (
    select 1
    from public.applications a
    join public.job_matches jm on jm.id = a.job_match_id
    join public.match_runs mr on mr.id = jm.match_run_id
    join public.resume_parses rp on rp.id = mr.resume_parse_id
    join public.resumes r on r.id = rp.resume_id
    where a.id = application_id and r.user_id = (select auth.uid())
  ));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 10485760, array['application/pdf'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Users upload resumes to their folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Users read resumes from their folder"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Users update resumes in their folder"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Users delete resumes from their folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
