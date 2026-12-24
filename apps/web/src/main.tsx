import '@fontsource-variable/archivo/wdth.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { keepFresh } from './fresh';
import './tokens.css';
import { SessionProvider } from './session';
import { ToastProvider } from './ui';
import { Crash } from './ui/Crash';
import { HintProvider } from './ui/Hint';

keepFresh();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crash>
      <ToastProvider>
        <HintProvider>
          <SessionProvider>
            <App />
          </SessionProvider>
        </HintProvider>
      </ToastProvider>
    </Crash>
  </StrictMode>,
);
