/* ==========================================================================
   Tabby — Habits Library Page
   Search, filter, sort, view 14-day strips, log today, edit, archive & delete
   ========================================================================== */

(function () {
  const { icon, escapeHtml, hexToRgba } = window.TabbyUI;
  const Store = window.TabbyStore;

  let searchQuery = '';
  let categoryFilter = 'all';
  let viewStatus = 'active'; // active | archived | all
  let sortBy = 'streak';     // streak | rate | name | recent

  function render(container, app) {
    const tKey = Store.todayKey();
    const allHabits = Store.getHabits(true);
    const activeCount = allHabits.filter(h => !h.archived).length;
    const archivedCount = allHabits.filter(h => h.archived).length;

    let filtered = allHabits.filter(h => {
      if (viewStatus === 'active' && h.archived) return false;
      if (viewStatus === 'archived' && !h.archived) return false;
      if (categoryFilter !== 'all' && h.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${h.name} ${h.description} ${h.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Decorate with computed metrics
    let cards = filtered.map(h => ({
      habit: h,
      streaks: Store.getHabitStreaks(h.id),
      rate30: Store.getHabitCompletionRate(h.id, 30),
      totalLogs: Store.getHabitTotalLogs(h.id),
      todayLog: Store.getLog(tKey, h.id),
      scheduledToday: Store.isHabitScheduledOn(h, tKey)
    }));

    cards.sort((a, b) => {
      if (sortBy === 'streak') return b.streaks.current - a.streaks.current || b.rate30.rate - a.rate30.rate;
      if (sortBy === 'rate') return b.rate30.rate - a.rate30.rate || b.streaks.current - a.streaks.current;
      if (sortBy === 'name') return a.habit.name.localeCompare(b.habit.name);
      return 0; // recent preserves array order (newest first)
    });

    container.innerHTML = `
      <div class="page-enter">
        <div class="page-header">
          <div class="page-title-group">
            <div class="page-eyebrow">Library</div>
            <h1 class="page-title">Habits</h1>
            <p class="page-subtitle">${activeCount} active · ${archivedCount} archived</p>
          </div>
          <div class="page-header-actions">
            <button type="button" class="btn btn-primary" data-go="add-habit">${icon('add')} Add Habit</button>
            <button type="button" class="btn-ghost-icon topbar-guide-btn" data-open-guide="habits" title="How to use Tabby" aria-label="How to use Tabby">${icon('guide')}</button>
          </div>
        </div>

        <div class="card" style="margin-bottom:20px">
          <div class="habits-toolbar">
            <div class="input-with-icon habits-search">
              ${icon('search')}
              <input type="search" class="input" id="habits-search" placeholder="Search habits…" value="${escapeHtml(searchQuery)}" aria-label="Search habits" />
            </div>

            <div class="pill-group" role="tablist" aria-label="Habit status">
              <button type="button" class="pill-btn ${viewStatus === 'active' ? 'active' : ''}" data-view="active">Active (${activeCount})</button>
              <button type="button" class="pill-btn ${viewStatus === 'archived' ? 'active' : ''}" data-view="archived">Archived (${archivedCount})</button>
              <button type="button" class="pill-btn ${viewStatus === 'all' ? 'active' : ''}" data-view="all">All</button>
            </div>

            <select class="select" id="habits-sort" style="width:auto;min-width:155px" aria-label="Sort habits">
              <option value="streak" ${sortBy === 'streak' ? 'selected' : ''}>Sort: Top Streak</option>
              <option value="rate" ${sortBy === 'rate' ? 'selected' : ''}>Sort: 30-Day Rate</option>
              <option value="name" ${sortBy === 'name' ? 'selected' : ''}>Sort: Name (A–Z)</option>
              <option value="recent" ${sortBy === 'recent' ? 'selected' : ''}>Sort: Recently Added</option>
            </select>
          </div>

          <div class="chip-scroll">
            <button type="button" class="cat-chip ${categoryFilter === 'all' ? 'active' : ''}" data-cat="all">All Categories</button>
            ${Store.CATEGORIES.map(c => `
              <button type="button" class="cat-chip ${categoryFilter === c.id ? 'active' : ''}" data-cat="${c.id}">${c.emoji} ${escapeHtml(c.label)}</button>
            `).join('')}
          </div>
        </div>

        <div id="habits-results-region">
          ${renderResultsHtml(cards, allHabits.length, tKey)}
        </div>
      </div>
    `;

    bindEvents(container, app, tKey);
  }

  function getFilteredCards(tKey) {
    const allHabits = Store.getHabits(true);
    let filtered = allHabits.filter(h => {
      if (viewStatus === 'active' && h.archived) return false;
      if (viewStatus === 'archived' && !h.archived) return false;
      if (categoryFilter !== 'all' && h.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hay = `${h.name} ${h.description} ${h.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    let cards = filtered.map(h => ({
      habit: h,
      streaks: Store.getHabitStreaks(h.id),
      rate30: Store.getHabitCompletionRate(h.id, 30),
      totalLogs: Store.getHabitTotalLogs(h.id),
      todayLog: Store.getLog(tKey, h.id),
      scheduledToday: Store.isHabitScheduledOn(h, tKey)
    }));

    cards.sort((a, b) => {
      if (sortBy === 'streak') return b.streaks.current - a.streaks.current || b.rate30.rate - a.rate30.rate;
      if (sortBy === 'rate') return b.rate30.rate - a.rate30.rate || b.streaks.current - a.streaks.current;
      if (sortBy === 'name') return a.habit.name.localeCompare(b.habit.name);
      return 0;
    });
    return { cards, totalCount: allHabits.length };
  }

  function renderResultsHtml(cards, totalCount, tKey) {
    if (cards.length === 0) {
      return `<div class="card empty-state">
        <div class="empty-state-icon">${totalCount === 0 ? '🌱' : '🔍'}</div>
        <h3>${totalCount === 0 ? 'No habits yet' : 'No matching habits'}</h3>
        <p>${totalCount === 0 ? 'Create your first habit to begin tracking streaks and insights.' : 'Try clearing your search or choosing a different category filter.'}</p>
        ${totalCount === 0
          ? `<button type="button" class="btn btn-primary" data-go="add-habit">${icon('add')} Add Habit</button>`
          : `<button type="button" class="btn btn-secondary" id="clear-habits-filters">Reset Filters</button>`}
      </div>`;
    }
    return `<div class="habits-grid">
      ${cards.map(item => renderHabitCard(item, tKey)).join('')}
    </div>`;
  }

  function renderHabitCard(item, tKey) {
    const { habit, streaks, rate30, totalLogs, todayLog, scheduledToday } = item;
    const cat = Store.getCategory(habit.category);
    const tod = Store.getTimeOfDay(habit.timeOfDay);
    const diff = Store.getDifficulty(habit.difficulty);

    // Build 14-day mini heatmap strip
    const dots = [];
    for (let i = 13; i >= 0; i--) {
      const dk = Store.addDays(tKey, -i);
      const sched = Store.isHabitScheduledOn(habit, dk);
      const lg = Store.getLog(dk, habit.id);
      let cls = 'dot-cell';
      let style = '';
      if (!sched) {
        cls += ' off';
      } else if (lg.completed) {
        style = `background:${escapeHtml(habit.color)}`;
      } else if (lg.value > 0) {
        cls += ' partial';
        style = `background:${escapeHtml(habit.color)}`;
      }
      dots.push(`<span class="${cls}" style="${style}" title="${Store.formatShortDate(dk)}: ${!sched ? 'Rest day' : lg.completed ? 'Done' : lg.value > 0 ? `${lg.value}/${habit.target}` : 'Missed'}"></span>`);
    }

    return `<article class="habit-card ${habit.archived ? 'archived' : ''}" style="--habit-color:${escapeHtml(habit.color)}">
      <div class="habit-card-head">
        <div class="habit-emoji-badge" style="width:42px;height:42px;font-size:20px;background:${hexToRgba(habit.color, 0.12)}">${escapeHtml(habit.icon)}</div>
        <div class="habit-card-title-wrap">
          <h3 class="habit-card-name">${escapeHtml(habit.name)}</h3>
          <p class="habit-card-desc">${escapeHtml(habit.description || 'Consistent daily action.')}</p>
        </div>
      </div>

      <div class="habit-card-pills">
        <span class="cat-pill" style="background:${hexToRgba(cat.color, 0.13)};color:${cat.color}">${cat.emoji} ${escapeHtml(cat.label)}</span>
        <span class="meta-pill">${escapeHtml(Store.formatFrequencyLabel(habit))}</span>
        <span class="meta-pill">${tod.icon} ${tod.label}</span>
        <span class="cat-pill" style="background:${hexToRgba(diff.color, 0.12)};color:${diff.color}">${escapeHtml(diff.label)}</span>
        ${habit.type === 'count' ? `<span class="meta-pill tabular">Goal: ${habit.target} ${escapeHtml(habit.unit)}</span>` : ''}
        ${habit.archived ? `<span class="meta-pill" style="background:var(--warning-soft);color:var(--warning)">Archived</span>` : ''}
      </div>

      <div class="habit-card-stats">
        <div>
          <div class="hc-stat-val">🔥 ${streaks.current}d</div>
          <div class="hc-stat-lbl">Current</div>
        </div>
        <div>
          <div class="hc-stat-val">${streaks.longest}d</div>
          <div class="hc-stat-lbl">Longest</div>
        </div>
        <div>
          <div class="hc-stat-val">${rate30.rate}%</div>
          <div class="hc-stat-lbl">30d Rate</div>
        </div>
      </div>

      <div class="dot-strip-wrap">
        <div class="dot-strip-lbl">
          <span>Last 14 days</span>
          <span class="tabular">${totalLogs} total logs</span>
        </div>
        <div class="dot-strip">${dots.join('')}</div>
      </div>

      <div class="habit-card-footer">
        ${!habit.archived && scheduledToday ? `
          <button type="button" class="btn btn-sm ${todayLog.completed ? 'btn-secondary' : 'btn-primary'}" data-log-today="${escapeHtml(habit.id)}">
            ${icon('check')} ${todayLog.completed ? 'Done Today' : 'Log Today'}
          </button>
        ` : `<span class="meta-pill">${habit.archived ? 'Restore to track' : 'Rest day today'}</span>`}

        <div class="habit-card-actions">
          <button type="button" class="btn-icon-only" data-edit-id="${escapeHtml(habit.id)}" title="Edit habit" aria-label="Edit ${escapeHtml(habit.name)}">${icon('edit')}</button>
          <button type="button" class="btn-icon-only" data-archive-id="${escapeHtml(habit.id)}" title="${habit.archived ? 'Restore habit' : 'Archive habit'}" aria-label="${habit.archived ? 'Restore' : 'Archive'} ${escapeHtml(habit.name)}">${habit.archived ? icon('restore') : icon('archive')}</button>
          <button type="button" class="btn-icon-only danger" data-delete-id="${escapeHtml(habit.id)}" title="Delete habit" aria-label="Delete ${escapeHtml(habit.name)}">${icon('trash')}</button>
        </div>
      </div>
    </article>`;
  }

  function bindEvents(container, app, tKey) {
    container.querySelectorAll('[data-go]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-go');
        if (target === 'add-habit' && window.TabbyPages['add-habit']) {
          window.TabbyPages['add-habit'].resetDraftForEdit(null);
        }
        app.navigate(target);
      });
    });

    container.querySelectorAll('[data-open-guide]').forEach(btn => {
      btn.addEventListener('click', () => app.openGuideModal(btn.getAttribute('data-open-guide')));
    });

    const searchInput = container.querySelector('#habits-search');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value;
        const region = container.querySelector('#habits-results-region');
        if (region) {
          const { cards, totalCount } = getFilteredCards(tKey);
          region.innerHTML = renderResultsHtml(cards, totalCount, tKey);
          bindResultEvents(region, container, app, tKey);
        }
      });
    }

    const sortSel = container.querySelector('#habits-sort');
    if (sortSel) {
      sortSel.addEventListener('change', () => {
        sortBy = sortSel.value;
        render(container, app);
      });
    }

    container.querySelectorAll('[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        viewStatus = btn.getAttribute('data-view');
        render(container, app);
      });
    });

    container.querySelectorAll('[data-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        categoryFilter = btn.getAttribute('data-cat');
        render(container, app);
      });
    });

    const region = container.querySelector('#habits-results-region');
    if (region) bindResultEvents(region, container, app, tKey);
  }

  function bindResultEvents(region, container, app, tKey) {
    region.querySelectorAll('[data-go]').forEach(btn => {
      btn.addEventListener('click', () => app.navigate(btn.getAttribute('data-go')));
    });

    const clearBtn = region.querySelector('#clear-habits-filters');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        searchQuery = '';
        categoryFilter = 'all';
        viewStatus = 'active';
        render(container, app);
      });
    }

    region.querySelectorAll('[data-log-today]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-log-today');
        const habit = Store.getHabitById(id);
        const res = Store.toggleHabit(tKey, id);
        if (habit && res) {
          app.toast(res.next.completed ? `Logged ${habit.icon} ${habit.name}!` : `Unchecked ${habit.name}`, () => {
            Store.setLog(tKey, id, res.prev.value, res.prev.note);
          });
        }
      });
    });

    region.querySelectorAll('[data-edit-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        app.openEditHabit(btn.getAttribute('data-edit-id'));
      });
    });

    region.querySelectorAll('[data-archive-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const h = Store.toggleArchiveHabit(btn.getAttribute('data-archive-id'));
        if (h) app.toast(h.archived ? `Archived "${h.name}"` : `Restored "${h.name}"`);
      });
    });

    region.querySelectorAll('[data-delete-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-delete-id');
        const h = Store.getHabitById(id);
        if (!h) return;
        app.confirmModal({
          title: 'Delete Habit?',
          message: `Permanently delete "${h.icon} ${h.name}" and all of its logged history? This action cannot be undone.`,
          confirmLabel: 'Delete Habit',
          danger: true,
          onConfirm: () => {
            Store.deleteHabit(id);
            app.toast(`Deleted "${h.name}"`);
          }
        });
      });
    });
  }

  window.TabbyPages = window.TabbyPages || {};
  window.TabbyPages.habits = { render };
})();
