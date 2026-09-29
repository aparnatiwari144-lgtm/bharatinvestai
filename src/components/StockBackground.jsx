import { useRef, useEffect } from 'react';

/**
 * StockBackground: A lightweight, dependency-free HTML5 Canvas component
 * featuring a scrolling candlestick chart with random-walk price action,
 * a white close-price trend line, and floating drifting percentage tags.
 *
 * @param {number} candles - Target number of visible candlesticks across the width (default 46)
 * @param {number} opacity - Background canvas opacity (default 0.5)
 */
export default function StockBackground({ candles = 46, opacity = 0.5 }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Check for user reduced motion preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Candlestick data store
    const candlesList = [];
    const floatingTags = [];
    let scrollOffset = 0;
    const scrollSpeed = 0.7; // pixels per frame for smooth 60fps drift
    let tagSpawnTimer = 0;

    // Helper to generate a single candle based on previous close
    function createCandle(prevClose, h) {
      // Slight upward bias: 0.47 center gives ~53% upward drift
      const change = (Math.random() - 0.47) * (h * 0.07);
      const close = Math.max(h * 0.15, Math.min(h * 0.85, prevClose + change));
      const open = prevClose;
      const spread = Math.abs(close - open);
      const high = Math.max(open, close) + Math.random() * (h * 0.035) + spread * 0.2;
      const low = Math.min(open, close) - Math.random() * (h * 0.035) - spread * 0.2;
      const isUp = close >= open;

      return {
        open,
        close,
        high: Math.min(h * 0.95, Math.max(h * 0.05, high)),
        low: Math.max(h * 0.05, Math.min(h * 0.95, low)),
        isUp,
      };
    }

    // Initialize initial candle stream
    function initCandles(w, h, count) {
      candlesList.length = 0;
      let currentPrice = h * 0.52;
      const totalCandles = count + 6; // Extra buffer candles for smooth entry/exit

      for (let i = 0; i < totalCandles; i++) {
        const candle = createCandle(currentPrice, h);
        candlesList.push(candle);
        currentPrice = candle.close;
      }
    }

    // Resize canvas with DPR capped at 1.5
    function handleResize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      width = rect.width || window.innerWidth;
      height = rect.height || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0); // reset scale
      ctx.scale(dpr, dpr);

      initCandles(width, height, candles);
    }

    handleResize();
    window.addEventListener('resize', handleResize, { passive: true });

    // Spawn floating percentage tags
    function spawnTag(x, y, isUp) {
      const pct = (Math.random() * 2.1 + 0.35).toFixed(2);
      floatingTags.push({
        x,
        y,
        text: isUp ? `▲ ${pct}%` : `▼ ${pct}%`,
        color: isUp ? '#22C55E' : '#EF4444',
        opacity: 0.95,
        vy: 0.55 + Math.random() * 0.45,
      });
    }

    // Main render loop
    function render() {
      ctx.clearRect(0, 0, width, height);

      const candleSpacing = width / candles;
      const candleWidth = Math.max(3, candleSpacing * 0.62);

      // Advance scroll position
      if (!prefersReducedMotion) {
        scrollOffset += scrollSpeed;
        if (scrollOffset >= candleSpacing) {
          scrollOffset -= candleSpacing;
          candlesList.shift();
          const lastCandle = candlesList[candlesList.length - 1];
          const newCandle = createCandle(lastCandle ? lastCandle.close : height * 0.5, height);
          candlesList.push(newCandle);

          // Periodically spawn a drifting tag
          tagSpawnTimer++;
          if (tagSpawnTimer % 4 === 0 && Math.random() > 0.3) {
            spawnTag(width - 40 - Math.random() * 100, newCandle.close, newCandle.isUp);
          }
        }
      }

      // 1. Draw Candlesticks with soft neon glow
      ctx.save();
      for (let i = 0; i < candlesList.length; i++) {
        const c = candlesList[i];
        const x = i * candleSpacing - scrollOffset;

        if (x < -candleSpacing * 2 || x > width + candleSpacing) continue;

        const isUp = c.isUp;
        const color = isUp ? '#22C55E' : '#EF4444';
        const glowColor = isUp ? 'rgba(34, 197, 94, 0.45)' : 'rgba(239, 68, 68, 0.45)';

        // Wick (High-Low thin vertical line)
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(x + candleWidth / 2, c.high);
        ctx.lineTo(x + candleWidth / 2, c.low);
        ctx.stroke();

        // Body (Open-Close rectangle)
        const topY = Math.min(c.open, c.close);
        const bodyHeight = Math.max(3, Math.abs(c.open - c.close));

        ctx.fillStyle = color;
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 8;
        ctx.fillRect(x, topY, candleWidth, bodyHeight);
      }
      ctx.restore();

      // 2. Draw thin white semi-transparent close-price line
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.shadowColor = 'rgba(255, 255, 255, 0.25)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      let started = false;

      for (let i = 0; i < candlesList.length; i++) {
        const c = candlesList[i];
        const x = i * candleSpacing - scrollOffset + candleWidth / 2;

        if (x < -candleSpacing || x > width + candleSpacing) continue;

        if (!started) {
          ctx.moveTo(x, c.close);
          started = true;
        } else {
          ctx.lineTo(x, c.close);
        }
      }
      ctx.stroke();
      ctx.restore();

      // 3. Draw drifting floating percentage tags
      ctx.save();
      ctx.font = '600 11px "JetBrains Mono", monospace';

      for (let i = floatingTags.length - 1; i >= 0; i--) {
        const tag = floatingTags[i];

        if (!prefersReducedMotion) {
          tag.y -= tag.vy;
          tag.opacity -= 0.007; // smooth fade-out
        }

        if (tag.opacity <= 0 || tag.y < 10) {
          floatingTags.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = Math.max(0, tag.opacity);
        ctx.fillStyle = tag.color;
        ctx.shadowColor = tag.color;
        ctx.shadowBlur = 8;
        ctx.fillText(tag.text, tag.x, tag.y);
      }
      ctx.restore();

      // Loop frame if motion is not reduced
      if (!prefersReducedMotion) {
        animationFrameId = requestAnimationFrame(render);
      }
    }

    render();

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
    };
  }, [candles]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full select-none"
      style={{ opacity }}
    />
  );
}
