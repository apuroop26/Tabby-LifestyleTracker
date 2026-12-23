/* ==========================================================================
   Tabby — Home Dashboard Page
   Today's habits, streaks, summaries, and quick log interface
   ========================================================================== */

(function () {
  const { icon, escapeHtml, hexToRgba } = window.TabbyUI;
  const Store = window.TabbyStore;
  const Coach = window.TabbyCoach;
  const { progressRingSvg } = window.TabbyCharts;

  let statusFilter = 'all';   // all | pending | done
  let todFilter = 'all';      // all | morning | afternoon | evening | anytime
  let quickHabitId = null;

  function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  function render(container, app) {
    const tKey = Store.todayKey();
    const todaySummary = Store.getDaySummary(tKey);
    const activeStreak = Store.getOverallActiveStreak();
    const bestStreak = Store.getBestOverallStreak();
    const weekSeries = Store.getPeriodSeries(7, 0);
    const weekDone = weekSeries.reduce((s, d) => s + d.done, 0);
    const weekTotal = weekSeries.reduce((s, d) => s + d.total, 0);
    const weekRate = weekTotal > 0 ? Math.round((weekDone / weekTotal) * 100) : 0;
    const allTimeDone = Store.getAllTimeCompletedCount();

    const scheduledToday = todaySummary.scheduled;
    // Choose sensible default habit for Quick Log
    if (!quickHabitId || !scheduledToday.find(h => h.id === quickHabitId)) {
      const firstPending = scheduledToday.find(h => !Store.getLog(tKey, h.id).completed);
      quickHabitId = (firstPending || scheduledToday[0] || {}).id || null;
    }
    const selectedQuickHabit = quickHabitId ? Store.getHabitById(quickHabitId) : null;
    const selectedQuickLog = selectedQuickHabit ? Store.getLog(tKey, selectedQuickHabit.id) : { value: 0, completed: false };

    // Apply filters
    const filteredHabits = scheduledToday.filter(h => {
      const log = Store.getLog(tKey, h.id);
      if (statusFilter === 'pending' && log.completed) return false;
      if (statusFilter === 'done' && !log.completed) return false;
      if (todFilter !== 'all' && h.timeOfDay !== todFilter) return false;
      return true;
    });

    // Group filtered habits by time of day
    const todGroups = Store.TIME_OF_DAY.map(t => ({
      ...t,
      items: filteredHabits.filter(h => h.timeOfDay === t.id)
    })).filter(g => g.items.length > 0);

    // Streaks leaderboard (top 5 active habits by current streak)
    const streakItems = Store.getHabits(false).map(h => ({
      habit: h,
      ...Store.getHabitStreaks(h.id)
    })).sort((a, b) => b.current - a.current || b.longest - a.longest).slice(0, 5);
    const maxCurStreak = Math.max(...streakItems.map(s => s.current), 1);

    // Today's category breakdown
    const catMap = {};
    scheduledToday.forEach(h => {
      if (!catMap[h.category]) {
        const c = Store.getCategory(h.category);
        catMap[h.category] = { ...c, done: 0, total: 0 };
      }
      catMap[h.category].total++;
      if (Store.getLog(tKey, h.id).completed) catMap[h.category].done++;
    });
    const todayCats = Object.values(catMap);
    const coach = Coach.analyze();
    const checkInFeedback = coach.lastCheckIn && coach.lastCheckIn.dateKey === tKey ? coach.lastCheckIn : null;
    const Challenges = window.TabbyChallenges;
    const allChallenges = Challenges ? Challenges.getChallenges() : [];
    const activeChallenge = allChallenges.find(c => c.joined && !c.completed) || allChallenges.find(c => c.completed) || allChallenges[0] || null;
    const unlockedBadges = Challenges ? Challenges.getAchievements().filter(b => b.unlocked) : [];

    const activeHabitsCount = Store.getHabits(false).length;
    const Guide = window.TabbyGuide;
    const remainingCount = Math.max(0, todaySummary.total - todaySummary.done);
    const subtitle = activeHabitsCount === 0
      ? 'Start fresh — add your first habit to begin tracking streaks.'
      : todaySummary.total === 0
        ? `Rest day today · ${activeHabitsCount} active habit${activeHabitsCount === 1 ? '' : 's'} scheduled on other days.`
        : remainingCount === 0
          ? 'Every habit for today is complete. Amazing consistency!'
          : `${todaySummary.done} of ${todaySummary.total} completed today · ${remainingCount} remaining`;

    container.innerHTML = `
      <div class="page-enter">
        <div class="page-header">
          <div class="page-title-group">
            <div class="page-eyebrow">${escapeHtml(Store.formatDisplayDate(tKey))}</div>
            <h1 class="page-title">${getGreeting()}!</h1>
            <p class="page-subtitle">${escapeHtml(subtitle)}</p>
          </div>
          <div class="page-header-actions">
            <button type="button" class="btn btn-secondary" data-open-guide="home">${icon('guide')} Guide</button>
            <button type="button" class="btn btn-secondary" data-go="calendar">${icon('calendar')} Calendar</button>
            <button type="button" class="btn btn-primary" data-go="add-habit">${icon('add')} Add Habit</button>
          </div>
        </div>

        <!-- Summary KPI Strip -->
        <section class="kpi-grid" aria-label="Today's summary">
          <div class="kpi-card">
            ${progressRingSvg(todaySummary.rate, {
              size: 48,
              stroke: 5,
              color: todaySummary.rate === 100 ? 'var(--success)' : 'var(--accent)',
              label: `${todaySummary.rate}%`
            })}
            <div class="kpi-body">
              <div class="kpi-label">Today's Progress</div>
              <div class="kpi-value">${todaySummary.done}/${todaySummary.total}</div>
              <div class="kpi-sub">${remainingCount === 0 && todaySummary.total > 0 ? 'All done today!' : `${remainingCount} left to log`}</div>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-icon-box" style="background: var(--warning-soft); color: var(--warning);">
              ${icon('flame')}
            </div>
            <div class="kpi-body">
              <div class="kpi-label">Active Streak</div>
              <div class="kpi-value">${activeStreak} <span style="font-size:13px;font-weight:650;color:var(--text-muted)">days</span></div>
              <div class="kpi-sub">Best streak: ${bestStreak} days</div>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-icon-box" style="background: var(--success-soft); color: var(--success);">
              ${icon('target')}
            </div>
            <div class="kpi-body">
              <div class="kpi-label">Last 7 Days</div>
              <div class="kpi-value">${weekRate}%</div>
              <div class="kpi-sub">${weekDone}/${weekTotal} done this week</div>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-icon-box" style="background: var(--accent-soft); color: var(--accent);">
              ${icon('trophy')}
            </div>
            <div class="kpi-body">
              <div class="kpi-label">Total Check-Ins</div>
              <div class="kpi-value">${allTimeDone}</div>
              <div class="kpi-sub">Across ${Store.getHabits(false).length} active habits</div>
            </div>
          </div>
        </section>

        <!-- Main Dashboard Grid -->
        <div class="home-grid">
          <div class="home-main-col">
            <!-- Quick Log Interface -->
            <section class="card" aria-label="Quick log">
              <div class="card-header" style="margin-bottom:12px">
                <h2 class="card-title">${icon('spark')} Quick Log</h2>
                ${selectedQuickHabit ? `<span class="meta-pill tabular">Today: ${selectedQuickLog.value}/${selectedQuickHabit.target} ${escapeHtml(selectedQuickHabit.type === 'count' ? selectedQuickHabit.unit : 'done')}</span>` : ''}
              </div>
              ${scheduledToday.length === 0 ? `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
                  <p style="margin:0;color:var(--text-secondary);font-size:13px">${activeHabitsCount === 0 ? 'Add your first habit to unlock one-tap quick logging.' : 'Nothing scheduled for today — switch to Habits to log or review other days.'}</p>
                  ${activeHabitsCount === 0 ? `<button type="button" class="btn btn-primary btn-sm" data-go="add-habit">${icon('add')} Add First Habit</button>` : `<button type="button" class="btn btn-secondary btn-sm" data-go="habits">View Habits</button>`}
                </div>
              ` : `
                <form class="quick-log-form" id="quick-log-form">
                  <select class="select" id="quick-habit-select" aria-label="Choose habit to log">
                    ${scheduledToday.map(h => {
                      const lg = Store.getLog(tKey, h.id);
                      const status = lg.completed ? '✓ ' : '';
                      return `<option value="${escapeHtml(h.id)}" ${h.id === quickHabitId ? 'selected' : ''}>${status}${escapeHtml(h.icon)} ${escapeHtml(h.name)}</option>`;
                    }).join('')}
                  </select>

                  ${selectedQuickHabit && selectedQuickHabit.type === 'count' ? `
                    <div class="quick-log-amount">
                      <button type="button" id="ql-dec" aria-label="Decrease amount">−</button>
                      <input type="number" id="ql-amount" min="1" max="9999" value="${selectedQuickHabit.step || 1}" aria-label="Amount to add" />
                      <button type="button" id="ql-inc" aria-label="Increase amount">+</button>
                      <span class="quick-log-unit">${escapeHtml(selectedQuickHabit.unit)}</span>
                    </div>
                  ` : `
                    <span class="meta-pill" style="height:38px;display:inline-flex;align-items:center;padding:0 12px">
                      ${selectedQuickLog.completed ? 'Completed' : 'Mark Done'}
                    </span>
                  `}

                  <input type="text" class="input" id="ql-note" placeholder="Optional note…" value="${escapeHtml(selectedQuickLog.note || '')}" aria-label="Optional quick log note" />

                  <button type="submit" class="btn btn-primary">
                    ${icon('check')} Log
                  </button>
                </form>

                <div class="quick-log-chips">
                  ${scheduledToday.slice(0, 6).map(h => {
                    const lg = Store.getLog(tKey, h.id);
                    return `<button type="button" class="quick-chip ${lg.completed ? 'done' : ''}" data-quick-toggle="${escapeHtml(h.id)}" title="${lg.completed ? 'Mark incomplete' : 'Quick complete'}">
                      <span>${escapeHtml(h.icon)}</span>
                      <span>${escapeHtml(h.name)}</span>
                      ${lg.completed ? '<span style="font-weight:800">✓</span>' : ''}
                    </button>`;
                  }).join('')}
                </div>
              `}
            </section>

            ${checkInFeedback ? `
              <section class="coach-checkin-banner ${checkInFeedback.tone === 'success' ? 'success' : ''}" aria-label="Habit coach check-in feedback">
                <div class="coach-checkin-body">
                  <div class="coach-checkin-title">${escapeHtml(checkInFeedback.title)}</div>
                  <div class="coach-checkin-msg">${escapeHtml(checkInFeedback.message)}</div>
                  ${checkInFeedback.reward ? `<div class="coach-reward-line">🎁 ${escapeHtml(checkInFeedback.reward)}</div>` : ''}
                  ${checkInFeedback.suggestedAction ? `
                    <div style="margin-top:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                      <button type="button" class="coach-action-btn success" data-coach-apply="${escapeHtml(checkInFeedback.habitId)}" data-coach-key="${escapeHtml(checkInFeedback.suggestedAction.key)}">
                        ${escapeHtml(checkInFeedback.suggestedAction.applyLabel)}
                      </button>
                      <button type="button" class="card-link" data-go="insights">See all Coach tips</button>
                    </div>
                  ` : ''}
                </div>
                <button type="button" class="btn-icon-only" id="dismiss-checkin-feedback" aria-label="Dismiss coach feedback">&times;</button>
              </section>
            ` : ''}

            <!-- Today's Habits List -->
            <section class="card" aria-label="Today's habits">
              <div class="card-header">
                <h2 class="card-title">${icon('habits')} Today's Habits</h2>
                ${scheduledToday.length > 0 ? `
                  <div class="pill-group" role="tablist" aria-label="Filter by completion status">
                    ${['all', 'pending', 'done'].map(s => `
                      <button type="button" class="pill-btn ${statusFilter === s ? 'active' : ''}" data-status-filter="${s}">
                        ${s === 'all' ? 'All' : s === 'pending' ? 'To Do' : 'Done'}
                      </button>
                    `).join('')}
                  </div>
                ` : ''}
              </div>

              ${scheduledToday.length > 0 ? `
                <div class="chip-scroll" style="margin-bottom:14px">
                  <button type="button" class="cat-chip ${todFilter === 'all' ? 'active' : ''}" data-tod-filter="all">All Day</button>
                  ${Store.TIME_OF_DAY.map(t => `
                    <button type="button" class="cat-chip ${todFilter === t.id ? 'active' : ''}" data-tod-filter="${t.id}">${t.icon} ${t.label}</button>
                  `).join('')}
                </div>
              ` : ''}

              ${activeHabitsCount === 0 ? `
                <div class="empty-state">
                  <div class="empty-state-icon">🐾</div>
                  <h3>Welcome to Tabby — start your first habit</h3>
                  <p>No default habits are pre-loaded. Add a custom habit with your own schedule, category, time of day, and difficulty.</p>
                  <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap">
                    <button type="button" class="btn btn-primary" data-go="add-habit">${icon('add')} Create First Habit</button>
                    <button type="button" class="btn btn-secondary" data-open-guide="home">${icon('guide')} 7-Card Guide</button>
                  </div>
                </div>
              ` : scheduledToday.length === 0 ? `
                <div class="empty-state">
                  <div class="empty-state-icon">🌿</div>
                  <h3>Rest day — nothing scheduled today</h3>
                  <p>You have ${activeHabitsCount} active habit${activeHabitsCount === 1 ? '' : 's'} scheduled on other days of the week.</p>
                  <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap">
                    <button type="button" class="btn btn-secondary" data-go="habits">Manage Habits</button>
                    <button type="button" class="btn btn-primary" data-go="add-habit">${icon('add')} Add Habit</button>
                  </div>
                </div>
              ` : filteredHabits.length === 0 ? `
                <div class="empty-state" style="padding:26px 12px">
                  <div class="empty-state-icon">${statusFilter === 'pending' ? '🎉' : '🔎'}</div>
                  <h3>${statusFilter === 'pending' ? 'Nothing left in this view!' : 'No habits match this filter'}</h3>
                  <p>${statusFilter === 'pending' ? 'You checked off everything scheduled here.' : 'Try switching to All Day or All status.'}</p>
                  <button type="button" class="btn btn-secondary btn-sm" id="reset-home-filters">Show all today</button>
                </div>
              ` : `
                <div class="today-list">
                  ${todGroups.map(group => `
                    <div class="habit-section-label">
                      <span>${group.icon} ${group.label}</span>
                      <span class="tabular">${group.items.filter(h => Store.getLog(tKey, h.id).completed).length}/${group.items.length}</span>
                    </div>
                    ${group.items.map(h => renderHabitRow(h, tKey, coach.byHabitId[h.id])).join('')}
                  `).join('')}
                </div>
              `}
            </section>
          </div>

          <!-- Side Summary Column -->
          <div class="home-side-col">
            <!-- Daily Habit Coach Card -->
            <section class="card card-compact" aria-label="Adaptive Habit Coach">
              <div class="card-header" style="margin-bottom:10px">
                <h2 class="card-title">${icon('spark')} Habit Coach</h2>
                <span class="coach-mode-pill ${escapeHtml(coach.mode)}">${escapeHtml(coach.modeLabel)}</span>
              </div>
              <div style="font-size:13px;font-weight:600;color:var(--text);line-height:1.35">${escapeHtml(coach.headline)}</div>
              <p style="margin:5px 0 0;font-size:12px;color:var(--text-secondary)">${escapeHtml(coach.encouragement)}</p>
              ${coach.rewardBanner ? `<div class="coach-reward-line">🎁 ${escapeHtml(coach.rewardBanner)}</div>` : ''}
              ${coach.recommendations.length > 0 ? (() => {
                const topRec = coach.recommendations[0];
                const act = topRec.primaryAction;
                return `<div style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border)">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px">
                    <span style="font-size:12px;font-weight:650">${escapeHtml(topRec.habit.icon)} ${escapeHtml(topRec.habit.name)}</span>
                    <span class="meta-pill">${topRec.category === 'struggle' ? 'Ease Friction' : 'Level Up'}</span>
                  </div>
                  <div style="font-size:12px;color:var(--text-secondary)">${escapeHtml(topRec.summary)}</div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:9px">
                    ${act ? `<button type="button" class="coach-inline-apply" data-coach-apply="${escapeHtml(topRec.habit.id)}" data-coach-key="${escapeHtml(act.key)}">${escapeHtml(act.applyLabel)}</button>` : '<span></span>'}
                    <button type="button" class="card-link" data-go="insights">All Coach tips (${coach.recommendations.length})</button>
                  </div>
                </div>`;
              })() : ''}
            </section>

            <!-- 7-Day Snapshot -->
            <section class="card card-compact">
              <div class="card-header" style="margin-bottom:10px">
                <h2 class="card-title">${icon('calendar')} 7-Day Snapshot</h2>
                <button type="button" class="card-link" data-go="calendar">Full Calendar</button>
              </div>
              <div class="week-strip">
                ${weekSeries.map(d => {
                  const dt = Store.parseDateKey(d.dateKey);
                  const isToday = d.dateKey === tKey;
                  const ringBg = d.total === 0
                    ? 'var(--bg-subtle)'
                    : d.rate === 100
                      ? 'var(--success)'
                      : d.rate >= 50
                        ? 'var(--accent)'
                        : d.rate > 0
                          ? 'var(--accent-soft)'
                          : 'var(--bg-subtle)';
                  const ringColor = (d.rate === 100 || d.rate >= 50) ? '#fff' : 'var(--text-secondary)';
                  return `<button type="button" class="week-day-btn ${isToday ? 'today' : ''}" data-open-date="${d.dateKey}" title="${Store.formatShortDate(d.dateKey)}: ${d.done}/${d.total} (${d.rate}%)">
                    <span class="week-day-lbl">${Store.DAY_NAMES_SHORT[dt.getDay()].slice(0, 2)}</span>
                    <span class="week-day-ring" style="background:${ringBg};color:${ringColor}">${dt.getDate()}</span>
                    <span class="week-day-pct">${d.total > 0 ? d.rate + '%' : '—'}</span>
                  </button>`;
                }).join('')}
              </div>
            </section>

            <!-- Active Challenge & Milestone Badges -->
            ${activeChallenge ? `
              <section class="card card-compact" aria-label="Active Challenge and Badges">
                <div class="card-header" style="margin-bottom:10px">
                  <h2 class="card-title">${icon('trophy')} Challenge & Badges</h2>
                  <button type="button" class="card-link" id="home-share-card">Share PNG</button>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
                  <span style="font-size:13px;font-weight:650">${escapeHtml(activeChallenge.icon)} ${escapeHtml(activeChallenge.title)}</span>
                  <span class="meta-pill tabular">${activeChallenge.completed ? 'Won ✓' : `${activeChallenge.progress}/${activeChallenge.target}`}</span>
                </div>
                <div class="challenge-progress-track">
                  <div class="challenge-progress-fill" style="width:${activeChallenge.pct}%;background:${activeChallenge.completed ? 'var(--success)' : escapeHtml(activeChallenge.color)}"></div>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:11px;padding-top:10px;border-top:1px solid var(--border)">
                  <span style="font-size:12px;color:var(--text-secondary)">${unlockedBadges.slice(0, 4).map(b => b.icon).join(' ')} <strong>${unlockedBadges.length}</strong> badges earned</span>
                  <button type="button" class="card-link" data-go="insights">Explore all</button>
                </div>
              </section>
            ` : ''}

            <!-- Active Streaks -->
            <section class="card card-compact">
              <div class="card-header" style="margin-bottom:12px">
                <h2 class="card-title">${icon('flame')} Top Streaks</h2>
                <button type="button" class="card-link" data-go="insights">Insights</button>
              </div>
              ${streakItems.length === 0 ? `
                <p style="margin:0;color:var(--text-muted);font-size:12.5px">Complete habits daily to build your streak leaderboard.</p>
              ` : `
                <div class="streak-list">
                  ${streakItems.map((item, idx) => `
                    <div class="streak-item">
                      <div class="streak-rank">${idx + 1}</div>
                      <div class="habit-emoji-badge" style="width:30px;height:30px;font-size:14px;border-radius:8px;background:${hexToRgba(item.habit.color, 0.12)}">${escapeHtml(item.habit.icon)}</div>
                      <div class="streak-item-info">
                        <div class="streak-item-name">${escapeHtml(item.habit.name)}</div>
                        <div class="streak-bar-track">
                          <div class="streak-bar-fill" style="width:${Math.round((item.current / maxCurStreak) * 100)}%;background:${escapeHtml(item.habit.color)}"></div>
                        </div>
                      </div>
                      <div class="streak-item-count">
                        <div class="streak-item-days">${item.current}d</div>
                        <div class="streak-item-best">best ${item.longest}d</div>
                      </div>
                    </div>
                  `).join('')}
                </div>
              `}
            </section>

            <!-- Today's Category Summary -->
            <section class="card card-compact">
              <div class="card-header" style="margin-bottom:12px">
                <h2 class="card-title">${icon('target')} Today by Category</h2>
              </div>
              ${todayCats.length === 0 ? `
                <p style="margin:0;color:var(--text-muted);font-size:12.5px">No scheduled categories today.</p>
              ` : `
                <div class="summary-cat-list">
                  ${todayCats.map(c => {
                    const pct = c.total > 0 ? Math.round((c.done / c.total) * 100) : 0;
                    return `<div class="summary-cat-row">
                      <div class="summary-cat-head">
                        <span>${c.emoji} ${escapeHtml(c.label)}</span>
                        <span class="tabular" style="color:var(--text-secondary)">${c.done}/${c.total}</span>
                      </div>
                      <div class="summary-cat-track">
                        <div class="summary-cat-fill" style="width:${pct}%;background:${c.color}"></div>
                      </div>
                    </div>`;
                  }).join('')}
                </div>
              `}
            </section>
          </div>
        </div>

        ${Guide ? Guide.renderHomeSection(activeHabitsCount === 0) : ''}
      </div>
    `;

    bindEvents(container, app, tKey, selectedQuickHabit);
    if (Guide) Guide.bindHomeSection(container, app, () => render(container, app));
  }

  function renderHabitRow(habit, dateKey, coachRec) {
    const log = Store.getLog(dateKey, habit.id);
    const streaks = Store.getHabitStreaks(habit.id);
    const cat = Store.getCategory(habit.category);
    const diff = Store.getDifficulty(habit.difficulty);
    const pct = Math.min(100, Math.round((log.value / habit.target) * 100));
    const showCoachInline = !log.completed && coachRec && coachRec.category === 'struggle' && coachRec.primaryAction;

    return `<div class="habit-row ${log.completed ? 'completed' : ''}" style="--habit-color:${escapeHtml(habit.color)}">
      <button type="button" class="habit-check-btn ${log.completed ? 'checked' : ''}" data-toggle-id="${escapeHtml(habit.id)}"
        aria-label="${log.completed ? 'Mark incomplete' : 'Mark complete'}: ${escapeHtml(habit.name)}">
        ${icon('check')}
      </button>

      <div class="habit-emoji-badge" style="background:${hexToRgba(habit.color, 0.14)}">${escapeHtml(habit.icon)}</div>

      <div class="habit-row-info">
        <div class="habit-row-top">
          <span class="habit-row-name">${escapeHtml(habit.name)}</span>
          <span class="streak-pill ${streaks.current === 0 ? 'zero' : ''}">🔥 ${streaks.current}d</span>
          <span class="cat-pill" style="background:${hexToRgba(cat.color, 0.13)};color:${cat.color}">${escapeHtml(cat.label)}</span>
        </div>
        <div class="habit-row-meta">
          <span>${habit.type === 'count' ? `${log.value} / ${habit.target} ${escapeHtml(habit.unit)}` : escapeHtml(Store.formatFrequencyLabel(habit))}</span>
          <span>· ${escapeHtml(diff.label)}</span>
          ${habit.reminderTime ? `<span>· ⏰ ${escapeHtml(habit.reminderTime)}</span>` : ''}
          ${log.note ? `<span>· “${escapeHtml(log.note)}”</span>` : ''}
        </div>
        ${habit.type === 'count' ? `
          <div class="mini-progress-track">
            <div class="mini-progress-fill" style="width:${pct}%;background:${log.completed ? 'var(--success)' : escapeHtml(habit.color)}"></div>
          </div>
        ` : ''}
        ${showCoachInline ? `
          <div class="coach-inline-tip">
            <span><strong>Coach:</strong> ${escapeHtml(coachRec.summary)}</span>
            <button type="button" class="coach-inline-apply" data-coach-apply="${escapeHtml(habit.id)}" data-coach-key="${escapeHtml(coachRec.primaryAction.key)}">
              ${escapeHtml(coachRec.primaryAction.label)}
            </button>
          </div>
        ` : ''}
      </div>

      ${habit.type === 'count' ? `
        <div class="stepper" aria-label="Adjust count for ${escapeHtml(habit.name)}">
          <button type="button" class="stepper-btn" data-step-id="${escapeHtml(habit.id)}" data-step-dir="-1" aria-label="Decrease">−</button>
          <span class="stepper-val">${log.value}/${habit.target}</span>
          <button type="button" class="stepper-btn" data-step-id="${escapeHtml(habit.id)}" data-step-dir="1" aria-label="Increase">+</button>
        </div>
      ` : ''}
    </div>`;
  }

  function bindEvents(container, app, tKey, selectedQuickHabit) {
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

    container.querySelectorAll('[data-open-date]').forEach(btn => {
      btn.addEventListener('click', () => {
        app.openCalendarDate(btn.getAttribute('data-open-date'));
      });
    });

    container.querySelectorAll('[data-status-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        statusFilter = btn.getAttribute('data-status-filter');
        render(container, app);
      });
    });

    container.querySelectorAll('[data-tod-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        todFilter = btn.getAttribute('data-tod-filter');
        render(container, app);
      });
    });

    const resetBtn = container.querySelector('#reset-home-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        statusFilter = 'all';
        todFilter = 'all';
        render(container, app);
      });
    }

    // Inline check toggles
    container.querySelectorAll('[data-toggle-id], [data-quick-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-toggle-id') || btn.getAttribute('data-quick-toggle');
        const habit = Store.getHabitById(id);
        const res = Store.toggleHabit(tKey, id);
        if (habit && res) {
          Coach.recordCheckIn(id, tKey, res);
          app.toast(
            res.next.completed ? `Logged ${habit.icon} ${habit.name}!` : `Unchecked ${habit.name}`,
            () => {
              Coach.clearLastCheckIn();
              Store.setLog(tKey, id, res.prev.value, res.prev.note);
            }
          );
          render(container, app);
        }
      });
    });

    // Inline steppers
    container.querySelectorAll('[data-step-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-step-id');
        const dir = Number(btn.getAttribute('data-step-dir'));
        const habit = Store.getHabitById(id);
        if (!habit) return;
        const delta = dir * (habit.step || 1);
        const res = Store.incrementHabit(tKey, id, delta);
        if (res) {
          Coach.recordCheckIn(id, tKey, res);
          if (!res.prev.completed && res.next.completed) {
            app.toast(`Target hit for ${habit.icon} ${habit.name}! 🎉`, () => {
              Coach.clearLastCheckIn();
              Store.setLog(tKey, id, res.prev.value, res.prev.note);
            });
          }
          render(container, app);
        }
      });
    });

    // Coach apply actions inside Home
    container.querySelectorAll('[data-coach-apply]').forEach(btn => {
      btn.addEventListener('click', () => {
        const hid = btn.getAttribute('data-coach-apply');
        const key = btn.getAttribute('data-coach-key');
        const analysis = Coach.analyze();
        const rec = analysis.byHabitId[hid];
        const act = rec && rec.actions.find(a => a.key === key);
        if (!act) return;
        const updated = Coach.applyAction(hid, act.key, act.payload);
        if (updated) {
          app.toast(`Coach adjustment applied to "${updated.name}"!`);
        }
      });
    });

    const dismissCheckInBtn = container.querySelector('#dismiss-checkin-feedback');
    if (dismissCheckInBtn) {
      dismissCheckInBtn.addEventListener('click', () => {
        Coach.clearLastCheckIn();
        render(container, app);
      });
    }

    const homeShareBtn = container.querySelector('#home-share-card');
    if (homeShareBtn) {
      homeShareBtn.addEventListener('click', () => app.openShareModal('streak'));
    }

    // Quick Log Form
    const qlSelect = container.querySelector('#quick-habit-select');
    if (qlSelect) {
      qlSelect.addEventListener('change', () => {
        quickHabitId = qlSelect.value;
        render(container, app);
      });
    }

    const qlAmount = container.querySelector('#ql-amount');
    const qlDec = container.querySelector('#ql-dec');
    const qlInc = container.querySelector('#ql-inc');
    if (qlDec && qlAmount && selectedQuickHabit) {
      qlDec.addEventListener('click', () => {
        const step = selectedQuickHabit.step || 1;
        qlAmount.value = Math.max(step, (Number(qlAmount.value) || step) - step);
      });
    }
    if (qlInc && qlAmount && selectedQuickHabit) {
      qlInc.addEventListener('click', () => {
        const step = selectedQuickHabit.step || 1;
        qlAmount.value = (Number(qlAmount.value) || 0) + step;
      });
    }

    const qlForm = container.querySelector('#quick-log-form');
    if (qlForm && selectedQuickHabit) {
      qlForm.addEventListener('submit', e => {
        e.preventDefault();
        const note = (container.querySelector('#ql-note') || {}).value || '';
        const prev = Store.getLog(tKey, selectedQuickHabit.id);
        if (selectedQuickHabit.type === 'count') {
          const addAmt = Math.max(1, Number((container.querySelector('#ql-amount') || {}).value) || selectedQuickHabit.step || 1);
          const nextVal = prev.value + addAmt;
          const res = Store.setLog(tKey, selectedQuickHabit.id, nextVal, note.trim());
          Coach.recordCheckIn(selectedQuickHabit.id, tKey, res);
          app.toast(`+${addAmt} ${selectedQuickHabit.unit} logged for ${selectedQuickHabit.name}`, () => {
            Coach.clearLastCheckIn();
            Store.setLog(tKey, selectedQuickHabit.id, prev.value, prev.note);
          });
        } else {
          const nextVal = prev.completed ? prev.value : selectedQuickHabit.target;
          const res = Store.setLog(tKey, selectedQuickHabit.id, nextVal, note.trim());
          Coach.recordCheckIn(selectedQuickHabit.id, tKey, res);
          app.toast(`Logged ${selectedQuickHabit.icon} ${selectedQuickHabit.name}!`, () => {
            Coach.clearLastCheckIn();
            Store.setLog(tKey, selectedQuickHabit.id, prev.value, prev.note);
          });
        }
        render(container, app);
      });
    }
  }

  window.TabbyPages = window.TabbyPages || {};
  window.TabbyPages.home = { render };
})();
