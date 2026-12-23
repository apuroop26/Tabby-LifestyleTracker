/* ==========================================================================
   Tabby — Shareable PNG Card & Stylized Progress Infographic Generator
   Pure HTML5 Canvas export (100% offline, works on file:// and http://)
   ========================================================================== */

(function () {
  const CARD_THEMES = {
    alabaster: {
      name: 'Alabaster',
      bg1: '#F7F8FA',
      bg2: '#ECEFF6',
      card: '#FFFFFF',
      border: '#E2E6EF',
      text: '#141820',
      muted: '#667085',
      accent: '#5B6AD0',
      success: '#3E9374',
      warning: '#C98A4B'
    },
    slate: {
      name: 'Soft Indigo',
      bg1: '#EEF0FB',
      bg2: '#E4EAF8',
      card: '#FFFFFF',
      border: '#D5DCF0',
      text: '#141820',
      muted: '#525E75',
      accent: '#4C5BC0',
      success: '#3E9374',
      warning: '#C28238'
    },
    midnight: {
      name: 'Midnight',
      bg1: '#101216',
      bg2: '#181C24',
      card: '#1D222C',
      border: '#2D3442',
      text: '#F2F4F8',
      muted: '#9AA3B5',
      accent: '#7A88E8',
      success: '#56B38F',
      warning: '#DBA056'
    }
  };

  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawTabbyMark(ctx, x, y, size, accentColor) {
    roundRect(ctx, x, y, size, size, size * 0.25);
    ctx.fillStyle = accentColor;
    ctx.fill();

    // Minimalist cat silhouette in white
    const s = size / 64;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(18, 27);
    ctx.lineTo(22, 16);
    ctx.lineTo(30.5, 23.5);
    ctx.lineTo(33.5, 23.5);
    ctx.lineTo(42, 16);
    ctx.lineTo(46, 27);
    ctx.bezierCurveTo(47, 36, 44, 52, 32, 52);
    ctx.bezierCurveTo(20, 52, 17, 36, 18, 27);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(28, 22.5); ctx.lineTo(28, 27.5);
    ctx.moveTo(32, 21.5); ctx.lineTo(32, 27.5);
    ctx.moveTo(36, 22.5); ctx.lineTo(36, 27.5);
    ctx.stroke();

    ctx.fillStyle = '#141820';
    ctx.beginPath(); ctx.arc(25.5, 35.5, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(38.5, 35.5, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function wrapText(ctx, text, x, y, maxW, lineH) {
    const words = String(text || '').split(' ');
    let line = '';
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, curY);
        line = words[i];
        curY += lineH;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, curY);
    return curY;
  }

  /**
   * Render Shareable PNG Achievement / Challenge Card (1200 x 675)
   */
  function drawShareCard(canvas, opts) {
    const Store = window.TabbyStore;
    const Challenges = window.TabbyChallenges;
    const theme = CARD_THEMES[(opts && opts.theme) || 'alabaster'] || CARD_THEMES.alabaster;
    const focusMode = (opts && opts.focus) || 'streak'; // streak | challenge

    const W = 1200;
    const H = 675;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bg1);
    grad.addColorStop(1, theme.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle decorative corner glow
    ctx.fillStyle = theme.accent + '14';
    ctx.beginPath();
    ctx.arc(W - 90, 90, 220, 0, Math.PI * 2);
    ctx.fill();

    // Main outer rounded card
    roundRect(ctx, 48, 44, W - 96, H - 88, 28);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Brand header
    drawTabbyMark(ctx, 92, 86, 48, theme.accent);
    ctx.fillStyle = theme.text;
    ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('Tabby', 154, 110);
    ctx.fillStyle = theme.muted;
    ctx.font = '500 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('HABIT ACHIEVEMENT CARD', 154, 132);

    // Date pill top-right
    const dateLabel = Store.formatDisplayDate(Store.todayKey(), { month: 'short', day: 'numeric', year: 'numeric' });
    roundRect(ctx, W - 280, 90, 188, 38, 19);
    ctx.fillStyle = theme.bg1;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = theme.muted;
    ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(dateLabel, W - 186, 114);
    ctx.textAlign = 'left';

    const activeStreak = Store.getOverallActiveStreak();
    const bestStreak = Store.getBestOverallStreak();
    const ins30 = Store.getInsights(30);
    const totalLogs = Store.getAllTimeCompletedCount();
    const challenges = Challenges.getChallenges();
    const wonChallenge = challenges.find(c => c.completed) || challenges.find(c => c.joined) || challenges[0];
    const unlockedBadges = Challenges.getAchievements().filter(b => b.unlocked);

    // Hero Left Section
    if (focusMode === 'challenge' && wonChallenge) {
      ctx.fillStyle = theme.warning;
      ctx.font = '700 16px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(wonChallenge.completed ? '🏆 CHALLENGE COMPLETED' : '⚡ CHALLENGE IN PROGRESS', 92, 206);

      ctx.fillStyle = theme.text;
      ctx.font = '800 46px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(`${wonChallenge.icon} ${wonChallenge.title}`, 92, 266);

      ctx.fillStyle = theme.muted;
      ctx.font = '500 22px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      wrapText(ctx, `${wonChallenge.badgeName} · ${wonChallenge.progress}/${wonChallenge.target} days (${wonChallenge.pct}%) — ${wonChallenge.subtitle}`, 92, 314, 640, 32);
    } else {
      ctx.fillStyle = theme.success;
      ctx.font = '700 16px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText('🔥 STREAK MILESTONE', 92, 206);

      ctx.fillStyle = theme.text;
      ctx.font = '800 62px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(`${activeStreak}-Day Active Streak`, 92, 276);

      ctx.fillStyle = theme.muted;
      ctx.font = '500 22px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(`Best habit record: ${bestStreak} days · ${ins30.rate}% 30-day consistency`, 92, 322);
    }

    // 14-Day Mini Activity Bars on Right
    const barPanelX = 785;
    const barPanelY = 185;
    const barPanelW = 323;
    const barPanelH = 158;
    roundRect(ctx, barPanelX, barPanelY, barPanelW, barPanelH, 18);
    ctx.fillStyle = theme.bg1;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = theme.muted;
    ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('LAST 14 DAYS MOMENTUM', barPanelX + 20, barPanelY + 28);

    const series14 = Store.getPeriodSeries(14, 0);
    series14.forEach((d, idx) => {
      const bx = barPanelX + 20 + idx * 20.5;
      const maxH = 82;
      const bh = Math.max(6, Math.round((d.rate / 100) * maxH));
      const by = barPanelY + 132 - bh;
      roundRect(ctx, bx, by, 13, bh, 5);
      ctx.fillStyle = d.rate === 100 ? theme.success : (d.rate >= 50 ? theme.accent : theme.border);
      ctx.fill();
    });

    // Bottom 4 Stat Tiles + Unlocked Badges Row
    const stats = [
      { label: 'Active Streak', val: `${activeStreak} days` },
      { label: '30d Rate', val: `${ins30.rate}%` },
      { label: 'Check-Ins', val: `${totalLogs}` },
      { label: 'Badges Earned', val: `${unlockedBadges.length}/${Challenges.BADGE_DEFS.length}` }
    ];

    const tileW = 236;
    const gap = 24;
    stats.forEach((st, i) => {
      const tx = 92 + i * (tileW + gap);
      const ty = 390;
      roundRect(ctx, tx, ty, tileW, 102, 16);
      ctx.fillStyle = theme.bg1;
      ctx.fill();
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = theme.muted;
      ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(st.label, tx + 20, ty + 34);

      ctx.fillStyle = theme.text;
      ctx.font = '800 30px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(st.val, tx + 20, ty + 76);
    });

    // Footer Badges Strip
    ctx.fillStyle = theme.muted;
    ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    const badgeLabels = unlockedBadges.slice(0, 5).map(b => `${b.icon} ${b.title}`).join('   ·   ');
    ctx.fillText(badgeLabels || '✨ Building daily momentum in Tabby', 92, 558);

    ctx.textAlign = 'right';
    ctx.fillStyle = theme.accent;
    ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('Tracked with Tabby', W - 92, 558);
    ctx.textAlign = 'left';
  }

  /**
   * Render Stylized Progress Infographic Poster (1200 x 1540)
   */
  function drawProgressInfographic(canvas, opts) {
    const Store = window.TabbyStore;
    const Challenges = window.TabbyChallenges;
    const theme = CARD_THEMES[(opts && opts.theme) || 'alabaster'] || CARD_THEMES.alabaster;

    const W = 1200;
    const H = 1540;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const ins30 = Store.getInsights(30);
    const activeStreak = Store.getOverallActiveStreak();
    const bestStreak = Store.getBestOverallStreak();
    const totalLogs = Store.getAllTimeCompletedCount();
    const challenges = Challenges.getChallenges();
    const badges = Challenges.getAchievements();
    const timeline = Challenges.buildTimeline();

    // Background
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bg1);
    grad.addColorStop(1, theme.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Header Card
    roundRect(ctx, 48, 44, W - 96, 152, 24);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawTabbyMark(ctx, 84, 80, 64, theme.accent);
    ctx.fillStyle = theme.text;
    ctx.font = '800 34px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('Tabby Progress Infographic', 168, 108);
    ctx.fillStyle = theme.muted;
    ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText(`Journey from ${Store.formatShortDate(timeline.dayOne)} to ${Store.formatShortDate(Store.todayKey())} · ${Store.getHabits(false).length} active habits`, 168, 142);

    // 4 Hero KPIs
    const kpis = [
      { lbl: 'Active Streak', val: `${activeStreak} days`, sub: `Record: ${bestStreak}d`, col: theme.warning },
      { lbl: '30-Day Consistency', val: `${ins30.rate}%`, sub: `${ins30.completedCount}/${ins30.scheduledCount} done`, col: theme.accent },
      { lbl: 'Perfect Days', val: `${ins30.perfectDays}`, sub: 'Last 30 days', col: theme.success },
      { lbl: 'Total Check-Ins', val: `${totalLogs}`, sub: `${badges.filter(b => b.unlocked).length} badges unlocked`, col: theme.accent }
    ];
    kpis.forEach((k, i) => {
      const kx = 48 + i * 282;
      const ky = 220;
      roundRect(ctx, kx, ky, 260, 128, 20);
      ctx.fillStyle = theme.card;
      ctx.fill();
      ctx.strokeStyle = theme.border;
      ctx.stroke();

      ctx.fillStyle = theme.muted;
      ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(k.lbl, kx + 22, ky + 34);
      ctx.fillStyle = k.col;
      ctx.font = '800 34px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(k.val, kx + 22, ky + 78);
      ctx.fillStyle = theme.muted;
      ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(k.sub, kx + 22, ky + 106);
    });

    // 30-Day Consistency Visual Grid Card
    roundRect(ctx, 48, 372, 540, 320, 22);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.fillStyle = theme.text;
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('30-Day Completion Heatmap', 78, 414);

    ins30.series.forEach((d, idx) => {
      const col = idx % 10;
      const row = Math.floor(idx / 10);
      const cx = 78 + col * 48;
      const cy = 442 + row * 68;
      roundRect(ctx, cx, cy, 38, 52, 10);
      ctx.fillStyle = d.total === 0 ? theme.bg1 : (d.rate === 100 ? theme.success : (d.rate >= 50 ? theme.accent : (d.rate > 0 ? theme.accent + '44' : theme.border)));
      ctx.fill();

      ctx.fillStyle = (d.rate === 100 || d.rate >= 50) ? '#FFFFFF' : theme.muted;
      ctx.font = '700 12px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${d.rate}%`, cx + 19, cy + 31);
      ctx.textAlign = 'left';
    });

    // Category Breakdown Card
    roundRect(ctx, 612, 372, 540, 320, 22);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.fillStyle = theme.text;
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('Category Performance (30d)', 642, 414);

    ins30.categories.slice(0, 5).forEach((c, idx) => {
      const cy = 452 + idx * 46;
      ctx.fillStyle = theme.text;
      ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(`${c.emoji} ${c.label}`, 642, cy);
      ctx.textAlign = 'right';
      ctx.fillStyle = theme.muted;
      ctx.fillText(`${c.rate}% (${c.done}/${c.total})`, 1122, cy);
      ctx.textAlign = 'left';

      roundRect(ctx, 642, cy + 10, 480, 10, 5);
      ctx.fillStyle = theme.bg1;
      ctx.fill();
      if (c.rate > 0) {
        roundRect(ctx, 642, cy + 10, Math.max(12, Math.round((c.rate / 100) * 480)), 10, 5);
        ctx.fillStyle = c.color;
        ctx.fill();
      }
    });

    // Top Habits Leaderboard Card
    roundRect(ctx, 48, 716, 540, 400, 22);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.fillStyle = theme.text;
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('Top Habit Streaks', 78, 758);

    ins30.leaderboard.slice(0, 5).forEach((row, idx) => {
      const ry = 798 + idx * 60;
      roundRect(ctx, 78, ry, 480, 48, 12);
      ctx.fillStyle = theme.bg1;
      ctx.fill();

      ctx.fillStyle = theme.text;
      ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(`${row.habit.icon}  ${row.habit.name}`, 96, ry + 29);

      ctx.textAlign = 'right';
      ctx.fillStyle = theme.accent;
      ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(`🔥 ${row.currentStreak}d  ·  ${row.rate}%`, 540, ry + 29);
      ctx.textAlign = 'left';
    });

    // Challenges & Badges Card
    roundRect(ctx, 612, 716, 540, 400, 22);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.fillStyle = theme.text;
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('Challenges & Achievement Badges', 642, 758);

    challenges.slice(0, 3).forEach((ch, idx) => {
      const cy = 794 + idx * 62;
      roundRect(ctx, 642, cy, 480, 50, 12);
      ctx.fillStyle = theme.bg1;
      ctx.fill();

      ctx.fillStyle = theme.text;
      ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(`${ch.icon}  ${ch.title}`, 660, cy + 30);

      ctx.textAlign = 'right';
      ctx.fillStyle = ch.completed ? theme.success : theme.accent;
      ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(ch.completed ? 'WON ✓' : `${ch.progress}/${ch.target} (${ch.pct}%)`, 1104, cy + 30);
      ctx.textAlign = 'left';
    });

    ctx.fillStyle = theme.muted;
    ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('UNLOCKED MILESTONES', 642, 1006);

    const unlocked = badges.filter(b => b.unlocked);
    unlocked.slice(0, 4).forEach((b, idx) => {
      const bx = 642 + idx * 122;
      roundRect(ctx, bx, 1022, 112, 70, 12);
      ctx.fillStyle = theme.bg1;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = '24px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(b.icon, bx + 56, 1054);
      ctx.fillStyle = theme.text;
      ctx.font = '600 11.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(b.title, bx + 56, 1078);
      ctx.textAlign = 'left';
    });

    // Journey Highlights Timeline Strip
    roundRect(ctx, 48, 1140, W - 96, 300, 22);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.stroke();

    ctx.fillStyle = theme.text;
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('Habit Journey Highlights', 78, 1184);

    timeline.events.slice(0, 4).forEach((ev, idx) => {
      const ey = 1216 + idx * 52;
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(88, ey + 14, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = theme.muted;
      ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(Store.formatShortDate(ev.dateKey), 110, ey + 19);

      ctx.fillStyle = theme.text;
      ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(`${ev.icon} ${ev.title}`, 200, ey + 19);

      ctx.fillStyle = theme.muted;
      ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
      ctx.fillText(ev.detail.slice(0, 68) + (ev.detail.length > 68 ? '…' : ''), 530, ey + 19);
    });

    // Footer
    ctx.fillStyle = theme.muted;
    ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText('Generated locally by Tabby — Daily Habit Tracker', 48, 1492);
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.accent;
    ctx.fillText(Store.formatDisplayDate(Store.todayKey()), W - 48, 1492);
    ctx.textAlign = 'left';
  }

  function downloadCanvasPng(canvas, filename) {
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function copyCanvasPng(canvas) {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      return false;
    }
    return new Promise(resolve => {
      canvas.toBlob(async blob => {
        if (!blob) return resolve(false);
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          resolve(true);
        } catch (e) {
          resolve(false);
        }
      }, 'image/png');
    });
  }

  window.TabbyExport = {
    CARD_THEMES,
    drawShareCard,
    drawProgressInfographic,
    downloadCanvasPng,
    copyCanvasPng
  };
})();
