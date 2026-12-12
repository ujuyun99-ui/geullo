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
