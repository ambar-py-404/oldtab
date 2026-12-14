import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import '@fontsource/ibm-plex-mono/latin-400.css';
import './styles.css';
import { installInk } from './motion.js';
import { App } from './workbench.js';

const root = document.getElementById('root')!;
installInk(root);
createRoot(root).render(createElement(App));
