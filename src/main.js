// Entry point: fonts, game construction, UI, main loop.
import '@fontsource/luckiest-guy/400.css';
import '@fontsource/fredoka/400.css';
import '@fontsource/fredoka/600.css';
import { Game } from './core/Game.js';
import { UI } from './ui/UI.js';

async function boot() {
  const canvas = document.getElementById('game-canvas');
  const uiRoot = document.getElementById('ui-root');
  // make sure canvas text (comic bursts, signs) uses the cartoon font
  try { await Promise.race([document.fonts.load('40px "Luckiest Guy"'), new Promise((r) => setTimeout(r, 1500))]); } catch { /* ignore */ }
  let game;
  try {
    game = new Game(canvas);
  } catch (err) {
    console.error(err);
    uiRoot.innerHTML = `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#123;color:#fff;font:18px sans-serif;padding:24px;text-align:center">Coral Row Rumble could not start: ${String(err.message || err)}<br>WebGL 2 is required.</div>`;
    return;
  }
  const ui = new UI(uiRoot, game);
  ui.show('menu');
  game.state = 'menu';
  game.run();
  window.__BOOT_MS__ = performance.now();
}

boot();
