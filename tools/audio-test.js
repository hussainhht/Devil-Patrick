import { AudioEngine, SOUND_NAMES, synthesize } from '../src/audio/AudioEngine.js';

const engine = new AudioEngine();
Object.assign(window, { engine, SOUND_NAMES, synthesize });
const byId = (id) => document.getElementById(id);

async function enable() {
  await engine.init();
  byId('init').textContent = engine.ready ? 'Audio enabled' : 'Retry audio';
}

byId('init').addEventListener('click', enable);
for (const name of SOUND_NAMES) {
  const button = document.createElement('button');
  button.textContent = name;
  button.onclick = async () => {
    await enable();
    engine.play(name);
  };
  byId('sounds').append(button);
}

byId('track').onchange = async (event) => {
  await enable();
  engine.playMusic(event.target.value || null);
};
byId('mood').onchange = (event) => engine.setMusicMood(event.target.value);
byId('bed').onchange = async (event) => {
  await enable();
  if (event.target.checked) engine.startAmbience();
  else engine.stopAmbience();
};
byId('mute').onchange = (event) => engine.setMuted(event.target.checked);
byId('pause').onchange = (event) => engine.setPaused(event.target.checked);

function status() {
  byId('info').textContent = JSON.stringify(engine.getDebugInfo(), null, 2);
}
status();
setInterval(status, 200);
window.__READY__ = true;
