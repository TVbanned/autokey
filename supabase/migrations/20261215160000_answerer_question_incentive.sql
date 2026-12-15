-- 答主看板「问题激励」：问题投稿、每日快照核算与到账状态。
--
-- 页面展示不依赖月报是否已经生成：
--   · 命中档位直接从每日同步的问题统计与 30 日浏览快照计算；
--   · 只有同一作者、同一问题、同一档位已经匹配到星瀚“已付款”月报时才算已到账；
--   · 其余命中档位统一显示待结算，避免月报锁定后新命中的档位从页面消失。

begin;

create or replace function public.keyflow_answerer_submit_question_incentive(
  p_answerer_id uuid,
  p_zhihu_url text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text := trim(coalesce(p_zhihu_url, ''));
  v_question_id text;
  v_question public.keyflow_daily_questions%rowtype;
begin
  if not exists (select 1 from public.keyflow_answerers where id = p_answerer_id) then
    raise exception '答主不存在';
  end if;

  v_url := split_part(v_url, '?', 1);
  v_url := regexp_replace(v_url, '/+$', '');
  if v_url !~* '^https?://(www\.)?zhihu\.com/question/[0-9]+$' then
    raise exception '只接受知乎问题链接，格式应为 zhihu.com/question/问题编号';
  end if;
  v_question_id := substring(v_url from '/question/([0-9]+)$');
  v_url := 'https://www.zhihu.com/question/' || v_question_id;

  select * into v_question
  from public.keyflow_daily_questions
  where zhihu_url = v_url
    and content_type = 'question'
  for update;

  if v_question.id is not null then
    if v_question.answerer_id is not null and v_question.answerer_id <> p_answerer_id then
      raise exception using
        errcode = '23505',
        message = '这道题已经由其他答主提交，不能重复投稿';
    end if;
    if v_question.answerer_id = p_answerer_id then
      return jsonb_build_object(
        'ok', true,
        'duplicate', true,
        'question_id', v_question_id,
        'zhihu_url', v_url,
        'message', '这道题已经投过，无需重复投稿'
      );
    end if;

    update public.keyflow_daily_questions
    set answerer_id = p_answerer_id,
        processed = false,
        processed_at = null,
        updated_at = now()
    where id = v_question.id
    returning * into v_question;
  else
    insert into public.keyflow_daily_questions (
      title,
      zhihu_url,
      content_type,
      answerer_id
    ) values (
      '知乎问题 ' || v_question_id,
      v_url,
      'question',
      p_answerer_id
    )
    returning * into v_question;
  end if;

  return jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'question_id', v_question_id,
    'zhihu_url', v_url,
    'message', '问题已投稿，标题和收益数据会随每日更新同步'
  );
end;
$$;

