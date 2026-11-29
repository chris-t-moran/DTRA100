-- Triangle Trail quiz questions, road-name notes, and switching off new comments.
-- Nothing appears on the site until `approved` is ticked in the Table Editor.

-- 1. Quiz questions -------------------------------------------------------
create table if not exists public.quiz_questions (
  id           bigint generated always as identity primary key,
  question     text not null check (length(question) between 10 and 300),
  answer       text not null check (length(answer) between 1 and 120),
  wrong_1      text not null check (length(wrong_1) between 1 and 120),
  wrong_2      text not null check (length(wrong_2) between 1 and 120),
  wrong_3      text not null check (length(wrong_3) between 1 and 120),
  explanation  text check (length(explanation) <= 600),
  article_id   bigint references public.articles(id) on delete set null,
  category     text not null default 'stories' check (category in ('stories','roads','1929','general')),
  approved     boolean not null default false,
  notes        text,                      -- private notes for the editor, never shown
  created_at   timestamptz not null default now()
);
comment on table public.quiz_questions is
  'Triangle Trail daily quiz. Only rows with approved = true are shown on triangle100.ie/quiz/.';

alter table public.quiz_questions enable row level security;
revoke all on public.quiz_questions from anon, authenticated;
grant select (id, question, answer, wrong_1, wrong_2, wrong_3, explanation, article_id, category)
  on public.quiz_questions to anon, authenticated;
drop policy if exists "Approved questions are public" on public.quiz_questions;
create policy "Approved questions are public" on public.quiz_questions
  for select to anon, authenticated using (approved);

-- 2. Who the roads are named after ---------------------------------------
create table if not exists public.road_names (
  road         text primary key,          -- as written in residents.road
  display_name text not null,
  irish_name   text,
  honoree      text not null,
  life_dates   text,
  summary      text not null check (length(summary) <= 1200),
  confidence   text not null default 'likely' check (confidence in ('confirmed','likely','uncertain')),
  source_label text,
  source_url   text check (source_url is null or source_url ~ '^https://'),
  sort_order   integer not null default 0,
  approved     boolean not null default false,
  notes        text                       -- private research notes, never shown
);
comment on table public.road_names is
  'Who each Triangle road is named after. Shown on triangle100.ie/roads/ when approved (appears at the next site rebuild).';

alter table public.road_names enable row level security;
revoke all on public.road_names from anon, authenticated;
grant select (road, display_name, irish_name, honoree, life_dates, summary, confidence, source_label, source_url, sort_order)
  on public.road_names to anon, authenticated;
drop policy if exists "Approved road names are public" on public.road_names;
create policy "Approved road names are public" on public.road_names
  for select to anon, authenticated using (approved);

-- 3. Comments: stop new ones and hide old ones from the public API --------
-- The rows stay in article_reactions; re-grant these to switch comments back on.
revoke insert, select on public.article_reactions from anon, authenticated;
