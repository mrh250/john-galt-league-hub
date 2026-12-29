export type ConfettiPreset = 'champion' | 'submit' | 'vote';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
  shape: 'rect' | 'circle';
}

const PALETTES: Record<ConfettiPreset, string[]> = {
  champion: ['#fbbf24', '#f59e0b', '#10b981', '#fde68a', '#ffffff'],
  submit: ['#10b981', '#34d399', '#fbbf24', '#38bdf8', '#ffffff'],
  vote: ['#38bdf8', '#10b981', '#fbbf24', '#a7f3d0', '#ffffff'],
};

export function fireBroadcastConfetti(preset: ConfettiPreset = 'submit'): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.inset = '0';
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '9999';
  document.body.appendChild(canvas);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const colors = PALETTES[preset];
  const count = preset === 'champion' ? 115 : 75;
  const originY = preset === 'champion' ? height * 0.35 : height * 0.55;
  const particles: Particle[] = [];

  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15;
    const speed = 5 + Math.random() * (preset === 'champion' ? 11 : 8.5);
    particles.push({
      x: width * (0.25 + Math.random() * 0.5),
      y: originY + (Math.random() - 0.5) * 40,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      size: 5 + Math.random() * 6,
      color: colors[i % colors.length],
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.25,
      opacity: 1,
      shape: i % 4 === 0 ? 'circle' : 'rect',
    });
  }

  const start = performance.now();
  const duration = preset === 'champion' ? 2500 : 1900;

  const tick = (now: number) => {
    const elapsed = now - start;
    const progress = elapsed / duration;
    ctx.clearRect(0, 0, width, height);

    let alive = 0;
    for (const p of particles) {
      p.vy += 0.24; // gravity
      p.vx *= 0.99; // air drag
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.rotationSpeed;
      p.opacity = Math.max(0, 1 - Math.max(0, (progress - 0.55) / 0.45));

      if (p.opacity <= 0.01 || p.y > height + 40) continue;
      alive++;

      ctx.save();
      ctx.globalAlpha = p.opacity;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
      }
      ctx.restore();
    }

    if (elapsed < duration && alive > 0) {
      requestAnimationFrame(tick);
    } else {
      canvas.remove();
    }
  };

  requestAnimationFrame(tick);
}
