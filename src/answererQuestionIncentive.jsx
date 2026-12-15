import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase'
import './answererQuestionIncentive.css'

const QUESTION_PAGE_SIZE = 10

const DEMO_BASE_DATA = {
  summary: {
    submission_count: 18,
    hit_question_count: 3,
    total_salt: 28000,
    settled_salt: 15000,
    pending_salt: 13000,
    updated_at: '2026-12-15T08:00:00+08:00',
  },
  questions: [
    {
      question_id: '2083636112195637946',
      title: '如何评价《影之刃零》最新实机演示？',
      url: 'https://www.zhihu.com/question/2083636112195637946',
      submitted_at: '2026-11-08T10:24:00+08:00',
      total_salt: 14000,
      current_view_count: 5620000,
      awards: [
        { milestone: 'hot_list', label: '上热榜', amount: 1000, evidence_date: '2026-11-09', settlement_status: 'paid' },
        { milestone: 'views_500k', label: '30日内 50万浏览', amount: 5000, evidence_date: '2026-11-12', evidence_count: 523400, settlement_status: 'paid' },
        { milestone: 'views_1m', label: '30日内 100万浏览', amount: 1000, evidence_date: '2026-11-17', evidence_count: 1086000, settlement_status: 'paid' },
        { milestone: 'views_2m', label: '30日内 200万浏览', amount: 2000, evidence_date: '2026-11-23', evidence_count: 2169000, settlement_status: 'paid' },
        { milestone: 'views_5m', label: '30日内 500万浏览', amount: 5000, evidence_date: '2026-12-02', evidence_count: 5120000, settlement_status: 'paid' },
      ],
    },
    {
      question_id: '2087703199087301184',
      title: '2026 年最值得期待的国产单机游戏有哪些？',
      url: 'https://www.zhihu.com/question/2087703199087301184',
      submitted_at: '2026-11-21T19:12:00+08:00',
      total_salt: 8000,
      current_view_count: 2390000,
      awards: [
        { milestone: 'hot_list', label: '上热榜', amount: 1000, evidence_date: '2026-11-23', settlement_status: 'paid' },
        { milestone: 'views_500k', label: '30日内 50万浏览', amount: 5000, evidence_date: '2026-11-29', evidence_count: 531000, settlement_status: 'paid' },
        { milestone: 'views_1m', label: '30日内 100万浏览', amount: 1000, evidence_date: '2026-12-07', evidence_count: 1038000, settlement_status: 'paid' },
        { milestone: 'views_2m', label: '30日内 200万浏览', amount: 2000, evidence_date: '2026-12-14', evidence_count: 2140000, settlement_status: 'pending' },
      ],
    },
    {
      question_id: '2089884026635298823',
      title: '《GTA 6》再次延期，对 2026 年的游戏行业意味着什么？',
      url: 'https://www.zhihu.com/question/2089884026635298823',
      submitted_at: '2026-12-01T09:45:00+08:00',
      total_salt: 6000,
      current_view_count: 680000,
      awards: [
        { milestone: 'hot_list', label: '上热榜', amount: 1000, evidence_date: '2026-12-03', settlement_status: 'pending' },
        { milestone: 'views_500k', label: '30日内 50万浏览', amount: 5000, evidence_date: '2026-12-15', evidence_count: 680000, settlement_status: 'pending' },
      ],
    },
  ],
}

const DEMO_EXTRA_TITLES = [
  '《怪物猎人：荒野》后续更新最该改什么？',
  '如何评价《双影奇境》的双人合作设计？',
  '国产游戏出海最容易忽略的问题是什么？',
  '2026 年 Steam 新品节有哪些值得关注的作品？',
  '《文明 7》首发口碑为什么会出现分歧？',
  '如何看待越来越多游戏采用双主角叙事？',
  '《天国：拯救 2》的沉浸感来自哪些设计？',
  '独立游戏怎样平衡创意规模和开发周期？',
  '为什么玩家越来越在意首发优化？',
  '掌机平台会成为国产单机的新增量吗？',
  '游戏订阅制对中小团队是机会还是压力？',
  '开放世界游戏的任务密度多少才合适？',
]

