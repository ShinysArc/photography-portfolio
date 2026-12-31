type Colours = [a: string, b: string]; // as from photoTint()

const WAIT = 220; // ms, lets the photos move first and skips the colours only scrolled past
const FADE = 500; // ms

let wanted: Colours | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Tint the page glow, or give it back its own colours with null. Two copies are faded into each other
 * rather than one changing colour, which would repaint most of the screen on every frame.
 */
export function setGlow(colours: Colours | null) {
  wanted = colours;
  timer ??= setTimeout(apply, WAIT);
}

function apply() {
  timer = undefined;
  const glow = document.querySelector<HTMLElement>('#glow > :last-child');
  const [a, b] = wanted ?? ['', ''];
  if (!glow) return;
  if (
    glow.style.getPropertyValue('--glow-a') === a &&
    glow.style.getPropertyValue('--glow-b') === b
  )
    return;

  const old = glow.cloneNode(true) as HTMLElement;
  glow.style.setProperty('--glow-a', a);
  glow.style.setProperty('--glow-b', b);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  glow.before(old);
  glow.animate({ opacity: [0, 1] }, FADE);
  old.animate({ opacity: [1, 0] }, { duration: FADE, fill: 'forwards' }).onfinish = () => {
    old.remove();
  };
  // One fade at a time, then catch up with whatever was asked for meanwhile.
  timer = setTimeout(apply, FADE);
}
