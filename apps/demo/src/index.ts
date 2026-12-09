import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import '@fontsource/ibm-plex-mono/latin-400.css';
import './styles.css';
import { App } from './workbench.js';

createRoot(document.getElementById('root')!).render(createElement(App));