const DEMO_DATA = (() => {
  const questions = [
    ...DEMO_BASE_DATA.questions,
    ...Array.from({ length: 21 }, (_, index) => {
      const settlementStatus = index % 4 === 0 ? 'pending' : 'paid'
      const awards = index % 3 === 0
        ? [
            { milestone: 'hot_list', label: '上热榜', amount: 1000, evidence_date: '2026-12-04', settlement_status: settlementStatus },
            { milestone: 'views_500k', label: '30日内 50万浏览', amount: 5000, evidence_date: '2026-12-10', evidence_count: 542000 + index * 7300, settlement_status: settlementStatus },
          ]
        : index % 3 === 1
          ? [
              { milestone: 'hot_list', label: '上热榜', amount: 1000, evidence_date: '2026-12-05', settlement_status: settlementStatus },
            ]
          : [
              { milestone: 'hot_list', label: '上热榜', amount: 1000, evidence_date: '2026-12-06', settlement_status: settlementStatus },
              { milestone: 'views_500k', label: '30日内 50万浏览', amount: 5000, evidence_date: '2026-12-11', evidence_count: 561000 + index * 5200, settlement_status: settlementStatus },
              { milestone: 'views_1m', label: '30日内 100万浏览', amount: 1000, evidence_date: '2026-12-14', evidence_count: 1120000 + index * 6400, settlement_status: settlementStatus },
            ]
      return {
        question_id: `209900000000000${String(index + 1).padStart(4, '0')}`,
        title: DEMO_EXTRA_TITLES[index] || `本周值得讨论的游戏话题 ${index + 4}`,
        url: `https://www.zhihu.com/question/209900000000000${String(index + 1).padStart(4, '0')}`,
        submitted_at: `2026-12-${String((index % 13) + 1).padStart(2, '0')}T09:30:00+08:00`,
        total_salt: awards.reduce((sum, award) => sum + award.amount, 0),
        current_view_count: 680000 + index * 71300,
        awards,
      }
    }),
  ]
  const totalSalt = questions.reduce((sum, question) => sum + question.total_salt, 0)
  const settledSalt = questions.reduce((sum, question) => (
    sum + question.awards
      .filter((award) => award.settlement_status === 'paid')
      .reduce((subtotal, award) => subtotal + award.amount, 0)
  ), 0)
  return {
    summary: {
      submission_count: 48,
      hit_question_count: questions.length,
      total_salt: totalSalt,
      settled_salt: settledSalt,
      pending_salt: totalSalt - settledSalt,
      updated_at: '2026-12-15T08:00:00+08:00',
    },
    questions,
  }
})()

const EMPTY_DATA = {
  summary: {
    submission_count: 0,
    hit_question_count: 0,
    total_salt: 0,
    settled_salt: 0,
    pending_salt: 0,
    updated_at: null,
  },
  questions: [],
}

const SETTLEMENT_LABELS = {
  paid: '已到账',
  pending: '待结算',
}

