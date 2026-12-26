import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

async function bootstrap() {
  try {
    const { Amplify } = await import('aws-amplify')
    const response = await fetch('/amplify_outputs.json')
    if (response.ok) {
      const outputs = await response.json()
      Amplify.configure(outputs)
    }
  } catch {
    console.info('Amplify not configured. Run: npx ampx sandbox, then copy amplify_outputs.json to public/')
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}

bootstrap()
