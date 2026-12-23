/* ==========================================================================
   Tabby — Crisp Responsive SVG Charts (Zero external dependencies)
   ========================================================================== */

(function () {
  const { escapeHtml } = window.TabbyUI;

  /**
   * Circular SVG progress ring
   */
  function progressRingSvg(pct, opts) {
    const size = (opts && opts.size) || 46;
    const stroke = (opts && opts.stroke) || 5;
    const color = (opts && opts.color) || 'var(--accent)';
    const track = (opts && opts.track) || 'var(--border)';
    const label = opts && opts.label !== undefined ? opts.label : `${pct}%`;
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;
    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    const offset = circ - (clamped / 100) * circ;

    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${clamped}% complete" style="flex-shrink:0">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${stroke}" />
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
        stroke-linecap="round"
        stroke-dasharray="${circ.toFixed(2)}"
        stroke-dashoffset="${offset.toFixed(2)}"
        transform="rotate(-90 ${size / 2} ${size / 2})"
        style="transition: stroke-dashoffset 420ms cubic-bezier(0.22, 1, 0.36, 1);" />
      <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle"
        fill="var(--text)" font-size="${Math.round(size * 0.25)}" font-weight="700"
        style="font-variant-numeric: tabular-nums;">${escapeHtml(label)}</text>
    </svg>`;
  }

  /**
   * Consistency Trends: Daily Completion Bars + 7-Day Rolling Average Curve
   */
  function trendChartHtml(series, chartId) {
    if (!series || series.length === 0) {
      return '<div class="empty-state"><p>No completion data yet.</p></div>';
    }

    const W = 680;
    const H = 228;
    const padL = 40;
    const padR = 20;
    const padT = 18;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const n = series.length;
    const stepX = plotW / n;
    const barW = Math.max(4, Math.min(32, stepX * (n > 45 ? 0.65 : 0.58)));

    // Grid lines
    const ticks = [0, 25, 50, 75, 100];
    let gridSvg = '';
    ticks.forEach(t => {
      const y = padT + plotH - (t / 100) * plotH;
      gridSvg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-dasharray="${t === 0 ? '' : '3 4'}" stroke-width="1"/>`;
      gridSvg += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--text-muted)" font-weight="600">${t}%</text>`;
    });

    const labelEvery = n <= 10 ? 1 : n <= 35 ? Math.ceil(n / 6) : Math.ceil(n / 7);

    let barsSvg = '';
    let labelsSvg = '';
    const rollingPts = [];

    series.forEach((d, i) => {
      const cx = padL + i * stepX + stepX / 2;
      const val = d.total > 0 ? d.rate : 0;
      const h = (val / 100) * plotH;
      const fill = d.rate === 100 ? 'var(--success)' : (d.rate >= 60 ? 'var(--accent)' : (d.rate > 0 ? 'rgba(91, 106, 208, 0.34)' : 'var(--bg-subtle)'));
      const barH = Math.max(d.total > 0 ? 3 : 0, h);
      const barY = padT + plotH - barH;
      const dateLbl = window.TabbyStore.formatShortDate(d.dateKey);
      const roll = d.rollingRate !== undefined ? d.rollingRate : val;
      const rollY = padT + plotH - (roll / 100) * plotH;
      const tip = `${dateLbl}: ${d.done}/${d.total} (${d.rate}%) · 7d avg ${roll}%`;

      barsSvg += `<g class="chart-bar-group" data-tip="${escapeHtml(tip)}" data-cx="${cx}" data-y="${Math.min(barY, rollY)}">
        <rect x="${(cx - stepX / 2).toFixed(1)}" y="${padT}" width="${stepX.toFixed(1)}" height="${plotH}" fill="transparent"/>
        <rect x="${(cx - barW / 2).toFixed(1)}" y="${barY.toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="${Math.min(5, barW / 2).toFixed(1)}" fill="${fill}" opacity="0.82"/>
      </g>`;

      rollingPts.push(`${cx.toFixed(1)},${rollY.toFixed(1)}`);

      if (i % labelEvery === 0 || i === n - 1) {
        labelsSvg += `<text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10.5" fill="var(--text-muted)" font-weight="600">${escapeHtml(dateLbl)}</text>`;
      }
    });

    const rollingLine = rollingPts.length > 1
      ? `<polyline points="${rollingPts.join(' ')}" fill="none" stroke="var(--text)" stroke-opacity="0.72" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`
      : '';

    return `<div class="chart-container" data-chart="${escapeHtml(chartId)}">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        ${gridSvg}
        ${barsSvg}
        ${rollingLine}
        ${labelsSvg}
      </svg>
      <div class="chart-tooltip"></div>
    </div>`;
  }

  /**
   * Streak Growth Area + Line Chart (for Insights)
   */
  function streakGrowthChartHtml(streakSeries, chartId) {
    if (!streakSeries || streakSeries.length === 0) {
      return '<div class="empty-state"><p>No streak history yet.</p></div>';
    }

    const W = 540;
    const H = 216;
    const padL = 38;
    const padR = 24;
    const padT = 20;
    const padB = 32;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const n = streakSeries.length;
    const maxVal = Math.max(...streakSeries.map(d => d.streak), 4);
    const yMax = Math.ceil(maxVal * 1.15);

    // 3 horizontal reference ticks
    const yTicks = [0, Math.round(yMax / 2), yMax];
    let gridSvg = '';
    yTicks.forEach(t => {
      const y = padT + plotH - (t / yMax) * plotH;
      gridSvg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-dasharray="${t === 0 ? '' : '3 4'}" stroke-width="1"/>`;
      gridSvg += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--text-muted)" font-weight="600">${t}d</text>`;
    });

    const stepX = n > 1 ? plotW / (n - 1) : plotW;
    const pts = [];
    let hoverTargets = '';
    let labelsSvg = '';
    const labelEvery = n <= 10 ? 1 : n <= 35 ? Math.ceil(n / 5) : Math.ceil(n / 6);

    streakSeries.forEach((d, i) => {
      const cx = n > 1 ? padL + i * stepX : padL + plotW / 2;
      const y = padT + plotH - (d.streak / yMax) * plotH;
      pts.push({ x: cx, y, d });
      const dateLbl = window.TabbyStore.formatShortDate(d.dateKey);
      const statusSuffix = d.inProgress ? ' (today in progress)' : '';
      const tip = `${dateLbl}: ${d.streak}-day streak${statusSuffix}`;

      const hitW = n > 1 ? stepX : plotW;
      hoverTargets += `<g class="chart-bar-group" data-tip="${escapeHtml(tip)}" data-cx="${cx}" data-y="${y}">
        <rect x="${(cx - hitW / 2).toFixed(1)}" y="${padT}" width="${hitW.toFixed(1)}" height="${plotH}" fill="transparent"/>
        ${(i === n - 1 || n <= 14 || i % Math.ceil(n / 10) === 0) ? `
          <circle cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === n - 1 ? 4 : 2.6}"
            fill="${d.inProgress ? 'var(--surface)' : 'var(--success)'}"
            stroke="var(--success)" stroke-width="2"/>
        ` : ''}
      </g>`;

      if (i % labelEvery === 0 || i === n - 1) {
        const anchor = i === n - 1 && n > 1 ? 'end' : 'middle';
        labelsSvg += `<text x="${cx.toFixed(1)}" y="${H - 10}" text-anchor="${anchor}" font-size="10" fill="var(--text-muted)" font-weight="600">${escapeHtml(dateLbl)}</text>`;
      }
    });

    const linePath = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPath = pts.length > 0
      ? `M ${pts[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} L ${pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')} L ${pts[pts.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

    return `<div class="chart-container" data-chart="${escapeHtml(chartId || 'streak-growth')}">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="tabbyStreakGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--success)" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="var(--success)" stop-opacity="0.01"/>
          </linearGradient>
        </defs>
        ${gridSvg}
        ${areaPath ? `<path d="${areaPath}" fill="url(#tabbyStreakGrad)" pointer-events="none"/>` : ''}
        ${pts.length > 1 ? `<polyline points="${linePath}" fill="none" stroke="var(--success)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>` : ''}
        ${hoverTargets}
        ${labelsSvg}
      </svg>
      <div class="chart-tooltip"></div>
    </div>`;
  }

  /**
   * Day-of-week vertical bar chart (Mon..Sun)
   */
  function weekdayChartHtml(dowOrder) {
    const W = 400;
    const H = 212;
    const padL = 42;
    const padR = 12;
    const padT = 22;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const stepX = plotW / 7;
    const barW = 28;

    const maxRate = Math.max(...dowOrder.map(d => d.rate), 1);

    let grid = '';
    [0, 50, 100].forEach(t => {
      const y = padT + plotH - (t / 100) * plotH;
      grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="${t === 0 ? '' : '3 4'}"/>`;
      grid += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="var(--text-muted)" font-weight="600">${t}%</text>`;
    });

    let bars = '';
    dowOrder.forEach((d, i) => {
      const cx = padL + i * stepX + stepX / 2;
      const h = (d.rate / 100) * plotH;
      const y = padT + plotH - h;
      const isTop = d.rate === maxRate && d.rate > 0;
      const fill = isTop ? 'var(--success)' : 'var(--accent)';
      const tip = `${d.fullLabel}: ${d.rate}% (${d.done}/${d.total})`;

      bars += `<g class="chart-bar-group" data-tip="${escapeHtml(tip)}" data-cx="${cx}" data-y="${y}">
        <rect x="${cx - barW / 2}" y="${padT}" width="${barW}" height="${plotH}" rx="7" fill="var(--bg-subtle)"/>
        <rect x="${cx - barW / 2}" y="${y.toFixed(1)}" width="${barW}" height="${Math.max(0, h).toFixed(1)}" rx="7" fill="${fill}" opacity="${isTop ? 0.92 : 0.72}"/>
        <text x="${cx}" y="${Math.max(12, y - 6).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="650" fill="var(--text-secondary)">${d.rate}%</text>
        <text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="600" fill="${isTop ? 'var(--success)' : 'var(--text-muted)'}">${escapeHtml(d.label)}</text>
      </g>`;
    });

    return `<div class="chart-container" data-chart="weekday">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        ${grid}
        ${bars}
      </svg>
      <div class="chart-tooltip"></div>
    </div>`;
  }

  /**
   * Time-of-Day Behavioral Rhythm Chart (SVG vertical bars)
   */
  function timeOfDayChartHtml(todStats) {
    if (!todStats || todStats.length === 0) {
      return '<div class="empty-state"><p>No time-of-day data yet.</p></div>';
    }

    const W = 400;
    const H = 196;
    const padL = 42;
    const padR = 12;
    const padT = 22;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const n = todStats.length;
    const stepX = plotW / n;
    const barW = Math.min(44, stepX * 0.56);
    const maxRate = Math.max(...todStats.map(t => t.rate), 1);

    let grid = '';
    [0, 50, 100].forEach(t => {
      const y = padT + plotH - (t / 100) * plotH;
      grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="${t === 0 ? '' : '3 4'}"/>`;
      grid += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="var(--text-muted)" font-weight="600">${t}%</text>`;
    });

    let bars = '';
    todStats.forEach((t, i) => {
      const cx = padL + i * stepX + stepX / 2;
      const h = (t.rate / 100) * plotH;
      const y = padT + plotH - h;
      const isTop = t.rate === maxRate && t.rate > 0;
      const fill = isTop ? 'var(--success)' : 'var(--accent)';
      const tip = `${t.label}: ${t.rate}% (${t.done}/${t.total} check-ins)`;

      bars += `<g class="chart-bar-group" data-tip="${escapeHtml(tip)}" data-cx="${cx}" data-y="${y}">
        <rect x="${(cx - barW / 2).toFixed(1)}" y="${padT}" width="${barW.toFixed(1)}" height="${plotH}" rx="8" fill="var(--bg-subtle)"/>
        <rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" rx="8" fill="${fill}" opacity="${isTop ? 0.92 : 0.72}"/>
        <text x="${cx.toFixed(1)}" y="${Math.max(12, y - 6).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="650" fill="var(--text-secondary)">${t.rate}%</text>
        <text x="${cx.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="600" fill="${isTop ? 'var(--success)' : 'var(--text-muted)'}">${escapeHtml(t.label)}</text>
      </g>`;
    });

    return `<div class="chart-container" data-chart="time-of-day">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        ${grid}
        ${bars}
      </svg>
      <div class="chart-tooltip"></div>
    </div>`;
  }

  /**
   * Wire hover tooltips for any chart container inside `root`
   */
  function bindChartTooltips(root) {
    root.querySelectorAll('.chart-container').forEach(container => {
      const svg = container.querySelector('svg');
      const tip = container.querySelector('.chart-tooltip');
      if (!svg || !tip) return;

      container.querySelectorAll('.chart-bar-group').forEach(group => {
        group.style.cursor = 'pointer';
        group.addEventListener('mouseenter', () => {
          const text = group.getAttribute('data-tip');
          const cx = Number(group.getAttribute('data-cx'));
          const y = Number(group.getAttribute('data-y'));
          const vb = svg.viewBox.baseVal;
          const rect = svg.getBoundingClientRect();
          const px = (cx / vb.width) * rect.width;
          const py = (y / vb.height) * rect.height;
          tip.textContent = text;
          tip.style.left = `${Math.max(62, Math.min(rect.width - 62, px))}px`;
          tip.style.top = `${Math.max(24, py)}px`;
          tip.classList.add('visible');
        });
        group.addEventListener('mouseleave', () => {
          tip.classList.remove('visible');
        });
      });
    });
  }

  window.TabbyCharts = {
    progressRingSvg,
    trendChartHtml,
    streakGrowthChartHtml,
    weekdayChartHtml,
    timeOfDayChartHtml,
    bindChartTooltips
  };
})();
