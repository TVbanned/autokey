import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import AnswererQuestionIncentive from './answererQuestionIncentive.jsx'

export function mount(container, answererId) {
  const root = createRoot(container)
  root.render(<StrictMode><AnswererQuestionIncentive answererId={answererId}/></StrictMode>)
  return {
    unmount() {
      root.unmount()
      container.remove()
    },
  }
}
