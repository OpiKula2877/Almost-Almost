import '@fontsource/jersey-10/latin-400.css';
import '@fontsource/pixelify-sans/latin-600.css';
import './styles.css';
import { App } from './ui/app';

// The canvas can only use the font once it is loaded.
void Promise.race([
  document.fonts.load('16px "Jersey 10"'),
  new Promise((ok) => setTimeout(ok, 2500)),
]).finally(() => new App(document.getElementById('app')!));