function Icon({ name, size = 18, className = '' }) {
  const paths = {
    award: <><circle cx="12" cy="8" r="5"/><path d="m8.5 12.5-1.5 8 5-3 5 3-1.5-8"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    link: <><path d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1"/><path d="M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1.1-1.1"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    refresh: <><path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M6.1 8.1A7 7 0 0 1 18.5 7M17.9 15.9A7 7 0 0 1 5.5 17"/></>,
    shield: <><path d="M12 3 5 6v5c0 4.6 2.9 8 7 10 4.1-2 7-5.4 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></>,
  }
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function normalizeIncentiveQuestionUrl(raw) {
  const value = String(raw || '').trim()
  if (!value) throw new Error('请填写知乎问题链接')
  const sharedLink = value.match(/https?:\/\/(?:www\.)?zhihu\.com\/[^\s]+/i)?.[0] || value
  const candidate = sharedLink.replace(/[),，。；;]+$/, '')
  let parsed
  try {
    parsed = new URL(candidate)
  } catch {
    throw new Error('链接格式不正确，请粘贴知乎问题链接')
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
  if (host !== 'zhihu.com') throw new Error('这里只收知乎站内的问题链接')
  const path = parsed.pathname.replace(/\/+$/, '')
  if (/\/answer\/\d+/i.test(path)) throw new Error('回答链接不会收；请投问题本身，不要带 /answer/')
  const match = path.match(/^\/question\/(\d+)$/i)
  if (!match) throw new Error('只接受知乎问题链接，格式应为 zhihu.com/question/问题编号')
  return `https://www.zhihu.com/question/${match[1]}`
}

function normalizeDashboard(raw) {
  const summary = raw?.summary || {}
  const questions = Array.isArray(raw?.questions) ? raw.questions : []
  return {
    summary: {
      submission_count: Number(summary.submission_count || 0),
      hit_question_count: Number(summary.hit_question_count ?? questions.length),
      total_salt: Number(summary.total_salt || questions.reduce((sum, item) => sum + Number(item.total_salt || 0), 0)),
      settled_salt: Number(summary.settled_salt || 0),
      pending_salt: Number(summary.pending_salt || 0),
      updated_at: summary.updated_at || raw?.updated_at || null,
    },
    questions: questions.map((item) => ({
      ...item,
      awards: Array.isArray(item.awards) ? item.awards : [],
    })),
  }
}

const numberText = (value) => Number(value || 0).toLocaleString('zh-CN')

const dateText = (value, withTime = false) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', withTime
    ? { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Shanghai' }
    : { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'Asia/Shanghai' }).format(date)
}

function buildPagination(currentPage, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1)
  const result = [1]
  if (currentPage > 3) result.push('left-ellipsis')
  for (let page = Math.max(2, currentPage - 1); page <= Math.min(totalPages - 1, currentPage + 1); page++) result.push(page)
  if (currentPage < totalPages - 2) result.push('right-ellipsis')
  result.push(totalPages)
  return result
}

function demoSnapshot() {
  return JSON.parse(JSON.stringify(DEMO_DATA))
}

