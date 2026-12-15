import { cleanZhihuAnswerUrl } from './zhihuUrl.js'

// 从同一单元格中提取多个独立 URL。知乎分享文本里偶尔会把两条作品链接用
// “、”“，”或换行连在一起，不能先清空分隔符再当成单个 URL 解析。
export const extractWorkUrlCandidates = (value) => {
  const text = String(value ?? '').trim()
  if (!text) return []
  const matches = text.match(/https?:\/\/[^\s<>"'，。；、,!?！？]+/gi) || []
  const candidates = matches
    .map((item) => cleanZhihuAnswerUrl(item.replace(/[.,;:!?]+$/, '')))
    .filter(Boolean)
  return [...new Set(candidates)]
}

// 导出只写公开可访问的规范内容地址。回答短链需先经知乎接口补齐问题 ID；
// 专栏和想法使用知乎公开的固定路径，不把业务 ID 拼成站内链接。
export const canonicalPublicWorkUrl = (value) => {
  const clean = cleanZhihuAnswerUrl(value)
  if (!clean) return ''
  try {
    const parsed = new URL(clean)
    if (!['http:', 'https:'].includes(parsed.protocol)) return ''
    let hostname = parsed.hostname.toLowerCase()
    if (hostname === 'zhihu.com') hostname = 'www.zhihu.com'
    const pathname = parsed.pathname.replace(/\/+$/, '')
    if (hostname === 'www.zhihu.com') {
      if (/^\/question\/\d+\/answer\/\d+$/.test(pathname)) return `https://www.zhihu.com${pathname}`
      if (/^\/pin\/\d+$/.test(pathname)) return `https://www.zhihu.com${pathname}`
    }
    if (hostname === 'zhuanlan.zhihu.com' && /^\/p\/\d+$/.test(pathname)) {
      return `https://zhuanlan.zhihu.com${pathname}`
    }
  } catch {
    return ''
  }
  return ''
}
