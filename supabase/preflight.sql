-- Read-only inventory. A missing column or policy needs review before applying migrations.
select table_name,string_agg(column_name,', ' order by ordinal_position) as columns
from information_schema.columns where table_schema='public'
and table_name in ('roadmap_documents','roadmap_resources','generation_jobs','atlas_memories','quiz_attempts','study_items','task_xp_receipts','study_credit_clock','xp_events','daily_tasks')
group by table_name order by table_name;
select tablename,policyname,roles,cmd,qual,with_check from pg_policies
where schemaname='public' and tablename in ('study_items','atlas_memories','quiz_attempts','roadmap_documents','roadmap_resources','generation_jobs')
or schemaname='storage' and tablename='objects' and policyname ilike '%roadmap%';
select id,public,file_size_limit,allowed_mime_types from storage.buckets where id='roadmap-pdfs';
select proname,pg_get_function_arguments(oid),prosecdef from pg_proc
where pronamespace='public'::regnamespace and proname in ('award_xp','touch_updated_at','claim_roadmap_generation_job','credit_completed_task','credit_study_time');
