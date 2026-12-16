import { createRoot } from 'react-dom/client'
import './dailySubmissionSimplify.css'

const LABEL = '问题激励'
const TAB_KEY = 'question-incentive'

const state = {
  button: null,
  host: null,
  root: null,
  panel: null,
  panelDisplay: '',
  underlyingButton: null,
  opening: false,
}

function answererSession() {
  try {
    const session = JSON.parse(localStorage.getItem('keyflow_answerer_session') || 'null')
    return session?.id ? session : null
  } catch {
    return null
  }
}

function setTabQuery(active) {
  try {
    const url = new URL(window.location.href)
    if (active) url.searchParams.set('tab', TAB_KEY)
    else if (url.searchParams.get('tab') === TAB_KEY) url.searchParams.delete('tab')
    window.history.replaceState(window.history.state, '', url)
  } catch {}
}

function closePage() {
  state.root?.unmount()
  state.root = null
  state.host?.remove()
  state.host = null
  if (state.panel) state.panel.style.display = state.panelDisplay
  state.panel = null
  state.button?.classList.remove('active')
  state.button?.setAttribute('aria-selected', 'false')
  if (state.underlyingButton?.isConnected) {
    state.underlyingButton.classList.add('active')
    state.underlyingButton.setAttribute('aria-selected', 'true')
  }
  state.underlyingButton = null
}

async function openPage() {
  const session = answererSession()
  const content = document.querySelector('.answerer-dashboard-content')
  if (!session || !content || state.host || state.opening) return
  state.opening = true
  try {
    const { default: AnswererQuestionIncentive } = await import('./answererQuestionIncentive.jsx')
    state.panel = content.querySelector(':scope > .answerer-dashboard-tabpanel')
    state.underlyingButton = document.querySelector('.answerer-dashboard-tabs .answerer-dashboard-tab.active:not([data-question-incentive-entry="1"])')
    for (const tab of document.querySelectorAll('.answerer-dashboard-tabs .answerer-dashboard-tab')) {
      tab.classList.remove('active')
      tab.setAttribute('aria-selected', 'false')
    }
    if (state.panel) {
      state.panelDisplay = state.panel.style.display
      state.panel.style.display = 'none'
    }
    state.host = document.createElement('div')
    state.host.className = 'question-incentive-dashboard-host'
    content.appendChild(state.host)
    state.root = createRoot(state.host)
    // 本地开发默认使用演示数据；加 incentiveLive=1 才走真实 RPC，方便先确认交互再上线接数。
    const localPreview = import.meta.env.DEV && new URLSearchParams(window.location.search).get('incentiveLive') !== '1'
    state.root.render(<AnswererQuestionIncentive answererId={session.id} previewData={localPreview ? true : null}/>)
    state.button?.classList.add('active')
    state.button?.setAttribute('aria-selected', 'true')
    document.querySelector('.answerer-dashboard-sidebar.open')?.classList.remove('open')
    document.querySelector('.dashboard-sidebar-backdrop.visible')?.classList.remove('visible')
    setTabQuery(true)
  } catch (error) {
    if (state.panel) state.panel.style.display = state.panelDisplay
    state.panel = null
    state.host?.remove()
    state.host = null
    console.error('[answerer-question-incentive]', error)
  } finally {
    state.opening = false
  }
}

function addEntry() {
  const tabs = document.querySelector('.answerer-dashboard-tabs')
  if (!tabs || !answererSession()) return
  const existing = [...tabs.querySelectorAll('.answerer-dashboard-tab')]
    .find((node) => node.dataset.questionIncentiveEntry === '1' || node.textContent.includes(LABEL))
  if (existing) {
    state.button = existing
    return
  }
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('role', 'tab')
  button.setAttribute('aria-selected', 'false')
  button.className = 'answerer-dashboard-tab'
  button.dataset.questionIncentiveEntry = '1'
  button.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="5"/><path d="m8.5 12.5-1.5 8 5-3 5 3-1.5-8"/></svg><span class="answerer-dashboard-tab-label">问题激励</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'
  const firstTab = tabs.querySelector('.answerer-dashboard-tab')
  if (firstTab) firstTab.insertAdjacentElement('afterend', button)
  else tabs.appendChild(button)
  state.button = button
  if (new URLSearchParams(window.location.search).get('tab') === TAB_KEY) openPage()
}

function simplifyDailySubmissionForm() {
  const form = document.querySelector('.dashboard-daily-form .daily-question-form')
  if (!form) return
  const linkRow = form.querySelector('.daily-question-form-row')
  const tooltip = form.closest('.dashboard-daily-form')?.querySelector('.daily-submission-tooltip')
  form.classList.add('is-link-paste-only')
  if (linkRow) linkRow.hidden = true
  if (tooltip && !tooltip.textContent.includes('请直接粘贴作品链接或整段知乎分享文本')) {
    const base = tooltip.textContent.split('下方两种填写格式')[0].trim()
    tooltip.textContent = `${base}请直接粘贴作品链接或整段知乎分享文本，支持一次多填。`
  }
  if (form.querySelector('.daily-submission-auto-parse-note')) return
  const note = document.createElement('p')
  note.className = 'daily-submission-auto-parse-note'
  note.textContent = '请填写作品链接，系统会自动解析，可多填。'
  if (linkRow) linkRow.insertAdjacentElement('afterend', note)
  else form.prepend(note)
}

function prepareBareZhihuLinksPaste(event) {
  const textarea = event.target instanceof HTMLTextAreaElement
    && event.target.closest('.daily-question-form')
    ? event.target
    : null
  // 主包和独立 loader 可能同时加载；同一粘贴事件只能写入一次。
  if (!textarea || !event.clipboardData || event.defaultPrevented) return
  const pasted = event.clipboardData.getData('text/plain')
  const prepared = pasted.replace(
    /^(\s*)(https?:\/\/(?:www\.)?zhihu\.com\/\S+)(\s*)$/gm,
    (_, before, url, after) => `${before}知乎\n${url}${after}`,
  )
  if (prepared === pasted) return
  event.preventDefault()
  textarea.setRangeText(prepared, textarea.selectionStart, textarea.selectionEnd, 'end')
  textarea.dispatchEvent(new Event('input', { bubbles: true }))
}

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null
  if (!target) return
  if (target.closest('[data-question-incentive-entry="1"]')) {
    event.preventDefault()
    event.stopImmediatePropagation()
    openPage()
    return
  }
  if (target.closest('.answerer-dashboard-tabs .answerer-dashboard-tab')) {
    closePage()
  }
}, true)

document.addEventListener('paste', prepareBareZhihuLinksPaste, true)

export function installAnswererQuestionIncentiveEntry() {
  const observer = new MutationObserver(() => {
    addEntry()
    simplifyDailySubmissionForm()
  })
  observer.observe(document.documentElement, { childList: true, subtree: true })
  addEntry()
  simplifyDailySubmissionForm()
}
