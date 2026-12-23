/* ==========================================================================
   Tabby — Interactive "How to Use Tabby" 7-Card Guide Engine
   Powers the embeddable 7-card overview on Home and the interactive card tour
   accessible from every page around the app.
   ========================================================================== */

(function () {
  const { icon, escapeHtml, hexToRgba } = window.TabbyUI;
  const GUIDE_HIDDEN_KEY = 'tabby_guide_hidden_v1';

  const GUIDE_CARDS = [
    {
      id: 'home',
      step: '01',
      route: 'home',
      pageLabel: 'Home',
      icon: 'home',
      color: '#5B6AD0',
      title: 'Check In Daily',
      summary: 'Tap any habit to mark it done, adjust counted targets with + / − steppers, or log quickly with optional notes.',
      tip: 'Your progress ring and active streak update immediately after every log.',
      ctaLabel: 'Open Home'
    },
    {
      id: 'add-habit',
      step: '02',
      route: 'add-habit',
      pageLabel: 'Add Habit',
      icon: 'add',
      color: '#4B9B7E',
      title: 'Create Custom Habits',
      summary: 'Set habit name, category, frequency (daily, weekdays, weekends, or custom days), preferred time, and difficulty.',
      tip: 'Pick Yes/No check-ins or measurable targets like glasses, minutes, or pages.',
      ctaLabel: 'Add a Habit'
    },
    {
      id: 'habits',
      step: '03',
      route: 'habits',
      pageLabel: 'Habits',
      icon: 'habits',
      color: '#5388C4',
      title: 'Manage Your Library',
      summary: 'Search habits, filter by category, inspect 14-day dot strips, sort by top streaks, or edit and archive routines.',
      tip: 'Archiving pauses a habit without erasing its past streak history.',
      ctaLabel: 'View Habits'
    },
    {
      id: 'calendar',
      step: '04',
      route: 'calendar',
      pageLabel: 'Calendar',
      icon: 'calendar',
      color: '#6D68B8',
      title: 'Spot Patterns on Calendar',
      summary: 'See completed days (✓), partial progress, missed days (×), and connected streak runs across the whole month.',
      tip: 'Click any past date to update check-ins or write a daily reflection note.',
      ctaLabel: 'Open Calendar'
    },
    {
      id: 'coach',
      step: '05',
      route: 'insights',
      pageLabel: 'Coach',
      icon: 'spark',
      color: '#C98A4B',
      title: 'Adapt With Your Coach',
      summary: 'When a habit slips, Coach suggests lighter schedules, better times, or habit stacks. On streaks, it unlocks level-ups.',
      tip: 'Apply any Coach adjustment in one tap from Home check-ins or Insights.',
      ctaLabel: 'View Coach Tips'
    },
    {
      id: 'insights',
      step: '06',
      route: 'insights',
      pageLabel: 'Insights',
      icon: 'trophy',
      color: '#BF6B84',
      title: 'Challenges, Badges & Export',
      summary: 'Track streak growth and weekly trends, join challenges, unlock animated badges, and export PNG cards or infographics.',
      tip: 'Scroll your Habit Journey Timeline from Day One to review milestones.',
      ctaLabel: 'Open Insights'
    },
    {
      id: 'sync',
      step: '07',
      route: 'login',
      pageLabel: 'Account & Backup',
      icon: 'restore',
      color: '#4E9494',
      title: 'Sync & Back Up Anywhere',
      summary: 'Sign in with Supabase from the sidebar to sync habits across devices, or stay local in Guest Mode with JSON backups.',
      tip: 'Switch light or dark theme anytime from the bottom of the sidebar.',
      ctaLabel: 'Account Settings'
    }
  ];

  function isHomeGuideHidden() {
    try {
      return localStorage.getItem(GUIDE_HIDDEN_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function setHomeGuideHidden(hidden) {
    try {
      if (hidden) localStorage.setItem(GUIDE_HIDDEN_KEY, '1');
      else localStorage.removeItem(GUIDE_HIDDEN_KEY);
    } catch (e) {}
  }

  function getCardIndexForRoute(route) {
    const exactId = GUIDE_CARDS.findIndex(c => c.id === route);
    if (exactId >= 0) return exactId;
    const byRoute = GUIDE_CARDS.findIndex(c => c.route === route);
    return byRoute >= 0 ? byRoute : 0;
  }

  function renderGuideCardHtml(card, opts) {
    const compact = Boolean(opts && opts.compact);
    const active = Boolean(opts && opts.active);
    const SB = window.TabbySupabase;
    const isAuth = SB && SB.isAuthenticated();
    const btnLabel = card.id === 'sync' && isAuth ? 'Export JSON' : card.ctaLabel;
    const btnAction = card.id === 'sync' && isAuth ? 'data-guide-export="1"' : `data-guide-go="${escapeHtml(card.route)}"`;

    return `<article class="guide-card ${compact ? 'compact' : ''} ${active ? 'is-focused' : ''}" style="--guide-color:${escapeHtml(card.color)}">
      <div class="guide-card-top">
        <span class="guide-step-pill" style="background:${hexToRgba(card.color, 0.13)};color:${escapeHtml(card.color)}">${card.step} · ${escapeHtml(card.pageLabel)}</span>
        <span class="guide-card-icon" style="color:${escapeHtml(card.color)}">${icon(card.icon)}</span>
      </div>
      <h3 class="guide-card-title">${escapeHtml(card.title)}</h3>
      <p class="guide-card-desc">${escapeHtml(card.summary)}</p>
      <div class="guide-card-tip">${escapeHtml(card.tip)}</div>
      <div class="guide-card-foot">
        <button type="button" class="card-link" ${btnAction}>${escapeHtml(btnLabel)} →</button>
      </div>
    </article>`;
  }

  function renderHomeSection(isEmptyWorkspace) {
    const hidden = isHomeGuideHidden();
    if (hidden) {
      return `<section class="card card-compact guide-collapsed-bar" aria-label="How to use Tabby">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:10px">
            <span class="habit-emoji-badge" style="width:32px;height:32px;font-size:15px;border-radius:9px;background:var(--accent-soft);color:var(--accent)">${icon('guide')}</span>
            <div>
              <div style="font-size:13.5px;font-weight:650;color:var(--text)">How to Use Tabby · 7 Quick Cards</div>
              <div style="font-size:12px;color:var(--text-muted)">Need a refresher on Habits, Calendar, Coach, Challenges, or Sync?</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <button type="button" class="btn btn-secondary btn-sm" id="guide-open-tour">${icon('guide')} Open Tour</button>
            <button type="button" class="btn btn-primary btn-sm" id="guide-show-cards">Show 7 Cards</button>
          </div>
        </div>
      </section>`;
    }

    return `<section class="card guide-section" aria-label="How to use Tabby">
      <div class="card-header" style="margin-bottom:14px">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <h2 class="card-title">${icon('guide')} How to Use Tabby</h2>
          <span class="meta-pill">7 quick cards</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <button type="button" class="btn btn-secondary btn-sm" id="guide-open-tour">Interactive Tour</button>
          ${!isEmptyWorkspace ? `<button type="button" class="btn btn-secondary btn-sm" id="guide-hide-cards">Hide</button>` : `<button type="button" class="card-link" id="guide-hide-cards">Collapse</button>`}
        </div>
      </div>

      <div class="guide-grid">
        ${GUIDE_CARDS.map(card => renderGuideCardHtml(card)).join('')}
      </div>
    </section>`;
  }

  function bindHomeSection(container, app, onToggle) {
    const tourBtn = container.querySelector('#guide-open-tour');
    if (tourBtn) {
      tourBtn.addEventListener('click', () => app.openGuideModal('home'));
    }

    const showBtn = container.querySelector('#guide-show-cards');
    if (showBtn) {
      showBtn.addEventListener('click', () => {
        setHomeGuideHidden(false);
        if (typeof onToggle === 'function') onToggle();
      });
    }

    const hideBtn = container.querySelector('#guide-hide-cards');
    if (hideBtn) {
      hideBtn.addEventListener('click', () => {
        setHomeGuideHidden(true);
        if (typeof onToggle === 'function') onToggle();
      });
    }

    container.querySelectorAll('[data-guide-go]').forEach(btn => {
      btn.addEventListener('click', () => {
        const route = btn.getAttribute('data-guide-go');
        if (route === 'add-habit' && window.TabbyPages['add-habit']) {
          window.TabbyPages['add-habit'].resetDraftForEdit(null);
        }
        app.navigate(route);
      });
    });

    container.querySelectorAll('[data-guide-export]').forEach(btn => {
      btn.addEventListener('click', () => app.exportData());
    });
  }

  function openModal(app, focusRoute) {
    const backdrop = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    const footerEl = document.getElementById('modal-footer');
    if (!backdrop || !titleEl || !bodyEl || !footerEl) return;

    const modalCard = backdrop.querySelector('.modal-card');
    if (modalCard) modalCard.classList.add('modal-wide');

    let activeIdx = getCardIndexForRoute(focusRoute || 'home');
    let viewMode = 'spotlight'; // spotlight | all

    function close() {
      backdrop.hidden = true;
      if (modalCard) modalCard.classList.remove('modal-wide');
    }

    function renderModal() {
      const card = GUIDE_CARDS[activeIdx];
      const SB = window.TabbySupabase;
      const isAuth = SB && SB.isAuthenticated();
      const ctaLabel = card.id === 'sync' && isAuth ? 'Export Backup JSON' : card.ctaLabel;

      titleEl.textContent = 'How to Use Tabby · 7-Card App Guide';

      bodyEl.innerHTML = `
        <div class="export-controls-row" style="margin-bottom:14px">
          <div class="guide-step-dots" role="tablist" aria-label="Guide steps">
            ${GUIDE_CARDS.map((c, idx) => `
              <button type="button" class="guide-dot-btn ${viewMode === 'spotlight' && idx === activeIdx ? 'active' : ''}" data-guide-step="${idx}" title="${escapeHtml(c.title)}">
                <span>${c.step}</span>
                <span class="guide-dot-lbl">${escapeHtml(c.pageLabel)}</span>
              </button>
            `).join('')}
          </div>
          <div class="pill-group" role="tablist" aria-label="Guide layout mode">
            <button type="button" class="pill-btn ${viewMode === 'spotlight' ? 'active' : ''}" data-guide-mode="spotlight">Card View</button>
            <button type="button" class="pill-btn ${viewMode === 'all' ? 'active' : ''}" data-guide-mode="all">All 7 Cards</button>
          </div>
        </div>

        ${viewMode === 'spotlight' ? `
          <div class="guide-spotlight-card" style="--guide-color:${escapeHtml(card.color)}">
            <div class="guide-spotlight-head">
              <div style="display:flex;align-items:center;gap:12px">
                <span class="guide-spotlight-icon" style="background:${hexToRgba(card.color, 0.14)};color:${escapeHtml(card.color)}">${icon(card.icon)}</span>
                <div>
                  <span class="guide-step-pill" style="background:${hexToRgba(card.color, 0.13)};color:${escapeHtml(card.color)}">Card ${card.step} of ${GUIDE_CARDS.length} · ${escapeHtml(card.pageLabel)}</span>
                  <h4 class="guide-spotlight-title">${escapeHtml(card.title)}</h4>
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="gm-go-page">${escapeHtml(ctaLabel)} →</button>
            </div>
            <p class="guide-spotlight-desc">${escapeHtml(card.summary)}</p>
            <div class="guide-spotlight-tip">
              <strong>Pro tip:</strong> ${escapeHtml(card.tip)}
            </div>
          </div>
        ` : `
          <div class="guide-modal-cards-scroll">
            <div class="guide-grid guide-grid-modal">
              ${GUIDE_CARDS.map((c, idx) => renderGuideCardHtml(c, { compact: true, active: idx === activeIdx })).join('')}
            </div>
          </div>
        `}
      `;

      footerEl.innerHTML = viewMode === 'spotlight' ? `
        <button type="button" class="btn btn-secondary btn-sm" id="gm-prev" ${activeIdx === 0 ? 'disabled' : ''}>← Previous</button>
        <span style="margin-right:auto;margin-left:4px;font-size:12px;color:var(--text-muted);align-self:center">Step ${activeIdx + 1} / ${GUIDE_CARDS.length}</span>
        <button type="button" class="btn btn-secondary btn-sm" id="gm-close">Done</button>
        ${activeIdx < GUIDE_CARDS.length - 1
          ? `<button type="button" class="btn btn-primary btn-sm" id="gm-next">Next Card →</button>`
          : `<button type="button" class="btn btn-primary btn-sm" id="gm-finish">Start Tracking</button>`}
      ` : `
        <button type="button" class="btn btn-primary btn-sm" id="gm-close">Done</button>
      `;

      bodyEl.querySelectorAll('[data-guide-step]').forEach(btn => {
        btn.addEventListener('click', () => {
          activeIdx = Number(btn.getAttribute('data-guide-step'));
          viewMode = 'spotlight';
          renderModal();
        });
      });

      bodyEl.querySelectorAll('[data-guide-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
          viewMode = btn.getAttribute('data-guide-mode');
          renderModal();
        });
      });

      bodyEl.querySelectorAll('[data-guide-go]').forEach(btn => {
        btn.addEventListener('click', () => {
          const route = btn.getAttribute('data-guide-go');
          close();
          if (route === 'add-habit' && window.TabbyPages['add-habit']) {
            window.TabbyPages['add-habit'].resetDraftForEdit(null);
          }
          app.navigate(route);
        });
      });

      bodyEl.querySelectorAll('[data-guide-export]').forEach(btn => {
        btn.addEventListener('click', () => {
          close();
          app.exportData();
        });
      });

      const goPageBtn = document.getElementById('gm-go-page');
      if (goPageBtn) {
        goPageBtn.addEventListener('click', () => {
          close();
          if (card.id === 'sync' && isAuth) {
            app.exportData();
          } else {
            if (card.route === 'add-habit' && window.TabbyPages['add-habit']) {
              window.TabbyPages['add-habit'].resetDraftForEdit(null);
            }
            app.navigate(card.route);
          }
        });
      }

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
      }

      const finishBtn = document.getElementById('gm-finish');
      if (finishBtn) {
        finishBtn.addEventListener('click', () => {
          close();
          const hasHabits = window.TabbyStore && window.TabbyStore.getHabits(false).length > 0;
          if (!hasHabits) {
            if (window.TabbyPages['add-habit']) window.TabbyPages['add-habit'].resetDraftForEdit(null);
            app.navigate('add-habit');
          }
        });
      }

      const closeBtn = document.getElementById('gm-close');
      if (closeBtn) closeBtn.addEventListener('click', close);
    }

    renderModal();
    backdrop.hidden = false;
  }

  window.TabbyGuide = {
    GUIDE_CARDS,
    isHomeGuideHidden,
    setHomeGuideHidden,
    getCardIndexForRoute,
    renderHomeSection,
    bindHomeSection,
    openModal
  };
})();
