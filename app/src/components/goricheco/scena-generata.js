import { DURATA, FERMO, VISTA, panda } from './modello';

const GREET_AT = 0.65;
const INTRO_END = DURATA.saluto;
const FRAME_MS = 1000 / 30;
let nextId = 0;

export function createGorichecoEngine() {
  return {
    mount(host, { onEvent = () => {} } = {}) {
      const doc = host.ownerDocument;
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', VISTA);
      svg.setAttribute('width', '100%');
      svg.setAttribute('height', '100%');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.style.display = 'block';
      svg.setAttribute('aria-hidden', 'true');
      host.replaceChildren(svg);

      const id = 'goricheco-' + ++nextId;
      let state = null;
      let elapsed = 0;
      let lastDraw = null;
      let frame = null;
      let greeted = false;
      let ended = false;
      let disposed = false;

      const canMove = () =>
        !disposed && state?.active && !state.reducedMotion
        && state.mode !== 'hold' && !doc.hidden;

      function draw() {
        const { scene, theme, reducedMotion } = state;
        svg.innerHTML = panda(scene, reducedMotion ? FERMO[scene] : elapsed, {
          tema: theme === 'dark' ? 'scuro' : 'chiaro',
          id,
        });
      }

      function cancel() {
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        lastDraw = null;
      }

      function schedule() {
        if (frame === null && canMove()) frame = requestAnimationFrame(tick);
      }

      function tick(now) {
        frame = null;
        if (!canMove()) return;

        const delta = lastDraw === null ? FRAME_MS : now - lastDraw;
        if (delta >= FRAME_MS - 1) {
          lastDraw = now;
          elapsed += Math.min(delta, 80) / 1000;

          try {
            draw();
          } catch {
            cancel();
            onEvent('error');
            return;
          }

          if (state.mode === 'intro') {
            if (!greeted && elapsed >= GREET_AT) {
              greeted = true;
              onEvent('greet');
            }
            if (!ended && elapsed >= INTRO_END) {
              ended = true;
              onEvent('idle');
            }
          }
        }

        schedule();
      }

      function syncVisibility() {
        if (canMove()) schedule();
        else cancel();
      }

      doc.addEventListener('visibilitychange', syncVisibility);

      return {
        configure(next) {
          if (disposed) return;
          const previous = state;
          state = next;

          if (!previous || previous.scene !== next.scene || previous.mode !== next.mode) {
            elapsed = next.mode === 'idle' ? INTRO_END : 0;
            greeted = false;
            ended = false;
          }

          try {
            draw();
          } catch {
            cancel();
            onEvent('error');
            return;
          }

          if (!previous) onEvent('ready');
          syncVisibility();
        },

        dispose() {
          disposed = true;
          cancel();
          doc.removeEventListener('visibilitychange', syncVisibility);
          host.replaceChildren();
        },
      };
    },
  };
}