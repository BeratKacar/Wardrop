'use client';
import { useEffect, useRef } from 'react';

// Stars drifting behind the page. Kept cheap on purpose: one canvas, each star drawn once
// as a small picture and then only moved, 30 frames a second, nothing while the tab is hidden.
const COLORS = ['#e58fab', '#e3b04b', '#c79bdc'];
const FRAME = 1000 / 30;
const MAX_STARS = 150;
const SPRITE = 48;

function starSprite(color) {
  const c = document.createElement('canvas');
  c.width = c.height = SPRITE;
  const g = c.getContext('2d');
  g.translate(SPRITE / 2, SPRITE / 2);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? SPRITE * 0.21 : SPRITE * 0.44;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fillStyle = g.strokeStyle = color;
  g.lineWidth = 4;
  g.lineJoin = 'round';
  g.fill();
  g.stroke();
  return c;
}

export default function Stars() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas.getContext('2d');
    const sprites = COLORS.map(starSprite);
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let w, h, scale, frame = 0, last = 0;

    // Positions are fractions of the screen, so resizing keeps the pattern.
    const stars = Array.from({ length: MAX_STARS }, () => {
      const size = 7 + Math.random() ** 2 * 17;
      return {
        x: Math.random(), y: Math.random(), size,
        sprite: sprites[Math.floor(Math.random() * sprites.length)],
        speed: 5 + size * 0.7, // pixels a second: bigger stars look closer and move faster
        turn: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.8,
        phase: Math.random() * 6.28, twinkle: 0.8 + Math.random() * 1.6,
      };
    });

    function draw(time) {
      const count = Math.min(MAX_STARS, Math.round((w * h) / 9000));
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < count; i++) {
        const s = stars[i];
        const cos = Math.cos(s.turn) * scale, sin = Math.sin(s.turn) * scale;
        g.setTransform(cos, sin, -sin, cos, s.x * w * scale, (s.y * (h + 60) - 30) * scale);
        g.globalAlpha = 0.6 + 0.4 * Math.sin(s.phase + (time / 1000) * s.twinkle);
        g.drawImage(s.sprite, -s.size / 2, -s.size / 2, s.size, s.size);
      }
    }

    function tick(time) {
      frame = requestAnimationFrame(tick);
      if (time - last < FRAME - 4) return;
      const dt = Math.min(0.1, (time - last) / 1000); // no jump after a pause
      last = time;
      for (const s of stars) {
        s.y -= (s.speed * dt) / (h + 60);
        s.turn += s.spin * dt;
        if (s.y < 0) { s.y = 1; s.x = Math.random(); }
      }
      draw(time);
    }

    function run() {
      cancelAnimationFrame(frame);
      if (still.matches) draw(0);
      else if (!document.hidden) frame = requestAnimationFrame(tick);
    }

    function resize() {
      scale = Math.min(1.5, devicePixelRatio || 1);
      w = innerWidth;
      h = innerHeight;
      canvas.width = w * scale;
      canvas.height = h * scale;
      draw(last);
    }

    resize();
    run();
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', run);
    still.addEventListener('change', run);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', run);
      still.removeEventListener('change', run);
    };
  }, []);

  return <canvas ref={ref} className="stars" aria-hidden="true" />;
}
