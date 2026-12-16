import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = fileURLToPath(new URL('..', import.meta.url))
const sources = [
  'src/answererQuestionIncentiveEntry.jsx',
  'answerer-question-incentive-loader.js',
]

function readPasteHandler(source) {
  const start = source.indexOf('function prepareBareZhihuLinksPaste')
  const lineStart = source.lastIndexOf('\n', start) + 1
  const indent = source.slice(lineStart, start).match(/^\s*/)[0]
  const end = source.indexOf(`\n${indent}}`, start)
  assert.ok(start >= 0 && end > start, '未找到粘贴处理器')
  return source.slice(start, end + indent.length + 2)
}

class FakeEvent {
  constructor(text) {
    this.defaultPrevented = false
    this.clipboardData = { getData: () => text }
    this.target = new FakeTextarea()
  }

  preventDefault() {
    this.defaultPrevented = true
  }
}

class FakeTextarea {
  constructor() {
    this.value = ''
    this.selectionStart = 0
    this.selectionEnd = 0
  }

  closest() {
    return this
  }

  setRangeText(text, start, end, selectionMode) {
    this.value = this.value.slice(0, start) + text + this.value.slice(end)
    if (selectionMode === 'end') {
      this.selectionStart = start + text.length
      this.selectionEnd = this.selectionStart
    }
  }

  dispatchEvent() {}
}

const clipboardText = '测试标题 - 知乎\nhttps://www.zhihu.com/question/123/answer/456'
const expected = '测试标题 - 知乎\n知乎\nhttps://www.zhihu.com/question/123/answer/456'
const context = {
  Event: class {},
  HTMLTextAreaElement: FakeTextarea,
}
const handlers = await Promise.all(sources.map(async (file) => {
  const source = await readFile(path.join(root, file), 'utf8')
  return vm.runInNewContext(`(${readPasteHandler(source)})`, context)
}))

const event = new FakeEvent(clipboardText)
for (const handler of handlers) handler(event)

assert.equal(event.target.value, expected)
console.log('PASS: 重复加载的粘贴处理器只写入一次')
