import { seeded, still } from './shared';

const mix = (a, b, t) => a + (b - a) * t;

// Sun through a window by day, moon by night. It is drawn on a tiny canvas and stretched large, so it stays soft and cheap.
// It sits behind everything, so it never tints a cover. Switching day and night plays a short sunset or sunrise.
export default function createLight(canvas) {
  const ctx = canvas.getContext('2d');
  const random = seeded(77);
  const twigs = Array.from({ length: 10 }, (_, i) => ({
    x: 0.34 + i * 0.085,
    angle: 1.7 + random() * 0.8,
    length: 0.3 + random() * 0.34,
    phase: random() * 6,
    leaves: Array.from({ length: 15 }, (__, j) => ({ at: 0.1 + j / 16, side: j % 2 ? 1 : -1, size: 0.021 + random() * 0.021, phase: random() * 6 })),
  }));
  let W = 0, H = 0, from = 0, aim = 0, since = -1e9, slide = 0, slideTo = 0, last = 0, frame = 0;

  const size = () => {
    W = canvas.width = 300;
    H = canvas.height = Math.max(150, Math.round((300 * window.innerHeight) / window.innerWidth));
  };

  const branches = (t, night) => {
    const span = Math.max(W, H * 0.8);
    for (const twig of twigs) {
      const angle = twig.angle + Math.sin(t * 0.23) * 0.05 + Math.sin(t * 0.5 + twig.phase) * 0.045;
      const x0 = W * (twig.x + slide + mix(0.06, -0.1, night)), y0 = -H * 0.05, reach = twig.length * span;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + Math.cos(angle) * reach, y0 + Math.sin(angle) * reach);
      ctx.stroke();
      for (const leaf of twig.leaves) {
        const s = leaf.size * span, tilt = angle + leaf.side * (0.75 + Math.sin(t * 0.9 + leaf.phase) * 0.16);
        ctx.beginPath();
        ctx.ellipse(x0 + Math.cos(angle) * reach * leaf.at + Math.cos(tilt) * s, y0 + Math.sin(angle) * reach * leaf.at + Math.sin(tilt) * s, s, s * 0.36, tilt, 0, 7);
        ctx.fill();
      }
    }
  };

  const draw = (ms) => {
    const k = Math.min(1, (ms - since) / 2400), eased = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
    const night = mix(from, aim, eased), low = 1 - Math.abs(night * 2 - 1);   // low: how close the sun is to the horizon
    slide += (slideTo - slide) * (still.matches ? 1 : 0.05);
    const t = ms / 1000, cloud = 0.86 + 0.14 * Math.sin(t * 0.17);
    ctx.clearRect(0, 0, W, H);

    // the glow round the window. day: pale gold. low sun: coral. night: almost nothing.
    const cx = W * (1.02 + slide), cy = -H * 0.12;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 1.05);
    const tone = `${mix(255, 150, night) | 0},${(mix(206, 180, night) - low * 50) | 0},${(mix(122, 230, night) - low * 60) | 0}`;
    glow.addColorStop(0, `rgba(${tone},${mix(0.24, 0.1, night) * cloud + low * 0.3})`);
    glow.addColorStop(0.5, `rgba(${tone},${mix(0.04, 0.03, night) + low * 0.14})`);
    glow.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // the panes, slanted across the wall
    ctx.save();
    ctx.transform(1, mix(0.15, -0.1, night), mix(-0.52, 0.5, night), 1, W * (mix(0.5, 0.3, night) + slide), H * mix(-0.04, 0.05, night));
    ctx.fillStyle = `rgba(${mix(255, 172, night) | 0},${(mix(222, 202, night) - low * 66) | 0},${(mix(150, 238, night) - low * 40) | 0},${(mix(0.38, 0.12, night) + low * 0.12) * cloud})`;
    const pw = W * 0.16, ph = H * 0.32, gap = W * 0.013;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ctx.fillRect(i * (pw + gap), j * (ph + gap), pw, ph);
    ctx.restore();

    // leaves: a soft shadow on a white wall, a gap in the moonlight on a dark one
    ctx.lineWidth = 1.1;
    if (night < 1) {
      ctx.fillStyle = ctx.strokeStyle = `rgba(${(132 + low * 40) | 0},104,84,${0.15 * (1 - night) * cloud})`;
      branches(t, night);
    }
    if (night > 0) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = ctx.strokeStyle = `rgba(0,0,0,${0.6 * night})`;
      branches(t, night);
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  const loop = (ms) => {
    if (ms - last > 32) { last = ms; draw(ms); }
    if (!still.matches) frame = requestAnimationFrame(loop);
  };
  const resize = () => { size(); if (still.matches) draw(0); };

  window.addEventListener('resize', resize);
  size();
  frame = requestAnimationFrame(loop);

  return {
    sky(isNight, now) {
      from = now ? +isNight : aim;
      aim = +isNight;
      since = now || still.matches ? -1e9 : performance.now();
      if (still.matches) draw(0);
    },
    room(i) {
      slideTo = [0, -0.2, 0.1][i] || 0;
      if (still.matches) draw(0);
    },
    stop() {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    },
  };
}
