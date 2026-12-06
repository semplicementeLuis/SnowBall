import type { BillboardSlot } from '@snowglobe/shared';
import type { BtcMarketSnapshot } from '../hooks/useBtcPrice';
import { PALETTE } from './palette';

const priceFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const axisPriceFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
});

function formatPrice(val: number): string {
  return `$${priceFormatter.format(val)}`;
}

function formatCountdown(nowMs: number): string {
  const secLeft = 59 - (Math.floor(nowMs / 1000) % 60);
  return `00:${secLeft.toString().padStart(2, '0')}`;
}

/**
 * Draws the live 1024x512 TradingView-style BTC/USDT candlestick chart
 * onto a reusable offscreen canvas context.
 */
export function drawTradingViewChart(
  ctx: CanvasRenderingContext2D,
  snapshot: BtcMarketSnapshot,
  nowMs: number,
): void {
  const width = 1024;
  const height = 512;

  // TradingView dark slate background
  ctx.fillStyle = '#131722';
  ctx.fillRect(0, 0, width, height);

  // Subtle golden outer border
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, width - 8, height - 8);

  // Top bar
  ctx.fillStyle = '#1b202e';
  ctx.fillRect(7, 7, width - 14, 86);
  ctx.strokeStyle = '#2a3144';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(7, 93);
  ctx.lineTo(width - 7, 93);
  ctx.stroke();

  // BTC/USDT badge
  ctx.fillStyle = '#2b2416';
  ctx.fillRect(28, 24, 152, 50);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 24, 152, 50);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BTC / USDT', 104, 50);

  // Active 1m timeframe pill
  ctx.fillStyle = '#2962ff';
  ctx.fillRect(200, 30, 52, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('1m', 226, 50);

  // Live price readout with brief tick flash
  const isRecentTick = nowMs - snapshot.lastUpdateMs < 450;
  let priceColor = '#f8fafc';
  if (
    isRecentTick &&
    snapshot.price !== null &&
    snapshot.prevPrice !== null &&
    snapshot.price !== snapshot.prevPrice
  ) {
    priceColor = snapshot.price > snapshot.prevPrice ? '#4ade80' : '#f87171';
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = priceColor;
  ctx.font = '900 38px system-ui, -apple-system, sans-serif';
  const priceText =
    snapshot.price !== null ? formatPrice(snapshot.price) : 'CONNECTING...';
  ctx.fillText(priceText, 274, 50);

  // Real 24h % change pill
  if (snapshot.change24hPct !== null) {
    const pos = snapshot.change24hPct >= 0;
    const sign = pos ? '+' : '';
    const pctText = `${sign}${snapshot.change24hPct.toFixed(2)}%`;
    ctx.fillStyle = pos ? '#153830' : '#3a1b22';
    ctx.fillRect(546, 29, 126, 40);
    ctx.fillStyle = pos ? '#26a69a' : '#ef5350';
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pctText, 609, 50);
  }

  // Right-aligned live feed source badge
  const isLive = snapshot.source !== 'connecting';
  const sourceLabel =
    snapshot.source === 'binance'
      ? 'LIVE • BINANCE'
      : snapshot.source === 'coinbase'
        ? 'LIVE • COINBASE'
        : snapshot.source === 'rest'
          ? 'LIVE • REST'
          : 'CONNECTING';

  ctx.fillStyle = isLive ? '#18362f' : '#2c2618';
  ctx.fillRect(772, 28, 224, 42);
  ctx.strokeStyle = isLive ? '#26a69a' : '#f59e0b';
  ctx.lineWidth = 2;
  ctx.strokeRect(772, 28, 224, 42);

  // Pulsing live indicator dot
  const dotAlpha = isLive ? 0.55 + 0.45 * Math.sin(nowMs * 0.006) : 0.6;
  ctx.fillStyle = isLive
    ? `rgba(74, 222, 128, ${dotAlpha.toFixed(2)})`
    : 'rgba(251, 191, 36, 0.85)';
  ctx.beginPath();
  ctx.arc(794, 49, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isLive ? '#6cf0c8' : '#fde68a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(sourceLabel, 896, 50);

  // Chart area bounds
  const chartLeft = 28;
  const chartRight = 898;
  const chartTop = 114;
  const chartBottom = 468;
  const chartW = chartRight - chartLeft;
  const chartH = chartBottom - chartTop;

  // Background grid
  ctx.strokeStyle = 'rgba(139, 149, 173, 0.14)';
  ctx.lineWidth = 1;
  for (let r = 0; r <= 5; r++) {
    const y = chartTop + (r / 5) * chartH;
    ctx.beginPath();
    ctx.moveTo(chartLeft, y);
    ctx.lineTo(chartRight, y);
    ctx.stroke();
  }
  for (let c = 0; c <= 8; c++) {
    const x = chartLeft + (c / 8) * chartW;
    ctx.beginPath();
    ctx.moveTo(x, chartTop);
    ctx.lineTo(x, chartBottom);
    ctx.stroke();
  }

  const candles = snapshot.candles;
  if (candles.length === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.font = '600 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('Loading live 1m BTC candlesticks...', chartLeft + chartW / 2, chartTop + chartH / 2);
    return;
  }

  // Auto-scale min..max from visible candles + live price
  let rawMin = Infinity;
  let rawMax = -Infinity;
  let maxVol = 0;
  for (const c of candles) {
    if (c.low < rawMin) rawMin = c.low;
    if (c.high > rawMax) rawMax = c.high;
    if (c.volume > maxVol) maxVol = c.volume;
  }
  if (snapshot.price !== null) {
    rawMin = Math.min(rawMin, snapshot.price);
    rawMax = Math.max(rawMax, snapshot.price);
  }

  const span = Math.max(25, rawMax - rawMin);
  const minP = rawMin - span * 0.12;
  const maxP = rawMax + span * 0.12;
  const pRange = Math.max(1, maxP - minP);

  const pToY = (p: number) =>
    chartBottom - 44 - ((p - minP) / pRange) * (chartH - 64);

  // Dynamic right-side price axis labels
  ctx.fillStyle = '#8b95ad';
  ctx.font = '600 17px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  for (let r = 0; r <= 5; r++) {
    const frac = r / 5;
    const pVal = maxP - frac * pRange;
    const y = chartTop + frac * chartH;
    ctx.fillText(`$${axisPriceFormatter.format(pVal)}`, chartRight + 14, y + 2);
  }

  // Candlesticks + Volume histogram
  const slotCount = Math.max(candles.length, 24);
  const stepX = chartW / slotCount;
  const offsetX = (slotCount - candles.length) * stepX;

  candles.forEach((c, idx) => {
    const cx = chartLeft + offsetX + (idx + 0.5) * stepX;
    const bullish = c.close >= c.open;
    const color = bullish ? '#26a69a' : '#ef5350';

    // Volume bar
    if (maxVol > 0) {
      const volH = Math.max(4, (c.volume / maxVol) * 44);
      ctx.fillStyle = bullish ? 'rgba(38, 166, 154, 0.28)' : 'rgba(239, 83, 80, 0.28)';
      ctx.fillRect(cx - stepX * 0.34, chartBottom - volH, stepX * 0.68, volH);
    }

    // Wick
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, pToY(c.high));
    ctx.lineTo(cx, pToY(c.low));
    ctx.stroke();

    // Body
    const yOpen = pToY(c.open);
    const yClose = pToY(c.close);
    const bodyTop = Math.min(yOpen, yClose);
    const bodyH = Math.max(4, Math.abs(yClose - yOpen));
    ctx.fillStyle = color;
    ctx.fillRect(cx - stepX * 0.32, bodyTop, stepX * 0.64, bodyH);
  });

  // Smooth glowing golden EMA(7) line across candle closes (fast double-stroke instead of expensive shadowBlur)
  ctx.beginPath();
  let ema = candles[0]!.close;
  const alpha = 2 / (7 + 1);
  candles.forEach((c, idx) => {
    ema = c.close * alpha + ema * (1 - alpha);
    const cx = chartLeft + offsetX + (idx + 0.5) * stepX;
    const cy = pToY(ema);
    if (idx === 0) ctx.moveTo(cx, cy);
    else ctx.lineTo(cx, cy);
  });
  ctx.strokeStyle = 'rgba(255, 202, 58, 0.28)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Live price horizontal dashed line + axis tag + 1m countdown
  const lastClose = candles[candles.length - 1]!.close;
  const livePrice = snapshot.price ?? lastClose;
  const lastBar = candles[candles.length - 1]!;
  const isBullLive = livePrice >= lastBar.open;
  const liveColor = isBullLive ? '#26a69a' : '#ef5350';
  const liveY = Math.max(chartTop + 18, Math.min(chartBottom - 26, pToY(livePrice)));

  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = liveColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(chartLeft, liveY);
  ctx.lineTo(chartRight, liveY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Solid live price tag on right axis
  ctx.fillStyle = liveColor;
  ctx.fillRect(chartRight + 6, liveY - 15, 110, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`$${axisPriceFormatter.format(livePrice)}`, chartRight + 61, liveY);

  // 1m candle close countdown directly beneath live price tag
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(chartRight + 6, liveY + 13, 110, 22);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
  ctx.fillText(formatCountdown(nowMs), chartRight + 61, liveY + 24);

  // Active 2.5s Pump/Dump banner flash
  if (snapshot.pulse && nowMs - snapshot.pulse.ts < 2500) {
    const isPump = snapshot.pulse.direction === 'pump';
    const fade = 1 - (nowMs - snapshot.pulse.ts) / 2500;
    ctx.fillStyle = isPump
      ? `rgba(22, 163, 74, ${(0.88 * fade).toFixed(2)})`
      : `rgba(220, 38, 38, ${(0.88 * fade).toFixed(2)})`;
    ctx.fillRect(chartRight - 270, chartTop + 10, 256, 42);
    ctx.fillStyle = `rgba(255, 255, 255, ${fade.toFixed(2)})`;
    ctx.font = '900 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    const sign = isPump ? '+' : '';
    ctx.fillText(
      `${isPump ? '🚀 PUMP' : '📉 DUMP'} ${sign}${snapshot.pulse.changePct.toFixed(2)}%`,
      chartRight - 142,
      chartTop + 32,
    );
  }
}

