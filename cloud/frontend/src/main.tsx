import '@fontsource-variable/inter/index.css';
import { loader } from '@monaco-editor/react';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

loader.config({ paths: { vs: '/vs' } });
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
