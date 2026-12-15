import { createRoot } from 'react-dom/client'
import './index.css'
import './App.css'
import AnswererQuestionIncentive from './answererQuestionIncentive.jsx'

createRoot(document.getElementById('root')).render(
  <main className="question-incentive-preview-shell">
    <AnswererQuestionIncentive previewData/>
  </main>,
)
