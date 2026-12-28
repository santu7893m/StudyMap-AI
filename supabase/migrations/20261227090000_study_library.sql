create table public.study_items (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 roadmap_id uuid,
 kind text not null check(kind in ('note','card','annotation','project','exam','proposal','draft','preferences')),
 topic text not null check(char_length(topic) between 1 and 300),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=2000000),
 updated_at timestamptz not null default now(),
 foreign key (roadmap_id,user_id) references public.roadmaps(id,user_id) on delete cascade,
 check(kind <> 'proposal' or roadmap_id is not null)
);
create index study_items_by_owner on public.study_items(user_id,kind,updated_at desc);
create index study_items_by_roadmap on public.study_items(roadmap_id);
alter table public.study_items enable row level security;
grant select, insert, update, delete on public.study_items to authenticated;
grant all on public.study_items to service_role;
create policy own_study_items on public.study_items for all to authenticated
 using(auth.uid()=user_id) with check(auth.uid()=user_id and (roadmap_id is null or exists(
 select 1 from public.roadmaps r where r.id=roadmap_id and r.user_id=auth.uid())));
create trigger study_items_touch before update on public.study_items for each row execute function public.touch_updated_at();

-- Keep an independently unique receipt even if a learner reopens a task.
create table public.task_xp_receipts(
 user_id uuid references auth.users(id) on delete cascade,
 task_id uuid not null, primary key(user_id,task_id)
);
alter table public.task_xp_receipts enable row level security;
grant all on public.task_xp_receipts to service_role;
insert into public.task_xp_receipts(user_id,task_id)
 select user_id,(meta->>'task_id')::uuid from public.xp_events
 where kind='task_done' and meta->>'task_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 on conflict do nothing;
create function public.credit_completed_task(owner_id uuid, completed_task uuid)
returns boolean language plpgsql security invoker set search_path=public as $$
begin
 if not exists(select 1 from public.daily_tasks where user_id=owner_id and id=completed_task and status='done') then return false; end if;
 insert into public.task_xp_receipts values(owner_id,completed_task) on conflict do nothing;
 if not found then return false; end if;
 perform public.award_xp(_user_id=>owner_id,_kind=>'task_done',_amount=>5,_meta=>jsonb_build_object('task_id',completed_task));
 return true;
end $$;
revoke all on function public.credit_completed_task(uuid,uuid) from public,anon,authenticated;
grant execute on function public.credit_completed_task(uuid,uuid) to service_role;

-- Consolidate minute fragments and prevent simultaneous heartbeats from stacking.
create table public.study_credit_clock (
 user_id uuid primary key references auth.users(id) on delete cascade,
 last_credit timestamptz not null,
 remainder int not null default 0 check (remainder between 0 and 59)
);
alter table public.study_credit_clock enable row level security;
grant all on public.study_credit_clock to service_role;
create function public.credit_study_time(owner_id uuid, seconds_logged int, detail jsonb)
returns int language plpgsql security invoker set search_path=public as $$
declare clock_row public.study_credit_clock; elapsed int; total int; points int;
begin
 if seconds_logged is null or seconds_logged<1 or seconds_logged>28800 then raise exception 'Invalid time'; end if;
 insert into public.study_credit_clock(user_id,last_credit)
 values(owner_id,now()-make_interval(secs=>least(seconds_logged,1500))) on conflict do nothing;
 select * into clock_row from public.study_credit_clock where user_id=owner_id for update;
 elapsed:=greatest(0,floor(extract(epoch from now()-clock_row.last_credit))::int);
 total:=clock_row.remainder+least(elapsed,seconds_logged,5400);
 points:=total/60;
 update public.study_credit_clock set last_credit=greatest(now(),last_credit),remainder=total%60 where user_id=owner_id;
 if points>0 then
 perform public.award_xp(_user_id=>owner_id,_kind=>'session',_amount=>points,_meta=>detail);
 end if;
 return points;
end $$;
revoke all on function public.credit_study_time(uuid,int,jsonb) from public,anon,authenticated;
grant execute on function public.credit_study_time(uuid,int,jsonb) to service_role;

-- The browser can claim only its own stored task or session, never specify XP.
create table public.session_xp_receipts (
 user_id uuid references auth.users(id) on delete cascade,
 session_id uuid not null, primary key(user_id,session_id)
);
alter table public.session_xp_receipts enable row level security;
create function public.claim_study_credit(record_id uuid,is_task boolean)
returns int language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); seconds int;
begin
 if actor is null then raise exception 'Sign in required'; end if;
 if is_task then
   return case when public.credit_completed_task(actor,record_id) then 5 else 0 end;
 end if;
 select duration_seconds into seconds from public.study_sessions
 where id=record_id and user_id=actor and created_at>=now()-interval '10 minutes';
 if not found then return 0; end if;
 insert into public.session_xp_receipts values(actor,record_id) on conflict do nothing;
 if not found then return 0; end if;
 return public.credit_study_time(actor,seconds,jsonb_build_object('session_id',record_id));
end $$;
revoke all on function public.claim_study_credit(uuid,boolean) from public,anon;
grant execute on function public.claim_study_credit(uuid,boolean) to authenticated;
