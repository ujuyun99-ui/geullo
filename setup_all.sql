-- 글로 소통: Supabase 데이터베이스 설정
-- Supabase 대시보드 → SQL Editor 에 전체를 붙여 넣고 Run 을 누르세요.

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 20),
  created_at timestamptz not null default now()
);

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 5000),
  cat text not null,
  anon boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts on delete cascade,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on comments(post_id, created_at);

create table if not exists experts (
  user_id uuid primary key references auth.users on delete cascade,
  field text not null,
  title text not null,
  created_at timestamptz not null default now()
);

create table if not exists applications (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  field text not null,
  title text not null check (char_length(title) between 1 and 60),
  intro text not null default '' check (char_length(intro) <= 600),
  created_at timestamptz not null default now()
);

create table if not exists admins (
  user_id uuid primary key references auth.users on delete cascade
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

alter table profiles enable row level security;
alter table posts enable row level security;
alter table comments enable row level security;
alter table experts enable row level security;
alter table applications enable row level security;
alter table admins enable row level security;

-- profiles: 닉네임은 모두가 볼 수 있고, 본인만 만들고 고칠 수 있어요.
drop policy if exists "profiles read" on profiles;
create policy "profiles read" on profiles for select using (true);
drop policy if exists "profiles insert own" on profiles;
create policy "profiles insert own" on profiles for insert with check (id = auth.uid());
drop policy if exists "profiles update own" on profiles;
create policy "profiles update own" on profiles for update using (id = auth.uid());

-- posts / comments: 직접 읽지 않고 아래 뷰로만 읽어요 (익명 글쓴이를 숨기기 위해).
drop policy if exists "posts insert own" on posts;
create policy "posts insert own" on posts for insert to authenticated with check (author = auth.uid());
drop policy if exists "posts delete own or admin" on posts;
create policy "posts delete own or admin" on posts for delete using (author = auth.uid() or is_admin());

drop policy if exists "comments insert own" on comments;
create policy "comments insert own" on comments for insert to authenticated with check (author = auth.uid());
drop policy if exists "comments delete own or admin" on comments;
create policy "comments delete own or admin" on comments for delete using (author = auth.uid() or is_admin());

-- experts: 모두 볼 수 있고, 운영자만 등록·해제해요.
drop policy if exists "experts read" on experts;
create policy "experts read" on experts for select using (true);
drop policy if exists "experts admin insert" on experts;
create policy "experts admin insert" on experts for insert with check (is_admin());
drop policy if exists "experts admin delete" on experts;
create policy "experts admin delete" on experts for delete using (is_admin());

-- applications: 본인과 운영자만 볼 수 있어요.
drop policy if exists "apps read own or admin" on applications;
create policy "apps read own or admin" on applications for select using (user_id = auth.uid() or is_admin());
drop policy if exists "apps insert own" on applications;
create policy "apps insert own" on applications for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "apps update own" on applications;
create policy "apps update own" on applications for update using (user_id = auth.uid());
drop policy if exists "apps delete own or admin" on applications;
create policy "apps delete own or admin" on applications for delete using (user_id = auth.uid() or is_admin());

-- 읽기용 뷰: 익명 글은 글쓴이 정보를 내보내지 않아요.
create or replace view posts_view as
select p.id, p.title, p.body, p.cat, p.anon, p.created_at,
  case when p.anon then null else p.author end as author,
  case when p.anon then null else pr.nickname end as nickname,
  (p.author = auth.uid()) as mine,
  (select count(*) from comments c where c.post_id = p.id) as comment_count,
  (select count(*) from comments c join experts e on e.user_id = c.author where c.post_id = p.id) as expert_count
from posts p left join profiles pr on pr.id = p.author;

create or replace view comments_view as
select c.id, c.post_id, c.body, c.created_at,
  (c.author = p.author) as is_op,
  case when c.author = p.author and p.anon then null else c.author end as author,
  case when c.author = p.author and p.anon then null else pr.nickname end as nickname,
  e.field as expert_field, e.title as expert_title,
  (c.author = auth.uid()) as mine
from comments c
join posts p on p.id = c.post_id
left join profiles pr on pr.id = c.author
left join experts e on e.user_id = c.author;

grant select on posts_view, comments_view to anon, authenticated;

-- 회원가입하면 닉네임 프로필을 자동으로 만들어요.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, nickname)
  values (new.id, coalesce(nullif(left(trim(new.raw_user_meta_data->>'nickname'), 20), ''), '회원'))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();


