/* ==========================================================================
   Tabby — First-Login Interactive Card Infographic Guide
   Automatically walks first-time users card-by-card with "Next", then stays
   accessible anytime via the single top-bar icon.
   ========================================================================== */

(function () {
  const { icon, escapeHtml, hexToRgba } = window.TabbyUI;
  const ONBOARDING_SEEN_KEY = 'tabby_onboarding_seen_v1';

  const GUIDE_CARDS = [
    {
      id: 'home',
      step: '01',
      route: 'home',
      pageLabel: 'Home',
      color: '#5B6AD0',
      title: 'Check In Daily on Home',
      summary: 'Tap any habit row to mark it complete, use + / − steppers for counted targets, or log quickly with optional notes in Quick Log.',
      tip: 'Your completion ring, active streak, and 7-day snapshot update instantly with every check-in.'
    },
    {
      id: 'add-habit',
      step: '02',
      route: 'add-habit',
      pageLabel: 'Add Habit',
      color: '#4B9B7E',
      title: 'Create Custom Habits',
      summary: 'Choose a habit name, category, preferred time of day, difficulty, and schedule (daily, weekdays, weekends, or custom days).',
      tip: 'Track simple Yes/No habits or measurable targets like glasses, pages, or focus minutes.'
    },
    {
      id: 'habits',
      step: '03',
      route: 'habits',
      pageLabel: 'Habits',
      color: '#5388C4',
      title: 'Organize Your Habit Library',
      summary: 'Search and filter habits by category or status, sort by top streak or 30-day rate, and inspect 14-day mini dot heatmaps.',
      tip: 'Archive a habit whenever you want a break without losing its historical streak data.'
    },
    {
      id: 'calendar',
      step: '04',
      route: 'calendar',
      pageLabel: 'Calendar',
      color: '#6D68B8',
      title: 'Track Streaks & Daily Notes',
      summary: 'Spot completed days (✓), partial progress, missed days (×), and connected streak runs across the whole month.',
      tip: 'Click any date cell to edit past logs or jot down a quick reflection note.'
    },
    {
      id: 'coach',
      step: '05',
      route: 'insights',
      pageLabel: 'Coach',
      color: '#C98A4B',
      title: 'Adapt With Habit Coach',
      summary: 'If a routine slips, Coach suggests lighter frequencies, new reminder times, or habit-stacking pairs. On strong runs, it suggests level-ups.',
      tip: 'Apply any Coach adjustment in a single click directly from check-in banners or Insights.'
    },
    {
      id: 'insights',
      step: '06',
      route: 'insights',
      pageLabel: 'Insights',
      color: '#BF6B84',
      title: 'Trends, Challenges & PNG Cards',
      summary: 'Explore streak growth and behavioral charts, join challenges, unlock animated badges, browse your Day-One timeline, and export PNG cards.',
      tip: 'Generate shareable achievement PNG cards or full progress infographics anytime from Insights.'
    },
    {
      id: 'sync',
      step: '07',
      route: 'login',
      pageLabel: 'Cloud & Backup',
      color: '#4E9494',
      title: 'Sync Across Devices Anytime',
      summary: 'Sign in with Supabase to keep habits, logs, challenges, and timelines synced everywhere — or stay local in Guest Mode with JSON export.',
      tip: 'Tap the icon in the top bar anytime whenever you want to revisit these cards.'
    }
  ];

  function getIdentityKey() {
    const SB = window.TabbySupabase;
    if (SB && SB.isAuthenticated()) {
      const u = SB.getUser();
      if (u && u.id) return `user:${u.id}`;
    }
    return 'guest';
  }

  function readSeenMap() {
    try {
      const raw = localStorage.getItem(ONBOARDING_SEEN_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) {}
    return {};
  }

  function hasSeenOnboarding() {
    const map = readSeenMap();
    return Boolean(map[getIdentityKey()]);
  }

  function markOnboardingSeen() {
    try {
      const map = readSeenMap();
      map[getIdentityKey()] = true;
      localStorage.setItem(ONBOARDING_SEEN_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function clearOnboardingForKey(identityKey) {
    try {
      const map = readSeenMap();
      if (identityKey && Object.prototype.hasOwnProperty.call(map, identityKey)) {
        delete map[identityKey];
        localStorage.setItem(ONBOARDING_SEEN_KEY, JSON.stringify(map));
      }
    } catch (e) {}
  }

  function maybeShowFirstTimeOnboarding(app) {
    if (hasSeenOnboarding()) return false;
    markOnboardingSeen();
    openModal(app, 'home', { isOnboarding: true });
    return true;
  }

  function getCardIndexForRoute(route) {
    const exactId = GUIDE_CARDS.findIndex(c => c.id === route);
    if (exactId >= 0) return exactId;
    const byRoute = GUIDE_CARDS.findIndex(c => c.route === route);
    return byRoute >= 0 ? byRoute : 0;
  }

  function renderInfographicVisual(cardId) {
    switch (cardId) {
      case 'home':
        return `<div class="infog-scene">
          <div class="infog-ring-panel">
            <svg width="78" height="78" viewBox="0 0 78 78" aria-hidden="true">
              <circle cx="39" cy="39" r="31" fill="none" stroke="var(--border)" stroke-width="7"/>
              <circle cx="39" cy="39" r="31" fill="none" stroke="#5B6AD0" stroke-width="7" stroke-linecap="round"
                stroke-dasharray="194.7" stroke-dashoffset="48.7" transform="rotate(-90 39 39)"/>
              <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" fill="var(--text)" font-size="16" font-weight="800">75%</text>
            </svg>
            <div class="infog-mini-caption">Today's Ring</div>
          </div>
          <div class="infog-stack">
            <div class="infog-mock-row done">
              <span class="infog-check">✓</span>
              <span class="infog-mock-txt">🚶 Morning Walk</span>
              <span class="infog-pill green">🔥 7d</span>
            </div>
            <div class="infog-mock-row">
              <span class="infog-dot-box">💧</span>
              <span class="infog-mock-txt">Drink Water</span>
              <span class="infog-stepper">− <strong>6/8</strong> +</span>
            </div>
            <div class="infog-mock-row muted">
              <span>⚡ Quick Log · “Morning sprint done”</span>
            </div>
          </div>
        </div>`;

      case 'add-habit':
        return `<div class="infog-scene">
          <div class="infog-builder-flow">
            <div class="infog-chip-grid">
              <span class="infog-chip accent">📚 Read Pages</span>
              <span class="infog-chip">🎯 Category: Learning</span>
              <span class="infog-chip">📅 Mon–Fri · Daily</span>
              <span class="infog-chip">🌙 Evening · Medium</span>
              <span class="infog-chip green">123 Goal: 20 pages</span>
            </div>
            <div class="infog-flow-arrow" aria-hidden="true">→</div>
            <div class="infog-result-card">
              <div style="font-size:20px">📚</div>
              <div style="font-weight:700;font-size:13px;color:var(--text)">Read Pages</div>
              <div style="font-size:11px;color:var(--text-muted)">Ready to track today</div>
            </div>
          </div>
        </div>`;

      case 'habits':
        return `<div class="infog-scene">
          <div class="infog-library-mock">
            <div class="infog-filter-bar">
              <span class="infog-pill accent">All Categories</span>
              <span class="infog-pill">Sort: Streak</span>
              <span class="infog-pill">Edit / Archive</span>
            </div>
            <div class="infog-heatmap-row">
              <span style="font-size:12px;font-weight:650;color:var(--text)">🧘 Mindful Breathing</span>
              <span class="infog-pill green">92% · 14d</span>
            </div>
            <div class="infog-dots-strip" aria-hidden="true">
              <span class="on"></span><span class="on"></span><span class="part"></span><span class="on"></span><span class="on"></span><span class="on"></span><span class="on"></span>
              <span class="off"></span><span class="on"></span><span class="on"></span><span class="on"></span><span class="on"></span><span class="on"></span><span class="on"></span>
            </div>
          </div>
        </div>`;

      case 'calendar':
        return `<div class="infog-scene">
          <div class="infog-cal-mock">
            <div class="infog-cal-cells">
              <span class="infog-cal-cell done">✓<small>14</small></span>
              <span class="infog-cal-cell done">✓<small>15</small></span>
              <span class="infog-cal-cell part">•<small>16</small></span>
              <span class="infog-cal-cell done">✓<small>17</small></span>
              <span class="infog-cal-cell done streak">✓<small>18</small></span>
              <span class="infog-cal-cell done streak">✓<small>19</small></span>
              <span class="infog-cal-cell missed">×<small>20</small></span>
            </div>
            <div class="infog-cal-legend-row">
              <span><i style="background:var(--success)"></i>Completed</span>
              <span><i style="background:var(--accent)"></i>Partial</span>
              <span><i style="background:var(--danger)"></i>Missed</span>
              <span class="infog-pill" style="margin-left:auto">📝 Reflection notes</span>
            </div>
          </div>
        </div>`;

      case 'coach':
        return `<div class="infog-scene">
          <div class="infog-coach-split">
            <div class="infog-coach-col warn">
              <div class="infog-coach-tag">When Slipping</div>
              <div class="infog-coach-item">• Ease to 4 best days/wk</div>
              <div class="infog-coach-item">• Shift reminder to 08:15</div>
              <div class="infog-coach-item">• Stack with anchor habit</div>
            </div>
            <div class="infog-coach-col good">
              <div class="infog-coach-tag">When Thriving</div>
              <div class="infog-coach-item">• Upgrade goal / difficulty</div>
              <div class="infog-coach-item">• Streak milestones 🔥</div>
              <div class="infog-coach-item">• Unlock reward breaks 🎁</div>
            </div>
          </div>
        </div>`;

      case 'insights':
        return `<div class="infog-scene">
          <div class="infog-insights-mock">
            <div class="infog-mini-bars" aria-hidden="true">
              <span style="height:40%"></span>
              <span style="height:58%"></span>
              <span style="height:50%"></span>
              <span style="height:74%"></span>
              <span style="height:86%" class="hi"></span>
              <span style="height:95%" class="hi"></span>
            </div>
            <div class="infog-badge-col">
              <div class="infog-badge-chip"><span>🏆</span> 7-Day Challenge</div>
              <div class="infog-badge-chip"><span>🔥</span> Animated Badges</div>
              <div class="infog-badge-chip"><span>🖼️</span> Share PNG &amp; Infographic</div>
            </div>
          </div>
        </div>`;

      case 'sync':
      default:
        return `<div class="infog-scene">
          <div class="infog-sync-diagram">
            <div class="infog-sync-node">
              <strong>💻 This Browser</strong>
              <span>Guest or Signed In</span>
            </div>
            <div class="infog-sync-arrows" aria-hidden="true">⇄</div>
            <div class="infog-sync-node cloud">
              <strong>☁️ Supabase Cloud</strong>
              <span>Real-time Sync</span>
            </div>
            <div class="infog-sync-arrows" aria-hidden="true">⇄</div>
            <div class="infog-sync-node">
              <strong>📱 Any Device</strong>
              <span>+ JSON Export</span>
            </div>
          </div>
        </div>`;
    }
  }

  function openModal(app, focusRoute, opts) {
    const backdrop = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    const footerEl = document.getElementById('modal-footer');
    if (!backdrop || !titleEl || !bodyEl || !footerEl) return;

    const isOnboarding = Boolean(opts && opts.isOnboarding);
    const modalCard = backdrop.querySelector('.modal-card');
    if (modalCard) modalCard.classList.add('modal-wide');

    let activeIdx = isOnboarding ? 0 : getCardIndexForRoute(focusRoute || 'home');

    function cleanupKeyListener() {
      document.removeEventListener('keydown', onKeyDown);
    }

    function close() {
      cleanupKeyListener();
      backdrop.hidden = true;
      if (modalCard) modalCard.classList.remove('modal-wide');
    }

    function onKeyDown(e) {
      if (backdrop.hidden) {
        cleanupKeyListener();
        return;
      }
      if (e.key === 'Escape') {
        cleanupKeyListener();
      } else if (e.key === 'ArrowRight' && activeIdx < GUIDE_CARDS.length - 1) {
        activeIdx++;
        renderModal();
      } else if (e.key === 'ArrowLeft' && activeIdx > 0) {
        activeIdx--;
        renderModal();
      }
    }

    cleanupKeyListener();
    document.addEventListener('keydown', onKeyDown);

    function renderModal() {
      const card = GUIDE_CARDS[activeIdx];
      const hasHabits = window.TabbyStore && window.TabbyStore.getHabits(false).length > 0;
      const isLast = activeIdx === GUIDE_CARDS.length - 1;
      const pct = Math.round(((activeIdx + 1) / GUIDE_CARDS.length) * 100);

      titleEl.textContent = isOnboarding ? 'Welcome to Tabby · Quick How-To' : 'How to Use Tabby';

      bodyEl.innerHTML = `
        <div class="infog-progress-head">
          <div class="infog-progress-meta">
            <span class="guide-step-pill" style="background:${hexToRgba(card.color, 0.14)};color:${escapeHtml(card.color)}">Card ${card.step} of 0${GUIDE_CARDS.length} · ${escapeHtml(card.pageLabel)}</span>
            <span class="tabular" style="font-size:12px;color:var(--text-muted);font-weight:600">${pct}%</span>
          </div>
          <div class="infog-progress-track" role="progressbar" aria-valuemin="1" aria-valuemax="${GUIDE_CARDS.length}" aria-valuenow="${activeIdx + 1}">
            <div class="infog-progress-fill" style="width:${pct}%;background:${escapeHtml(card.color)}"></div>
          </div>
        </div>

        <div class="guide-spotlight-card infog-card-stage" style="--guide-color:${escapeHtml(card.color)}">
          ${renderInfographicVisual(card.id)}

          <div class="infog-copy">
            <h4 class="guide-spotlight-title">${escapeHtml(card.title)}</h4>
            <p class="guide-spotlight-desc">${escapeHtml(card.summary)}</p>
            <div class="guide-spotlight-tip">
              <strong>Tip:</strong> ${escapeHtml(card.tip)}
            </div>
          </div>
        </div>

        <div class="infog-dots-row" role="tablist" aria-label="Infographic cards">
          ${GUIDE_CARDS.map((c, idx) => `
            <button type="button" class="infog-step-dot ${idx === activeIdx ? 'active' : idx < activeIdx ? 'visited' : ''}" data-guide-step="${idx}" aria-label="Card ${c.step}: ${escapeHtml(c.pageLabel)}" title="${escapeHtml(c.title)}">
              ${c.step}
            </button>
          `).join('')}
        </div>
      `;

      footerEl.innerHTML = `
        <button type="button" class="btn btn-secondary btn-sm" id="gm-skip" style="margin-right:auto">${isOnboarding ? 'Skip' : 'Close'}</button>
        <button type="button" class="btn btn-secondary btn-sm" id="gm-prev" ${activeIdx === 0 ? 'disabled' : ''}>← Back</button>
        ${!isLast
          ? `<button type="button" class="btn btn-primary btn-sm" id="gm-next">Next (${activeIdx + 1}/${GUIDE_CARDS.length}) →</button>`
          : `<button type="button" class="btn btn-primary btn-sm" id="gm-finish">${hasHabits ? 'Done ✓' : 'Add Your First Habit →'}</button>`}
      `;

      bodyEl.querySelectorAll('[data-guide-step]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeIdx = Number(btn.getAttribute('data-guide-step'));
          renderModal();
        });
      });

      const skipBtn = document.getElementById('gm-skip');
      if (skipBtn) skipBtn.addEventListener('click', close);

      const prevBtn = document.getElementById('gm-prev');
      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          if (activeIdx > 0) {
            activeIdx--;
            renderModal();
          }
        });
      }

      const nextBtn = document.getElementById('gm-next');
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          if (activeIdx < GUIDE_CARDS.length - 1) {
            activeIdx++;
            renderModal();
          }
        });
        nextBtn.focus();
      }

      const finishBtn = document.getElementById('gm-finish');
      if (finishBtn) {
        finishBtn.addEventListener('click', () => {
          close();
          if (!hasHabits) {
            if (window.TabbyPages['add-habit']) window.TabbyPages['add-habit'].resetDraftForEdit(null);
            app.navigate('add-habit');
          }
        });
        finishBtn.focus();
      }
    }

    renderModal();
    backdrop.hidden = false;
  }

  window.TabbyGuide = {
    GUIDE_CARDS,
    getCardIndexForRoute,
    hasSeenOnboarding,
    markOnboardingSeen,
    clearOnboardingForKey,
    maybeShowFirstTimeOnboarding,
    openModal
  };
})();
