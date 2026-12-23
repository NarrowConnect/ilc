import '@fontsource-variable/archivo/wdth.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './tokens.css';
import { SessionProvider } from './session';
import { ToastProvider } from './ui';
import { HintProvider } from './ui/Hint';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <HintProvider>
        <SessionProvider>
          <App />
        </SessionProvider>
      </HintProvider>
    </ToastProvider>
  </StrictMode>,
);
