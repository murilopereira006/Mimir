import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/departure-mono/400.css';
import '@mimir/ui/styles.css';
import './app.css';
import { registerSW } from 'virtual:pwa-register';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { isNative } from './platform/index.ts';

let applyUpdate: (() => void) | null = null;
let notify: (() => void) | null = null;
if (!isNative) {
  const update = registerSW({
    onNeedRefresh() {
      applyUpdate = () => void update(true);
      notify?.();
    },
  });
}

const root = document.getElementById('root');
if (!root) throw new Error('No root element');
createRoot(root).render(
  <StrictMode>
    <App
      updates={{
        subscribe(onChange) {
          notify = onChange;
          return () => {
            notify = null;
          };
        },
        get: () => applyUpdate,
      }}
    />
  </StrictMode>,
);
