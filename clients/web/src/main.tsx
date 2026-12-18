// SPDX-License-Identifier: GPL-3.0-or-later

// FR-018: the default fonts are bundled, so they are cached with the app and work offline.
import '@fontsource-variable/manrope';
import '@fontsource-variable/source-code-pro';
import './styles/tokens.css';
import './styles/global.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';

import { App } from './app/App.js';
import { applyAppearance, loadAppearance } from './lib/appearance.js';

// Before the first render, so a saved light theme never flashes dark (FR-017).
void applyAppearance(loadAppearance());

const root = document.getElementById('root');
if (root === null) throw new Error('index.html has no #root element.');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline support (PRD §6.4). With `autoUpdate`, a new release's service worker takes over
// as soon as it installs and the page reloads into it, so nobody stays on a stale copy.
registerSW({ immediate: true });