export const MAXISCREEN_CYCLE_MS = 45_000;
export const MAXISCREEN_SPOT_DURATION_MS = 8_000;

/**
 * Draws the periodic 8s Sponsor Spotlight takeover on the main BTC Maxiscreen (Slot #1),
 * keeping the live BTC/USDT price bar visible at the top and showing a golden countdown bar.
 */
export function drawMaxiscreenSponsorTakeover(
  ctx: CanvasRenderingContext2D,
  snapshot: BtcMarketSnapshot,
  slot: BillboardSlot | undefined,
  remainingMs: number,
): void {
  const width = 1024;
  const height = 512;
  const isActive = slot?.status === 'active';
  const secLeft = Math.max(1, Math.ceil(remainingMs / 1000));
  const progress = Math.max(0, Math.min(1, remainingMs / MAXISCREEN_SPOT_DURATION_MS));

  // Rich Alpine midnight-gold gradient background
  const grad = ctx.createLinearGradient(0, 94, width, height);
  grad.addColorStop(0, '#121a2e');
  grad.addColorStop(0.5, '#1d2742');
  grad.addColorStop(1, '#121828');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Outer golden border
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, width - 8, height - 8);

  // Compact live BTC ticker bar at top (price stays live even during sponsor spot!)
  ctx.fillStyle = '#1b202e';
  ctx.fillRect(7, 7, width - 14, 76);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(7, 83);
  ctx.lineTo(width - 7, 83);
  ctx.stroke();

  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const livePriceText = snapshot.price !== null ? formatPrice(snapshot.price) : 'LIVE';
  ctx.fillText(`₿ BTC / USDT   ${livePriceText}`, 34, 45);

  // Right-side SPONSOR SPOTLIGHT pill
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.roundRect(width - 332, 22, 300, 44, 22);
  ctx.fill();
  ctx.fillStyle = '#1e1307';
  ctx.font = '900 18px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`★ MAIN SCREEN SPOT • ${secLeft}s`, width - 182, 45);

  // Inner golden spotlight card
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 202, 58, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(42, 108, width - 84, 342, 22);
  ctx.stroke();
  ctx.restore();

  if (isActive && slot) {
    ctx.fillStyle = '#ffda6b';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FEATURED SNOWGLOBE SPONSOR • SLOT #1', width / 2, 152);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, -apple-system, sans-serif';
    const title = (slot.title || 'Sponsored Spotlight').slice(0, 32);
    ctx.fillText(title, width / 2, 240);

    if (slot.tagline) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(slot.tagline.slice(0, 64), width / 2, 314);
    }

    // Bottom CTA pill
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.roundRect(width / 2 - 175, 368, 350, 50, 25);
    ctx.fill();
    ctx.fillStyle = '#1e1307';
    ctx.font = '900 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('CLICK SCREEN TO VIEW SPONSOR →', width / 2, 394);
  } else {
    ctx.fillStyle = '#ffda6b';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ PREMIUM MAIN-SCREEN TAKEOVER • SLOT #1 AVAILABLE', width / 2, 156);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px system-ui, -apple-system, sans-serif';
    ctx.fillText('YOUR BRAND ON THE', width / 2, 224);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('GIANT BTC MAXISCREEN', width / 2, 282);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('Appears for 8 seconds every 45s in front of the entire plaza', width / 2, 336);

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(width / 2 - 185, 372, 370, 50, 25);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('CLICK TO CLAIM SLOT #1 →', width / 2, 398);
  }

  // Sleek countdown progress bar along bottom
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(42, height - 34, width - 84, 10);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(42, height - 34, (width - 84) * progress, 10);
}