export default function AnswererQuestionIncentive({ answererId, previewData = null }) {
  const localPreview = previewData || (import.meta.env.DEV && new URLSearchParams(window.location.search).get('incentivePreview') === '1')
  const localPreviewEnabled = Boolean(localPreview)
  const [data, setData] = useState(() => localPreview ? normalizeDashboard(localPreview === true ? demoSnapshot() : previewData) : EMPTY_DATA)
  const [loading, setLoading] = useState(!localPreview)
  const [loadingError, setLoadingError] = useState('')
  const [url, setUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formMessage, setFormMessage] = useState(null)
  const [questionPage, setQuestionPage] = useState(1)
  const [expandedQuestions, setExpandedQuestions] = useState(() => new Set())
  const submittingRef = useRef(false)

  const loadDashboard = useCallback(async () => {
    if (localPreviewEnabled) return
    if (!answererId) {
      setLoading(false)
      setLoadingError('没有找到当前答主信息，请重新登录。')
      return
    }
    setLoading(true)
    setLoadingError('')
    const { data: result, error } = await supabase.rpc('keyflow_answerer_question_incentive_dashboard', {
      p_answerer_id: answererId,
    })
    if (error) {
      setLoadingError(error.message || '问题激励数据加载失败')
      setLoading(false)
      return
    }
    setData(normalizeDashboard(result))
    setLoading(false)
  }, [answererId, localPreviewEnabled])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const summary = data.summary
  const hasHitQuestions = data.questions.length > 0
  const totalQuestionPages = Math.max(1, Math.ceil(data.questions.length / QUESTION_PAGE_SIZE))
  const safeQuestionPage = Math.min(questionPage, totalQuestionPages)
  const pagedQuestions = data.questions.slice(
    (safeQuestionPage - 1) * QUESTION_PAGE_SIZE,
    safeQuestionPage * QUESTION_PAGE_SIZE,
  )
  const questionPageNumbers = buildPagination(safeQuestionPage, totalQuestionPages)
  const totalAwards = useMemo(
    () => data.questions.reduce((sum, question) => sum + question.awards.length, 0),
    [data.questions],
  )

  const toggleQuestion = (questionId) => {
    setExpandedQuestions((current) => {
      const next = new Set(current)
      if (next.has(questionId)) next.delete(questionId)
      else next.add(questionId)
      return next
    })
  }

  const goToQuestionPage = (page) => {
    setQuestionPage(Math.max(1, Math.min(totalQuestionPages, page)))
    setExpandedQuestions(new Set())
  }

  const submitQuestion = async (event) => {
    event.preventDefault()
    if (submittingRef.current) return
    setFormMessage(null)
    let questionUrl
    try {
      questionUrl = normalizeIncentiveQuestionUrl(url)
    } catch (error) {
      setFormMessage({ type: 'error', text: error.message })
      return
    }
    if (data.questions.some((item) => normalizeIncentiveQuestionUrl(item.url) === questionUrl)) {
      setFormMessage({ type: 'error', text: '这道题已经投过，请勿重复投稿' })
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    try {
      if (localPreview) {
        setData((current) => ({
          ...current,
          summary: {
            ...current.summary,
            submission_count: current.summary.submission_count + 1,
            updated_at: new Date().toISOString(),
          },
        }))
      } else {
        const { data: result, error } = await supabase.rpc('keyflow_answerer_submit_question_incentive', {
          p_answerer_id: answererId,
          p_zhihu_url: questionUrl,
        })
        if (error) throw error
        if (result?.duplicate) {
          setFormMessage({ type: 'error', text: result.message || '这道题已经投过，无需重复投稿' })
          return
        }
        await loadDashboard()
      }
      setUrl('')
      setFormMessage({ type: 'success', text: '问题已投稿，标题解析和收益数据会在每日更新后同步。' })
    } catch (error) {
      const message = error?.code === '23505' ? '这道题已经由答主投过，请勿重复投稿' : (error?.message || '投稿失败，请稍后重试')
      setFormMessage({ type: 'error', text: message })
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  return <div className="question-incentive-page">
    {localPreview && <div className="question-incentive-preview-flag" role="status"><span>本地预览</span>当前使用演示数据，不会写入线上</div>}

    <section className="question-incentive-hero">
      <div className="question-incentive-hero-copy">
        <span className="question-incentive-eyebrow">游戏电竞 · 注册会员提问激励</span>
        <h2>好问题，也值得一份收益</h2>
        <p>直接提交知乎问题。你的题一旦上热榜，或在发布后 30 日内达到浏览门槛，就会命中对应收益档；每个档位只发一次。</p>
      </div>
      <div className="question-incentive-daily-note">
        <span className="question-incentive-daily-icon"><Icon name="clock" size={18}/></span>
        <div>
          <strong>每日更新结算</strong>
          <small>{summary.updated_at ? `数据更新于 ${dateText(summary.updated_at, true)}` : '每日同步一次命中档位与收益'}</small>
        </div>
      </div>
    </section>

    {loadingError && <div className="question-incentive-alert error" role="alert"><strong>加载失败</strong><span>{loadingError}</span><button type="button" onClick={loadDashboard}>重试</button></div>}

    <section className="question-incentive-stats" aria-label="问题激励汇总">
      <article>
        <span>已投稿问题</span>
        <strong>{loading ? '—' : numberText(summary.submission_count)}<small>题</small></strong>
        <em>仅统计通过本页提交的知乎问题</em>
      </article>
      <article>
        <span>命中收益档的题目</span>
        <strong>{loading ? '—' : numberText(summary.hit_question_count)}<small>题</small></strong>
        <em>共命中 {numberText(totalAwards)} 个收益档</em>
      </article>
      <article className="question-incentive-stat-total">
        <span>问题累计收益</span>
        <strong>{loading ? '—' : numberText(summary.total_salt)}<small>盐粒</small></strong>
        <em>已到账 {numberText(summary.settled_salt)} · 待结算 {numberText(summary.pending_salt)}</em>
      </article>
    </section>

    <section className="question-incentive-submit-panel">
      <div className="question-incentive-section-head">
        <div>
          <span className="question-incentive-section-index">01</span>
          <div><h3>投一个问题</h3><p>粘贴知乎问题链接即可，标题会自动解析，提交后进入每日核算。</p></div>
        </div>
        <span className="question-incentive-only-badge"><Icon name="shield" size={14}/>只收问题</span>
      </div>
      <form className="question-incentive-form" onSubmit={submitQuestion}>
        <div className="question-incentive-url-field">
          <Icon name="link" size={18}/>
          <input aria-label="知乎问题链接" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="粘贴知乎问题链接，或整段知乎分享文本" disabled={submitting}/>
        </div>
        <button type="submit" className="question-incentive-submit-btn" disabled={submitting}>
          <Icon name={submitting ? 'refresh' : 'plus'} size={16}/>{submitting ? '提交中…' : '提交问题'}
        </button>
      </form>
      <div className="question-incentive-form-foot">
        <span><Icon name="check" size={14}/>粘贴链接后自动解析标题，仅接受 <code>/question/问题编号</code></span>
        <span>回答链接、专栏文章链接及带 <code>/answer/</code> 的链接不会通过</span>
      </div>
      {formMessage && <div className={`question-incentive-message ${formMessage.type}`} role={formMessage.type === 'error' ? 'alert' : 'status'}>{formMessage.text}</div>}
    </section>

    <section className="question-incentive-hits">
      <div className="question-incentive-section-head">
        <div>
          <span className="question-incentive-section-index">02</span>
          <div><h3>已命中收益档的问题</h3><p>每一档独立展示；同一道题命中多个档位时，收益会按题累计。</p></div>
        </div>
        <div className="question-incentive-rule-chips" aria-label="收益档位">
          <span>热榜 <b>1,000</b></span>
          <span>50万 <b>5,000</b></span>
          <span>100万 <b>1,000</b></span>
          <span>200万 <b>2,000</b></span>
          <span>500万 <b>5,000</b></span>
        </div>
      </div>

      {loading ? <div className="question-incentive-empty"><span className="question-incentive-spinner"/><strong>正在加载问题激励数据…</strong></div> : hasHitQuestions ? <>
        <div className="question-incentive-table-wrap">
          <table className="question-incentive-table">
            <thead>
              <tr>
                <th className="question-incentive-col-toggle"><span className="question-incentive-sr-only">展开明细</span></th>
                <th>问题</th>
                <th className="question-incentive-col-hit">命中档位</th>
                <th className="question-incentive-col-views">当前浏览</th>
                <th className="question-incentive-col-earned">累计收益</th>
                <th className="question-incentive-col-status">结算状态</th>
              </tr>
            </thead>
            <tbody>
              {pagedQuestions.map((question, index) => {
                const expanded = expandedQuestions.has(question.question_id)
                const allPaid = question.awards.length > 0 && question.awards.every((award) => award.settlement_status === 'paid')
                const highestAward = question.awards[question.awards.length - 1]
                return <Fragment key={question.question_id}>
                  <tr className={`question-incentive-main-row${expanded ? ' expanded' : ''}`}>
                    <td className="question-incentive-col-toggle">
                      <button type="button" className="question-incentive-expand" aria-label={`${expanded ? '收起' : '展开'} ${question.title} 的收益明细`} aria-expanded={expanded} onClick={() => toggleQuestion(question.question_id)}>
                        <Icon name="chevron" size={15}/>
                      </button>
                    </td>
                    <td>
                      <div className="question-incentive-table-title">
                        <span>{String((safeQuestionPage - 1) * QUESTION_PAGE_SIZE + index + 1).padStart(2, '0')}</span>
                        <div>
                          <a href={question.url} target="_blank" rel="noreferrer">{question.title}<Icon name="link" size={13}/></a>
                          <small>投稿于 {dateText(question.submitted_at)}</small>
                        </div>
                      </div>
                    </td>
                    <td className="question-incentive-col-hit">
                      <strong>{question.awards.length} 档</strong>
                      {highestAward && <small>最高：{highestAward.label}</small>}
                    </td>
                    <td className="question-incentive-col-views">{Number(question.current_view_count) > 0 ? numberText(question.current_view_count) : '—'}</td>
                    <td className="question-incentive-col-earned"><strong>+{numberText(question.total_salt)}</strong><small>盐粒</small></td>
                    <td className="question-incentive-col-status"><span className={`question-incentive-status-pill ${allPaid ? 'paid' : 'pending'}`}>{allPaid ? '已到账' : '待结算'}</span></td>
                  </tr>
                  {expanded && <>
                    <tr className="question-incentive-detail-head-row">
                      <td/>
                      <td>收益档位</td>
                      <td>达成依据</td>
                      <td className="question-incentive-col-views">达成时间</td>
                      <td className="question-incentive-col-earned">收益</td>
                      <td className="question-incentive-col-status">状态</td>
                    </tr>
                    {question.awards.map((award) => {
                      const paid = award.settlement_status === 'paid'
                      return <tr className="question-incentive-detail-row" key={`${question.question_id}-${award.milestone}`}>
                        <td><span className={`question-incentive-detail-mark${paid ? '' : ' pending'}`}><Icon name="check" size={12}/></span></td>
                        <td><strong>{award.label}</strong></td>
                        <td title={award.evidence_count != null ? `当时 ${numberText(award.evidence_count)} 浏览` : '进入知乎热榜'}>{award.evidence_count != null ? `当时 ${numberText(award.evidence_count)} 浏览` : '进入知乎热榜'}</td>
                        <td className="question-incentive-col-views">{award.evidence_date ? dateText(award.evidence_date) : '—'}</td>
                        <td className="question-incentive-col-earned"><b>+{numberText(award.amount)} 盐粒</b></td>
                        <td className="question-incentive-col-status"><span className={`question-incentive-status-pill ${paid ? 'paid' : 'pending'}`}>{SETTLEMENT_LABELS[award.settlement_status] || '待结算'}</span></td>
                      </tr>
                    })}
                  </>}
                </Fragment>
              })}
            </tbody>
          </table>
        </div>
        <div className="question-incentive-pagination">
          <span>共 {numberText(data.questions.length)} 题 · 每页 {QUESTION_PAGE_SIZE} 题 · 第 {safeQuestionPage}/{totalQuestionPages} 页</span>
          <div>
            <button type="button" aria-label="上一页" disabled={safeQuestionPage <= 1} onClick={() => goToQuestionPage(safeQuestionPage - 1)}><Icon name="chevron" size={14} className="previous"/></button>
            {questionPageNumbers.map((page) => typeof page === 'number'
              ? <button type="button" key={page} className={page === safeQuestionPage ? 'active' : ''} aria-current={page === safeQuestionPage ? 'page' : undefined} onClick={() => goToQuestionPage(page)}>{page}</button>
              : <span key={page}>…</span>)}
            <button type="button" aria-label="下一页" disabled={safeQuestionPage >= totalQuestionPages} onClick={() => goToQuestionPage(safeQuestionPage + 1)}><Icon name="chevron" size={14}/></button>
          </div>
        </div>
      </> : <div className="question-incentive-empty">
        <span className="question-incentive-empty-icon"><Icon name="award" size={24}/></span>
        <strong>暂时还没有命中收益档的问题</strong>
        <p>新投稿不会立刻出现在这里。每日更新后，一旦上热榜或达到 30 日内浏览门槛，就会展示命中档位与对应收益。</p>
      </div>}
    </section>

    <section className="question-incentive-settlement-note">
      <span><Icon name="clock" size={18}/></span>
      <div>
        <strong>关于每日更新结算</strong>
        <p>投稿数会实时增加，命中档位与收益数据每天更新一次。页面展示的是最新核算结果，已到账与待结算会分开标明；实际发放以最终结算结果为准。</p>
      </div>
    </section>
  </div>
}
