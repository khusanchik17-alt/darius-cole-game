// HUD helpers: loading progress, error banner, clock and quality switch.

export function createUI({ onQuality }) {
  const el = (id) => document.getElementById(id);
  const loading = el('loading');
  const loadingBar = el('loading-bar');
  const loadingText = el('loading-text');
  const errorBox = el('error');
  const errorText = el('error-text');
  const clock = el('clock');
  const qualityButtons = document.querySelectorAll('[data-quality]');
  let lastClock = '';

  qualityButtons.forEach((b) => b.addEventListener('click', () => onQuality(b.dataset.quality)));
  el('error-close').addEventListener('click', () => errorBox.classList.add('hidden'));

  return {
    setProgress(p) { loadingBar.style.width = `${Math.round(p * 100)}%`; },
    setStatus(text) { loadingText.textContent = text; },
    hideLoading() { loading.classList.add('hidden'); },
    showError(message) {
      errorText.textContent = message;
      errorBox.classList.remove('hidden');
    },
    setClock(hour) {
      const h = Math.floor(hour);
      const m = Math.floor((hour - h) * 60);
      const s = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      if (s !== lastClock) { clock.textContent = s; lastClock = s; }
    },
    setActiveQuality(name) {
      qualityButtons.forEach((b) => b.classList.toggle('on', b.dataset.quality === name));
    },
  };
}