create or replace function public.keyflow_answerer_question_incentive_dashboard(
  p_answerer_id uuid
) returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not exists (select 1 from public.keyflow_answerers where id = p_answerer_id) then
    raise exception '答主不存在';
  end if;

  with question_rows as (
    select
      public.keyflow_extract_zhihu_question_id(q.zhihu_url) as question_id,
      q.zhihu_url,
      q.title,
      q.answerer_id,
      q.created_at,
      q.updated_at
    from public.keyflow_daily_questions q
    where q.content_type = 'question'
      and q.answerer_id is not null
      and public.keyflow_extract_zhihu_question_id(q.zhihu_url) is not null
  ), owned as (
    select distinct on (question_id)
      question_id,
      zhihu_url,
      title,
      answerer_id,
      updated_at
    from question_rows
    order by question_id, updated_at desc, created_at desc
  ), registered as (
    select
      o.question_id,
      public.keyflow_normalize_zhihu_url(o.zhihu_url) as zhihu_url,
      coalesce(nullif(s.question_title, ''), o.title, '') as question_title,
      o.answerer_id,
      submitted.submitted_at,
      s.published_at,
      s.ever_on_hot_list,
      s.fetched_at
    from owned o
    join public.keyflow_answerers a
      on a.id = o.answerer_id
     and a.zhihu_member_id is not null
    join public.keyflow_zhihu_question_stats s
      on s.zhihu_url = public.keyflow_normalize_zhihu_url(o.zhihu_url)
    join lateral (
      select min(q2.created_at) as submitted_at
      from public.keyflow_daily_questions q2
      where public.keyflow_extract_zhihu_question_id(q2.zhihu_url) = o.question_id
        and q2.content_type = 'question'
        and q2.answerer_id = o.answerer_id
    ) submitted on true
    where o.answerer_id = p_answerer_id
      and s.game_domain = true
      and s.published_at is not null
      and s.published_at >= '2026-11-01 00:00:00+08'::timestamptz
  ), hot_candidates as (
    select
      r.question_id,
      r.zhihu_url,
      r.question_title,
      r.answerer_id,
      r.submitted_at,
      'hot_list'::text as milestone,
      '上热榜'::text as label,
      1 as milestone_order,
      1000 as amount,
      coalesce(
        (
          select o.observed_on
          from public.keyflow_question_reward_snapshots o
          where o.question_id = r.question_id
            and o.ever_on_hot_list = true
          order by o.observed_on
          limit 1
        ),
        (r.fetched_at at time zone 'Asia/Shanghai')::date
      ) as evidence_date,
      (
        select o.view_count
        from public.keyflow_question_reward_snapshots o
        where o.question_id = r.question_id
          and o.ever_on_hot_list = true
        order by o.observed_on
        limit 1
      ) as evidence_count
    from registered r
    where r.ever_on_hot_list = true
  ), thresholds (
    milestone,
    label,
    milestone_order,
    min_views,
    amount
  ) as (
    values
      ('views_500k', '30日内 50万浏览', 2, 500000::bigint, 5000),
      ('views_1m', '30日内 100万浏览', 3, 1000000::bigint, 1000),
      ('views_2m', '30日内 200万浏览', 4, 2000000::bigint, 2000),
      ('views_5m', '30日内 500万浏览', 5, 5000000::bigint, 5000)
  ), traffic_candidates as (
    select distinct on (r.question_id, t.milestone)
      r.question_id,
      r.zhihu_url,
      r.question_title,
      r.answerer_id,
      r.submitted_at,
      t.milestone,
      t.label,
      t.milestone_order,
      t.amount,
      o.observed_on as evidence_date,
      o.view_count as evidence_count
    from registered r
    cross join thresholds t
    join public.keyflow_question_reward_snapshots o
      on o.question_id = r.question_id
     and o.observed_on between (r.published_at at time zone 'Asia/Shanghai')::date
                          and (r.published_at at time zone 'Asia/Shanghai')::date + 30
     and o.view_count >= t.min_views
    order by r.question_id, t.milestone, o.observed_on
  ), candidates as (
    select * from hot_candidates
    union all
    select * from traffic_candidates
  ), settled_candidates as (
    select
      c.*,
      case when r.payment_status = 'paid' then 'paid' else 'pending' end as settlement_status
    from candidates c
    left join public.keyflow_question_reward_awards a
      on a.question_id = c.question_id
     and a.milestone = c.milestone
     and a.answerer_id = c.answerer_id
    left join public.keyflow_question_reward_reports r
      on r.id = a.report_id
  ), latest_views as (
    select distinct on (question_id)
      question_id,
      view_count
    from public.keyflow_question_reward_snapshots
    order by question_id, observed_on desc
  ), question_results as (
    select
      c.question_id,
      max(c.question_title) as title,
      max(c.zhihu_url) as url,
      min(c.submitted_at) as submitted_at,
      sum(c.amount)::bigint as total_salt,
      coalesce(max(v.view_count), 0)::bigint as current_view_count,
      jsonb_agg(
        jsonb_build_object(
          'milestone', c.milestone,
          'label', c.label,
          'amount', c.amount,
          'evidence_date', c.evidence_date,
          'evidence_count', c.evidence_count,
          'settlement_status', c.settlement_status
        )
        order by c.evidence_date, c.milestone_order
      ) as awards
    from settled_candidates c
    left join latest_views v on v.question_id = c.question_id
    group by c.question_id
  )
  select jsonb_build_object(
    'summary', jsonb_build_object(
      'submission_count', (
        select count(*)
        from public.keyflow_daily_questions q
        where q.answerer_id = p_answerer_id
          and q.content_type = 'question'
      ),
      'hit_question_count', (select count(*) from question_results),
      'total_salt', coalesce((select sum(total_salt) from question_results), 0),
      'settled_salt', coalesce((
        select sum(amount)
        from settled_candidates
        where settlement_status = 'paid'
      ), 0),
      'pending_salt', coalesce((
        select sum(amount)
        from settled_candidates
        where settlement_status <> 'paid'
      ), 0),
      'updated_at', coalesce(
        (select max(synced_at) from public.keyflow_question_reward_snapshots),
        now()
      )
    ),
    'questions', coalesce((
      select jsonb_agg(to_jsonb(q) order by q.total_salt desc, q.question_id)
      from question_results q
    ), '[]'::jsonb)
  )
  into v_result;

  return v_result;
end;
$$;

revoke all on function public.keyflow_answerer_submit_question_incentive(uuid, text) from public;
revoke all on function public.keyflow_answerer_question_incentive_dashboard(uuid) from public;
grant execute on function public.keyflow_answerer_submit_question_incentive(uuid, text) to anon, authenticated;
grant execute on function public.keyflow_answerer_question_incentive_dashboard(uuid) to anon, authenticated;

comment on function public.keyflow_answerer_submit_question_incentive(uuid, text) is
  '答主看板问题激励投稿；只接收标准知乎问题链接，保留已有投稿归属并禁止重复认领';
comment on function public.keyflow_answerer_question_incentive_dashboard(uuid) is
  '答主看板问题激励页数据；按实时快照核算命中档位，并按已付款月报标记到账状态';

notify pgrst, 'reload schema';
commit;