-- 글로 소통 2차 업데이트: 공감, 알림
-- 여러 번 실행해도 괜찮아요.

-- 공감
create table if not exists likes (
  post_id uuid not null references posts on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table likes enable row level security;
drop policy if exists "likes read own" on likes;
create policy "likes read own" on likes for select using (user_id = auth.uid());
drop policy if exists "likes insert own" on likes;
create policy "likes insert own" on likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "likes delete own" on likes;
create policy "likes delete own" on likes for delete using (user_id = auth.uid());

-- 글 목록 뷰에 공감 수와 내가 공감했는지를 더해요.
create or replace view posts_view as
select p.id, p.title, p.body, p.cat, p.anon, p.created_at,
  case when p.anon then null else p.author end as author,
  case when p.anon then null else pr.nickname end as nickname,
  (p.author = auth.uid()) as mine,
  (select count(*) from comments c where c.post_id = p.id) as comment_count,
  (select count(*) from comments c join experts e on e.user_id = c.author where c.post_id = p.id) as expert_count,
  (select count(*) from likes l where l.post_id = p.id) as like_count,
  exists (select 1 from likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked
from posts p left join profiles pr on pr.id = p.author;
grant select on posts_view to anon, authenticated;

-- 알림 설정 (본인만 보고 고칠 수 있어요)
create table if not exists notify_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  enabled boolean not null default true,
  expert_only boolean not null default false
);
alter table notify_settings enable row level security;
drop policy if exists "ns own" on notify_settings;
create policy "ns own" on notify_settings for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 알림
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  post_id uuid not null references posts on delete cascade,
  comment_id uuid references comments on delete cascade,
  from_expert boolean not null default false,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications(user_id, created_at desc);
alter table notifications enable row level security;
drop policy if exists "noti read own" on notifications;
create policy "noti read own" on notifications for select using (user_id = auth.uid());
drop policy if exists "noti update own" on notifications;
create policy "noti update own" on notifications for update using (user_id = auth.uid());
drop policy if exists "noti delete own" on notifications;
create policy "noti delete own" on notifications for delete using (user_id = auth.uid());

-- 내 글에 다른 사람이 덧글을 달면 알림을 만들어요.
create or replace function notify_new_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  owner uuid;
  is_ex boolean;
  s notify_settings%rowtype;
begin
  select author into owner from posts where id = new.post_id;
  if owner is null or owner = new.author then return new; end if;
  is_ex := exists (select 1 from experts where user_id = new.author);
  select * into s from notify_settings where user_id = owner;
  if found and (not s.enabled or (s.expert_only and not is_ex)) then return new; end if;
  insert into notifications (user_id, post_id, comment_id, from_expert)
  values (owner, new.post_id, new.id, is_ex);
  return new;
end $$;
drop trigger if exists on_comment_created on comments;
create trigger on_comment_created after insert on comments
  for each row execute function notify_new_comment();

-- 알림 목록 뷰: 글 제목과 덧글 미리보기를 함께 보여 줘요.
-- 글과 덧글 표는 직접 읽을 수 없어서, 뷰가 본인 알림만 골라 보여 줘요.
create or replace view notifications_view as
select n.id, n.post_id, n.from_expert, n.read, n.created_at,
  p.title as post_title, left(c.body, 80) as preview
from notifications n
join posts p on p.id = n.post_id
left join comments c on c.id = n.comment_id
where n.user_id = auth.uid();
grant select on notifications_view to authenticated;

-- 이미 가입한 회원의 프로필 만들기
insert into profiles (id, nickname)
select id, coalesce(nullif(left(trim(raw_user_meta_data->>'nickname'), 20), ''), '회원') from auth.users
on conflict (id) do nothing;

-- 운영자 등록
insert into admins (user_id)
select id from auth.users where lower(trim(email)) = 'realstory1@naver.com'
on conflict do nothing;

-- 결과 확인
select u.email, (a.user_id is not null) as is_admin
from auth.users u left join admins a on a.user_id = u.id;
