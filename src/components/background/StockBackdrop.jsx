import { useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Helper to convert any CSS color string to rgba with custom opacity
 */
function toRgba(color, alpha) {
  if (!color) return `rgba(59, 130, 246, ${alpha})`;
  color = color.trim();

  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    const r = parseInt(hex.substring(0, 2), 16) || 0;
    const g = parseInt(hex.substring(2, 4), 16) || 0;
    const b = parseInt(hex.substring(4, 6), 16) || 0;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  if (color.startsWith('rgb')) {
    const parts = color.replace(/[^\d,.]/g, '').split(',');
    const r = parts[0] || 0;
    const g = parts[1] || 0;
    const b = parts[2] || 0;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  return color;
}

/**
 * Reads active CSS variable theme tokens from root
 */
function getComputedThemeTokens() {
  if (typeof window === 'undefined') {
    return {
      bg: '#050B18',
      primary: '#3B82F6',
      accent: '#22D3EE',
      gain: '#22C55E',
      loss: '#F43F5E',
      border: 'rgba(120, 160, 255, 0.16)',
    };
  }

  try {
    const styles = window.getComputedStyle(document.documentElement);
    return {
      bg: styles.getPropertyValue('--bg').trim() || '#050B18',
      primary: styles.getPropertyValue('--primary').trim() || '#3B82F6',
      accent: styles.getPropertyValue('--accent').trim() || '#22D3EE',
      gain: styles.getPropertyValue('--gain').trim() || '#22C55E',
      loss: styles.getPropertyValue('--loss').trim() || '#F43F5E',
      border: styles.getPropertyValue('--border').trim() || 'rgba(120, 160, 255, 0.16)',
    };
  } catch (err) {
    return {
      bg: '#050B18',
      primary: '#3B82F6',
      accent: '#22D3EE',
      gain: '#22C55E',
      loss: '#F43F5E',
      border: 'rgba(120, 160, 255, 0.16)',
    };
  }
}

export default function StockBackdrop() {
  const canvasRef = useRef(null);
  const location = useLocation();

  // Calibrate base opacity based on current route
  const isDataPage = ['/insights', '/dashboard', '/tracker', '/portfolio', '/compare'].includes(
    location.pathname
  );
  const targetCanvasOpacity = isDataPage ? 0.38 : 0.52;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let theme = getComputedThemeTokens();
    let lastTime = performance.now();
    let scrollY = window.scrollY || 0;
    let targetScrollY = scrollY;
    let isTabVisible = !document.hidden;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // --- State: Layer 1 Perspective Grid ---
    let gridOffsetY = 0;
    let gridOffsetX = 0;
    const gridSpacing = 85;

    // --- State: Layer 2 Big Area/Line Charts ---
    const chart1PointCount = 14;
    const chart1Points = [];
    const chart2PointCount = 16;
    const chart2Points = [];

    function initChartPoints() {
      chart1Points.length = 0;
      chart2Points.length = 0;

      for (let i = 0; i <= chart1PointCount; i++) {
        const target = height * (0.26 + Math.random() * 0.34);
        chart1Points.push({
          y: target,
          targetY: target,
          speed: 0.016 + Math.random() * 0.014,
        });
      }

      for (let i = 0; i <= chart2PointCount; i++) {
        const target = height * (0.38 + Math.random() * 0.36);
        chart2Points.push({
          y: target,
          targetY: target,
          speed: 0.012 + Math.random() * 0.012,
        });
      }
    }

    // --- State: Layer 3 Moving Candlesticks ---
    const isMobile = window.innerWidth < 768;
    const candleCount = isMobile ? 22 : 42;
    const candles = [];
    let currentClose = 0;
    let candleTickTimer = 0;
    let scrollAccumulator = 0;

    function initCandles() {
      candles.length = 0;
      currentClose = height * 0.45;
      for (let i = 0; i < candleCount; i++) {
        const change = (Math.random() - 0.48) * (height * 0.055);
        const open = currentClose;
        const close = Math.max(height * 0.16, Math.min(height * 0.78, open + change));
        const spread = Math.abs(close - open);
        const high = Math.max(open, close) + Math.random() * (height * 0.025) + spread * 0.3;
        const low = Math.min(open, close) - Math.random() * (height * 0.025) - spread * 0.3;

        candles.push({
          open,
          close,
          high,
          low,
          isUp: close >= open,
        });
        currentClose = close;
      }
    }

    // --- State: Layer 4 Continuous Volume Bars ---
    const barCount = isMobile ? 28 : 56;
    const volumeBars = [];

    function initVolumeBars() {
      volumeBars.length = 0;
      for (let i = 0; i < barCount; i++) {
        const targetHeight = 14 + Math.random() * (height * 0.13);
        volumeBars.push({
          h: targetHeight,
          targetH: targetHeight,
          isUp: Math.random() > 0.44,
          speed: 0.035 + Math.random() * 0.035,
        });
      }
    }

    // --- State: Layer 5 Floating Percentage Tags & Trend Arrow ---
    const floatingPills = [
      { text: 'NIFTY 50 ▲ 0.78%', up: true, x: 0.15, y: 0.28, vx: 0.012, vy: -0.006 },
      { text: 'SENSEX ▲ 0.65%', up: true, x: 0.72, y: 0.35, vx: -0.008, vy: 0.008 },
      { text: 'NIFTY IT ▼ 1.24%', up: false, x: 0.48, y: 0.62, vx: 0.01, vy: 0.005 },
      { text: 'RELIANCE ▲ 1.42%', up: true, x: 0.82, y: 0.18, vx: -0.014, vy: -0.004 },
    ];

    let climbingArrowX = 0.35;
    let climbingArrowY = 0.48;

    // Spline drawing helper
    function drawSpline(points, totalPoints) {
      if (points.length < 2) return;
      const step = width / totalPoints;

      ctx.beginPath();
      ctx.moveTo(0, points[0].y);

      for (let i = 0; i < totalPoints; i++) {
        const p0 = points[i === 0 ? 0 : i - 1];
        const p1 = points[i];
        const p2 = points[i + 1] || p1;
        const p3 = points[i + 2] || p2;

        const x1 = i * step;
        const x2 = (i + 1) * step;

        const cp1x = x1 + (x2 - x1) / 3;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = x1 + ((x2 - x1) * 2) / 3;
        const cp2y = p2.y - (p3.y - p1.y) / 6;

        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x2, p2.y);
      }
    }

    // Main animation frame renderer
    function renderFrame(now) {
      try {
        const currentTime = typeof now === 'number' && now > 0 ? now : performance.now();
        const delta = Math.min(Math.max((currentTime - lastTime) / 1000, 0.001), 0.1);
        lastTime = currentTime;

        if (width <= 0 || height <= 0) return;

        // Smooth scroll-linked parallax interpolation
        scrollY += (targetScrollY - scrollY) * 0.1;
        const parallaxOffset = (scrollY * 0.12) % height;

        ctx.clearRect(0, 0, width, height);

        // --- LAYER 1: Perspective Chart Grid ---
        gridOffsetY = (gridOffsetY + delta * 9) % gridSpacing;
        gridOffsetX = (gridOffsetX + delta * 14) % gridSpacing;

        ctx.strokeStyle = toRgba(theme.border, 0.55);
        ctx.lineWidth = 1;

        // Horizontal price levels
        const effectiveGridY = (gridOffsetY - parallaxOffset * 0.3) % gridSpacing;
        for (let y = effectiveGridY; y < height; y += gridSpacing) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }

        // Vertical time lines
        for (let x = -gridOffsetX; x < width; x += gridSpacing * 1.5) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }

        // --- LAYER 2: Big Glowing Area/Line Charts ---
        // Update Chart 1 Points
        for (let i = 0; i <= chart1PointCount; i++) {
          const pt = chart1Points[i];
          if (pt) {
            pt.y += (pt.targetY - pt.y) * pt.speed;
            if (Math.abs(pt.targetY - pt.y) < 2) {
              pt.targetY = height * (0.24 + Math.random() * 0.38);
            }
          }
        }

        // Draw Chart 1 Area Fill & Stroke
        if (chart1Points.length > 1) {
          const grad1 = ctx.createLinearGradient(0, height * 0.18, 0, height);
          grad1.addColorStop(0, toRgba(theme.primary, 0.22));
          grad1.addColorStop(0.5, toRgba(theme.primary, 0.06));
          grad1.addColorStop(1, 'transparent');

          drawSpline(chart1Points, chart1PointCount);
          ctx.lineTo(width, height);
          ctx.lineTo(0, height);
          ctx.closePath();
          ctx.fillStyle = grad1;
          ctx.fill();

          // Chart 1 Line with soft glow
          drawSpline(chart1Points, chart1PointCount);
          ctx.strokeStyle = toRgba(theme.primary, 0.65);
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // Update Chart 2 Points (Accent)
        for (let i = 0; i <= chart2PointCount; i++) {
          const pt = chart2Points[i];
          if (pt) {
            pt.y += (pt.targetY - pt.y) * pt.speed;
            if (Math.abs(pt.targetY - pt.y) < 2) {
              pt.targetY = height * (0.36 + Math.random() * 0.4);
            }
          }
        }

        // Draw Chart 2 Area Fill & Stroke
        if (chart2Points.length > 1) {
          const grad2 = ctx.createLinearGradient(0, height * 0.28, 0, height);
          grad2.addColorStop(0, toRgba(theme.accent, 0.16));
          grad2.addColorStop(0.6, toRgba(theme.accent, 0.03));
          grad2.addColorStop(1, 'transparent');

          drawSpline(chart2Points, chart2PointCount);
          ctx.lineTo(width, height);
          ctx.lineTo(0, height);
          ctx.closePath();
          ctx.fillStyle = grad2;
          ctx.fill();

          // Chart 2 Line
          drawSpline(chart2Points, chart2PointCount);
          ctx.strokeStyle = toRgba(theme.accent, 0.5);
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }

        // --- LAYER 3: Moving Candlesticks with Real-Time Up/Down Action ---
        candleTickTimer += delta;
        scrollAccumulator += delta * 16;

        const candleSlotWidth = width / candleCount;
        const candleBodyWidth = Math.max(4, candleSlotWidth * 0.58);

        // Tick the active candle
        const activeCandle = candles[candles.length - 1];
        if (activeCandle) {
          const tickDelta = (Math.random() - 0.49) * 2.5;
          activeCandle.close = Math.max(height * 0.18, Math.min(height * 0.74, activeCandle.close + tickDelta));
          activeCandle.high = Math.max(activeCandle.high, activeCandle.close);
          activeCandle.low = Math.min(activeCandle.low, activeCandle.close);
          activeCandle.isUp = activeCandle.close >= activeCandle.open;
        }

        // Periodically mint new candle
        if (candleTickTimer > 2.8) {
          candleTickTimer = 0;
          candles.shift();
          const prevClose = activeCandle ? activeCandle.close : height * 0.45;
          const change = (Math.random() - 0.48) * (height * 0.05);
          const open = prevClose;
          const close = Math.max(height * 0.18, Math.min(height * 0.74, open + change));
          const spread = Math.abs(close - open);
          const high = Math.max(open, close) + Math.random() * (height * 0.02) + spread * 0.25;
          const low = Math.min(open, close) - Math.random() * (height * 0.02) - spread * 0.25;
          candles.push({
            open,
            close,
            high,
            low,
            isUp: close >= open,
          });
        }

        // Render Candles with Parallax Offset
        const candleYOffset = -parallaxOffset * 0.18;
        for (let i = 0; i < candles.length; i++) {
          const c = candles[i];
          const cx = i * candleSlotWidth + candleSlotWidth / 2;
          const color = c.isUp ? toRgba(theme.gain, 0.7) : toRgba(theme.loss, 0.7);

          // Wick
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx, c.high + candleYOffset);
          ctx.lineTo(cx, c.low + candleYOffset);
          ctx.stroke();

          // Body
          const top = Math.min(c.open, c.close) + candleYOffset;
          const bodyH = Math.max(2, Math.abs(c.close - c.open));
          ctx.fillStyle = color;
          ctx.fillRect(cx - candleBodyWidth / 2, top, candleBodyWidth, bodyH);
        }

        // --- LAYER 4: Continuous Volume Bars Along Bottom ---
        const barSlotWidth = width / barCount;
        const barWidth = Math.max(3, barSlotWidth * 0.65);

        for (let i = 0; i < volumeBars.length; i++) {
          const bar = volumeBars[i];
          bar.h += (bar.targetH - bar.h) * bar.speed;
          if (Math.abs(bar.targetH - bar.h) < 1.5) {
            bar.targetH = 12 + Math.random() * (height * 0.13);
            bar.isUp = Math.random() > 0.44;
          }

          const bx = i * barSlotWidth + (barSlotWidth - barWidth) / 2;
          const by = height - bar.h;
          const barColor = bar.isUp ? toRgba(theme.gain, 0.4) : toRgba(theme.loss, 0.4);

          ctx.fillStyle = barColor;
          ctx.fillRect(bx, by, barWidth, bar.h);

          // Bright tip
          ctx.fillStyle = bar.isUp ? toRgba(theme.gain, 0.8) : toRgba(theme.loss, 0.8);
          ctx.fillRect(bx, by, barWidth, 1.8);
        }

        // --- LAYER 5: Drifting Floating Percentage Tags ---
        ctx.font = 'bold 11px Inter, sans-serif';
        for (const pill of floatingPills) {
          pill.x += pill.vx * delta;
          pill.y += pill.vy * delta;

          if (pill.x < 0.05 || pill.x > 0.9) pill.vx *= -1;
          if (pill.y < 0.15 || pill.y > 0.75) pill.vy *= -1;

          const px = pill.x * width;
          const py = pill.y * height - parallaxOffset * 0.25;
          const pillText = pill.text;
          const textMetrics = ctx.measureText(pillText);
          const pw = textMetrics.width + 16;
          const ph = 22;

          // Glass pill container
          ctx.fillStyle = toRgba(theme.bg, 0.85);
          ctx.strokeStyle = pill.up ? toRgba(theme.gain, 0.45) : toRgba(theme.loss, 0.45);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(px - pw / 2, py - ph / 2, pw, ph, 11);
          ctx.fill();
          ctx.stroke();

          // Text
          ctx.fillStyle = pill.up ? theme.gain : theme.loss;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pillText, px, py);
        }

        // --- LAYER 6: Climbing Trend Indicator Arrow ---
        climbingArrowX = (climbingArrowX + delta * 0.015) % 0.85;
        climbingArrowY = 0.5 - Math.sin(climbingArrowX * Math.PI) * 0.15;
        const ax = climbingArrowX * width;
        const ay = climbingArrowY * height - parallaxOffset * 0.2;

        ctx.strokeStyle = toRgba(theme.primary, 0.5);
        ctx.fillStyle = toRgba(theme.primary, 0.7);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ax - 20, ay + 15);
        ctx.lineTo(ax, ay);
        ctx.lineTo(ax - 5, ay + 15);
        ctx.stroke();

        if (isTabVisible && !prefersReducedMotion) {
          animId = requestAnimationFrame(renderFrame);
        }
      } catch (e) {
        console.warn('[StockBackdrop Frame]', e);
      }
    }

    // Resize handler
    function handleResize() {
      if (!canvas) return;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);

      initChartPoints();
      initCandles();
      initVolumeBars();

      renderFrame(performance.now());
    }

    handleResize();
    window.addEventListener('resize', handleResize);

    // Scroll listener for parallax
    const handleScroll = () => {
      targetScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    // Tab visibility handling
    const handleVisibility = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible && !prefersReducedMotion) {
        lastTime = performance.now();
        animId = requestAnimationFrame(renderFrame);
      } else {
        cancelAnimationFrame(animId);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Theme update listener
    function updateTheme() {
      theme = getComputedThemeTokens();
    }
    window.addEventListener('themechange', updateTheme);

    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('themechange', updateTheme);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none select-none transition-opacity duration-700"
      style={{
        zIndex: -20,
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        opacity: targetCanvasOpacity,
      }}
      aria-hidden="true"
    />
  );
}
