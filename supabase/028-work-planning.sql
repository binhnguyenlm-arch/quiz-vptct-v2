-- Kế hoạch và kết quả công tác. Chạy sau các SQL hiện có. Không sửa quyền học tập.
begin;
create table if not exists public.work_units(id uuid primary key default gen_random_uuid(),name text not null unique check(length(name) between 1 and 120));
insert into public.work_units(name) values ('Ban KHTH'),('Ban ĐN'),('Ban VTLT'),('Văn phòng') on conflict do nothing;
create table if not exists public.work_profiles(person_id uuid primary key references public.learning_people(id),unit_id uuid not null references public.work_units(id),level text not null check(level in ('staff','manager','command')),given_name text not null check(length(btrim(given_name)) between 1 and 80),position_short text not null check(length(btrim(position_short)) between 1 and 40));
create table if not exists public.work_categories(id uuid primary key default gen_random_uuid(),kind text not null check(kind in ('field','process','specialty')),name text not null check(length(btrim(name)) between 1 and 150),code text not null default '',color text not null default '#244D73' check(color ~ '^#[0-9A-Fa-f]{6}$'),active boolean not null default true,unique(kind,name));
insert into public.work_categories(kind,name,code,color) values ('field','Kế hoạch tổng hợp','KHTH','#244D73'),('field','Đối ngoại','ĐN','#237B7C'),('field','Văn thư lưu trữ','VTLT','#8B6244'),('field','Cải cách hành chính','CCHC','#326CB5'),('field','Công tác quần chúng','QC','#3E7E57'),('field','Thi đua, khen thưởng','TĐKT','#8F6D1D'),('field','Công tác Đảng, công tác chính trị','CTĐ–CTCT','#A0364B') on conflict do nothing;
create table if not exists public.work_items(id uuid primary key default gen_random_uuid(),title text not null check(length(btrim(title)) between 1 and 500),field_id uuid not null references public.work_categories(id),category_id uuid references public.work_categories(id),unit_id uuid not null references public.work_units(id),owner_id uuid not null references public.learning_people(id),lead_id uuid not null references public.learning_people(id),helpers uuid[] not null default '{}',work_date date not null,due_date date,info jsonb not null default '{}',state text not null default 'planned' check(state in ('planned','active','waiting','reported','done')),accepted boolean not null default false,result text not null default '',created_by uuid not null references public.learning_people(id),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),completed_at timestamptz,version integer not null default 1);
create index if not exists work_item_period on public.work_items(work_date,unit_id);
create index if not exists work_item_owner on public.work_items(owner_id,lead_id);
create index if not exists work_item_helpers on public.work_items using gin(helpers);
create table if not exists public.work_updates(id uuid primary key default gen_random_uuid(),work_id uuid not null references public.work_items(id),actor uuid not null references public.learning_people(id),action text not null,body text not null,created_at timestamptz not null default now());
create index if not exists work_update_task on public.work_updates(work_id,created_at);
-- Reserve quality review independently from progress; no write operation until criteria approved.
create table if not exists public.work_quality_reviews(id uuid primary key default gen_random_uuid(),work_id uuid not null references public.work_items(id),reviewer_id uuid not null references public.learning_people(id),criteria_version text not null,rating text not null,comment text not null default '',created_at timestamptz not null default now());
alter table public.work_units enable row level security;alter table public.work_profiles enable row level security;alter table public.work_categories enable row level security;alter table public.work_items enable row level security;alter table public.work_updates enable row level security;alter table public.work_quality_reviews enable row level security;
revoke all on public.work_units,public.work_profiles,public.work_categories,public.work_items,public.work_updates,public.work_quality_reviews from anon,authenticated;
create or replace function public.work_plan_action(p jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare a uuid:=(p->>'actor')::uuid; op text:=p->>'op'; adm boolean; pr work_profiles; ow work_profiles; ld work_profiles; t work_items; tid uuid; hid uuid; hs uuid[]; newstate text; body text:=btrim(coalesce(p->>'body','')); f date; u date; total integer; rows jsonb;
begin
 select role='admin' into adm from learning_people where id=a and active and deleted_at is null;
 if adm is null then raise exception 'FORBIDDEN';end if;
 select * into pr from work_profiles where person_id=a;
 if op='setup' then
 return jsonb_build_object('admin',adm,'profile',case when pr.person_id is null then null else to_jsonb(pr) end,'units',(select coalesce(jsonb_agg(x order by name),'[]') from work_units x),'categories',(select coalesce(jsonb_agg(x order by kind,name),'[]') from work_categories x),'people',(select coalesce(jsonb_agg(jsonb_build_object('id',lp.id,'name',case when wp.person_id is null then lp.name else 'Đ/c '||wp.given_name||' – '||wp.position_short end,'unit_id',wp.unit_id,'level',wp.level,'given_name',wp.given_name,'position_short',wp.position_short) order by lp.name),'[]') from learning_people lp left join work_profiles wp on wp.person_id=lp.id where lp.active and lp.deleted_at is null and (adm or wp.person_id is not null)));
 end if;
 if op in ('profile','category','unit') then
 if not adm then raise exception 'FORBIDDEN';end if;
 if op='unit' then insert into work_units(name) values(btrim(p->>'name'));
 elsif op='profile' then
 if not exists(select 1 from learning_people where id=(p->>'person_id')::uuid and active and deleted_at is null) then raise exception 'INVALID';end if;
 insert into work_profiles values((p->>'person_id')::uuid,(p->>'unit_id')::uuid,p->>'level',btrim(p->>'given_name'),btrim(p->>'position_short')) on conflict(person_id) do update set unit_id=excluded.unit_id,level=excluded.level,given_name=excluded.given_name,position_short=excluded.position_short;
 else
 if nullif(p->>'id','') is null then insert into work_categories(kind,name,code,color) values(p->>'kind',btrim(p->>'name'),coalesce(p->>'code',''),coalesce(p->>'color','#244D73'));
 else update work_categories set name=btrim(p->>'name'),code=coalesce(p->>'code',''),color=coalesce(p->>'color','#244D73'),active=(p->>'active')::boolean where id=(p->>'id')::uuid;end if;
 end if;return jsonb_build_object('ok',true);
 end if;
 if not adm and pr.person_id is null then raise exception 'PROFILE_REQUIRED';end if;
 if op='list' then
 f:=(p->>'from')::date;u:=(p->>'to')::date;if f is null or u is null or f>u or u-f>1096 then raise exception 'INVALID';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.work_date,q.id),'[]'),count(*) into rows,total from (
 select w.* from work_items w where w.work_date<=u and (w.work_date>=f or (coalesce((p->>'carry')::boolean,false) and w.state<>'done'))
 and (adm or pr.level='command' or (pr.level='manager' and w.unit_id=pr.unit_id) or a=w.owner_id or a=w.lead_id or a=any(w.helpers))
 and (nullif(p->>'unit_id','') is null or w.unit_id=(p->>'unit_id')::uuid)
 order by w.work_date,w.id limit 1001) q;
 if total>1000 then raise exception 'LIMIT';end if;return jsonb_build_object('rows',rows);
 end if;
 if op='create' then
 if length(body)>10000 or jsonb_typeof(coalesce(p->'info','{}'))<>'object' then raise exception 'INVALID';end if;
 if exists(select 1 from jsonb_each(coalesce(p->'info','{}')) where jsonb_typeof(value)<>'string') then raise exception 'INVALID';end if;
 select * into ow from work_profiles where person_id=(p->>'owner_id')::uuid;
 select * into ld from work_profiles where person_id=(p->>'lead_id')::uuid;
 if ow.person_id is null or ld.person_id is null or ld.level not in ('manager','command') then raise exception 'INVALID';end if;
 if not adm and pr.level<>'command' and not(pr.level='manager' and ow.unit_id=pr.unit_id) and ow.person_id<>a then raise exception 'FORBIDDEN';end if;
 if ld.level='manager' and ld.unit_id<>ow.unit_id then raise exception 'INVALID';end if;
 if not exists(select 1 from learning_people where id=ow.person_id and active and deleted_at is null) or not exists(select 1 from learning_people where id=ld.person_id and active and deleted_at is null) then raise exception 'INVALID';end if;
 select coalesce(array_agg(distinct value::uuid),'{}') into hs from jsonb_array_elements_text(coalesce(p->'helpers','[]'));
 if cardinality(hs)>50 or ow.person_id=any(hs) then raise exception 'INVALID';end if;
 foreach hid in array hs loop if not exists(select 1 from work_profiles wp join learning_people lp on lp.id=wp.person_id where wp.person_id=hid and lp.active and lp.deleted_at is null) then raise exception 'INVALID';end if;end loop;
 if not exists(select 1 from work_categories where id=(p->>'field_id')::uuid and kind='field' and active) or (nullif(p->>'category_id','') is not null and not exists(select 1 from work_categories where id=(p->>'category_id')::uuid and kind in ('process','specialty') and active)) then raise exception 'INVALID';end if;
 newstate:=coalesce(p->>'state','planned');if newstate not in ('planned','active','waiting','reported') then raise exception 'INVALID';end if;
 if newstate='reported' and body='' then raise exception 'RESULT_REQUIRED';end if;
 if (p->>'work_date')::date is null then raise exception 'INVALID';end if;
 insert into work_items(title,field_id,category_id,unit_id,owner_id,lead_id,helpers,work_date,due_date,info,state,result,accepted,created_by)
 values(btrim(p->>'title'),(p->>'field_id')::uuid,nullif(p->>'category_id','')::uuid,ow.unit_id,ow.person_id,ld.person_id,hs,(p->>'work_date')::date,nullif(p->>'due_date','')::date,coalesce(p->'info','{}'),newstate,body,a=ld.person_id,a) returning id into tid;
 insert into work_updates(work_id,actor,action,body) values(tid,a,'create','Tạo công việc. '||body);return jsonb_build_object('id',tid);
 end if;
 select * into t from work_items where id=(p->>'id')::uuid for update;
 if t.id is null then raise exception 'NOT_FOUND';end if;
 if not(adm or pr.level='command' or (pr.level='manager' and t.unit_id=pr.unit_id) or a=t.owner_id or a=t.lead_id or a=any(t.helpers)) then raise exception 'FORBIDDEN';end if;
 if op='history' then return jsonb_build_object('updates',(select coalesce(jsonb_agg(x order by created_at,id),'[]') from work_updates x where work_id=t.id));end if;
 if coalesce((p->>'version')::integer,0)<>t.version then raise exception 'CONFLICT';end if;
 if op='accept' then if a<>t.lead_id or t.accepted or t.state='done' then raise exception 'FORBIDDEN';end if;update work_items set accepted=true where id=t.id;body:='Xác nhận chủ trì';
 elsif op='confirm' then if not (a=t.lead_id or adm) or not t.accepted or t.state<>'reported' then raise exception 'FORBIDDEN';end if;update work_items set state='done',completed_at=now() where id=t.id;body:='Xác nhận hoàn thành';
 elsif op='reopen' then if not(a=t.lead_id or adm) or t.state not in ('done','reported') then raise exception 'FORBIDDEN';end if;if body='' then raise exception 'RESULT_REQUIRED';end if;update work_items set state='active',completed_at=null where id=t.id;
 elsif op='report' then
 if t.state='done' or not(a=t.owner_id or a=any(t.helpers)) then raise exception 'FORBIDDEN';end if;
 if body='' or length(body)>10000 then raise exception 'RESULT_REQUIRED';end if;
 if a=t.owner_id then
 newstate:=p->>'state';if newstate is null or newstate not in ('planned','active','waiting','reported') then raise exception 'INVALID';end if;
 update work_items set state=newstate,result=body where id=t.id;
 end if;
 elsif op='deadline' then
 if not(a=t.lead_id or adm) or t.state='done' then raise exception 'FORBIDDEN';end if;
 if body='' then raise exception 'RESULT_REQUIRED';end if;
 body:='Hạn cũ: '||coalesce(t.due_date::text,'chưa xác định')||'; hạn mới: '||coalesce(nullif(p->>'due_date',''),'chưa xác định')||'. Lý do: '||body;
 update work_items set due_date=nullif(p->>'due_date','')::date where id=t.id;
 else raise exception 'INVALID';end if;
 update work_items set version=version+1,updated_at=now() where id=t.id;
 insert into work_updates(work_id,actor,action,body) values(t.id,a,op,body);
 return jsonb_build_object('ok',true);
end;$$;
revoke all on function public.work_plan_action(jsonb) from public,anon,authenticated;
grant execute on function public.work_plan_action(jsonb) to service_role;
commit;
