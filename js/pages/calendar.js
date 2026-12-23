/* ==========================================================================
   Tabby — Calendar Page
   Monthly grid with completed/missed/streak visual markers & day detail editor
   ========================================================================== */

(function () {
  const { icon, escapeHtml, hexToRgba } = window.TabbyUI;
  const Store = window.TabbyStore;

  const now = new Date();
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth(); // 0..11
  let selectedDate = Store.todayKey();
  let habitFilter = 'all';

  function setSelectedDate(dk) {
    selectedDate = dk;
    const d = Store.parseDateKey(dk);
    viewYear = d.getFullYear();
    viewMonth = d.getMonth();
  }

  function isStreakQualifyingDay(sum, filterId) {
    if (!sum || sum.total === 0) return null; // rest day bridges streak
    if (filterId && filterId !== 'all') {
      return sum.done === sum.total;
    }
    return sum.done >= Math.max(1, Math.ceil(sum.total * 0.5));
  }

  function buildMonthStreakData(year, month, daysInMonth, filterId, tKey) {
    const firstKey = Store.toDateKey(new Date(year, month, 1, 12, 0, 0));
    // Walk back 45 days before month start to compute accurate entering streak run
    let running = 0;
    for (let i = 45; i >= 1; i--) {
      const dk = Store.addDays(firstKey, -i);
      if (dk > tKey) continue;
      const q = isStreakQualifyingDay(Store.getDaySummary(dk, filterId), filterId);
      if (q === true) running++;
      else if (q === false) running = 0;
    }

    const dayInfo = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const dk = Store.toDateKey(new Date(year, month, day, 12, 0, 0));
      const isFuture = dk > tKey;
      const sum = Store.getDaySummary(dk, filterId);
      let status = 'rest';
      let qualified = false;

      if (isFuture) {
        status = 'future';
      } else if (sum.total > 0) {
        if (sum.done === sum.total) {
          status = 'completed';
        } else if (sum.done > 0) {
          status = 'partial';
        } else {
          status = 'missed';
        }
        const q = isStreakQualifyingDay(sum, filterId);
        if (q === true) {
          running++;
          qualified = true;
        } else {
          running = 0;
        }
      }

      dayInfo.push({
        day,
        dk,
        isFuture,
        sum,
        status,
        qualified,
        streakRun: qualified ? running : 0
      });
    }

    // Mark streak runs >= 2 days and adjacent connection within same week row
    return dayInfo;
  }

  function render(container, app) {
    const tKey = Store.todayKey();
    const activeHabits = Store.getHabits(false);
    if (habitFilter !== 'all' && !activeHabits.find(h => h.id === habitFilter)) {
      habitFilter = 'all';
    }

    const firstOfMonth = new Date(viewYear, viewMonth, 1, 12, 0, 0);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0, 12, 0, 0).getDate();
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday-first grid offset (0=Mon .. 6=Sun)

    const monthDays = buildMonthStreakData(viewYear, viewMonth, daysInMonth, habitFilter, tKey);

    let monthDone = 0;
    let monthTotal = 0;
    let completedDays = 0;
    let missedDays = 0;
    let peakMonthStreak = 0;

    monthDays.forEach(item => {
      if (!item.isFuture && item.sum.total > 0) {
        monthDone += item.sum.done;
        monthTotal += item.sum.total;
        if (item.status === 'completed') completedDays++;
        if (item.status === 'missed') missedDays++;
      }
      if (item.streakRun > peakMonthStreak) peakMonthStreak = item.streakRun;
    });

    const cellsHtml = [];
    for (let i = 0; i < startOffset; i++) {
      cellsHtml.push('<div class="cal-day empty" aria-hidden="true"></div>');
    }

    monthDays.forEach((item, idx) => {
      const { day, dk, isFuture, sum, status, qualified, streakRun } = item;
      const isToday = dk === tKey;
      const isSelected = dk === selectedDate;
      const gridCol = (startOffset + idx) % 7; // 0=Mon .. 6=Sun
      const prevItem = idx > 0 ? monthDays[idx - 1] : null;
      const nextItem = idx < monthDays.length - 1 ? monthDays[idx + 1] : null;

      const inStreak = qualified && (streakRun >= 2 || (nextItem && nextItem.qualified));
      const streakPrev = inStreak && gridCol > 0 && prevItem && prevItem.qualified;
      const streakNext = inStreak && gridCol < 6 && nextItem && nextItem.qualified;
      const isStreakMilestone = inStreak && (!nextItem || !nextItem.qualified) && streakRun >= 3;

      let statusCls = '';
      if (status === 'completed') statusCls = 'status-completed';
      else if (status === 'partial') {
        statusCls = sum.rate >= 70 ? 'status-partial lvl-3' : (sum.rate >= 40 ? 'status-partial lvl-2' : 'status-partial lvl-1');
      } else if (status === 'missed') statusCls = 'status-missed';

      let markerHtml = '';
      if (status === 'completed') {
        markerHtml = '<span class="cal-marker completed" title="All scheduled completed">✓</span>';
      } else if (status === 'partial') {
        markerHtml = '<span class="cal-marker partial" title="Partial completion"></span>';
      } else if (status === 'missed') {
        markerHtml = '<span class="cal-marker missed" title="Missed day">×</span>';
      }

      const badge = isFuture || sum.total === 0
        ? ''
        : (habitFilter === 'all'
            ? `${sum.done}/${sum.total}`
            : (sum.done > 0 ? 'Done' : 'Missed'));

      cellsHtml.push(`<button type="button" class="cal-day ${statusCls} ${inStreak ? 'in-streak' : ''} ${streakPrev ? 'streak-prev' : ''} ${streakNext ? 'streak-next' : ''} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${isFuture ? 'future' : ''}"
        data-cal-date="${dk}" aria-label="${escapeHtml(Store.formatDisplayDate(dk))}: ${sum.done} of ${sum.total} complete${inStreak ? `, ${streakRun}-day streak` : ''}">
        ${isStreakMilestone ? `<span class="cal-streak-tag" title="${streakRun}-day streak">🔥${streakRun}</span>` : ''}
        ${markerHtml}
        <span class="cal-day-num">${day}</span>
        ${badge ? `<span class="cal-day-badge">${badge}</span>` : ''}
        ${inStreak ? '<span class="cal-streak-bar" aria-hidden="true"></span>' : ''}
      </button>`);
    });

    const monthRate = monthTotal > 0 ? Math.round((monthDone / monthTotal) * 100) : 0;

    // Selected Day Panel Data
    const selFuture = selectedDate > tKey;
    const selSummary = Store.getDaySummary(selectedDate, 'all');
    const selNote = Store.getDayNote(selectedDate);
    const selStreak = (() => {
      const mDay = monthDays.find(d => d.dk === selectedDate);
      return mDay ? mDay.streakRun : 0;
    })();

    container.innerHTML = `
      <div class="page-enter">
        <div class="page-header">
          <div class="page-title-group">
            <div class="page-eyebrow">History</div>
            <h1 class="page-title">Calendar</h1>
            <p class="page-subtitle">Visual markers for completed days, missed days, and connected streak runs.</p>
          </div>
          <div class="page-header-actions">
            <select class="select" id="cal-habit-filter" style="width:auto;min-width:190px" aria-label="Filter calendar by habit">
              <option value="all" ${habitFilter === 'all' ? 'selected' : ''}>All Active Habits</option>
              ${activeHabits.map(h => `
                <option value="${escapeHtml(h.id)}" ${habitFilter === h.id ? 'selected' : ''}>${escapeHtml(h.icon)} ${escapeHtml(h.name)}</option>
              `).join('')}
            </select>
            <button type="button" class="btn-ghost-icon topbar-guide-btn" data-open-guide="calendar" title="How to use Tabby" aria-label="How to use Tabby">${icon('guide')}</button>
          </div>
        </div>

        <section class="kpi-grid" aria-label="Monthly summary">
          <div class="kpi-card">
            <div class="kpi-icon-box" style="background:var(--accent-soft);color:var(--accent)">${icon('target')}</div>
            <div class="kpi-body">
              <div class="kpi-label">Monthly Completion</div>
              <div class="kpi-value">${monthRate}%</div>
              <div class="kpi-sub">${monthDone}/${monthTotal} check-ins</div>
            </div>
          </div>
          <div class="kpi-card">
            <div class="kpi-icon-box" style="background:var(--success-soft);color:var(--success)">${icon('check')}</div>
            <div class="kpi-body">
              <div class="kpi-label">Completed Days</div>
              <div class="kpi-value">${completedDays}</div>
              <div class="kpi-sub">100% scheduled done</div>
            </div>
          </div>
          <div class="kpi-card">
            <div class="kpi-icon-box" style="background:var(--danger-soft);color:var(--danger)">${icon('calendar')}</div>
            <div class="kpi-body">
              <div class="kpi-label">Missed Days</div>
              <div class="kpi-value">${missedDays}</div>
              <div class="kpi-sub">Zero scheduled done</div>
            </div>
          </div>
          <div class="kpi-card">
            <div class="kpi-icon-box" style="background:var(--warning-soft);color:var(--warning)">${icon('flame')}</div>
            <div class="kpi-body">
              <div class="kpi-label">Peak Streak</div>
              <div class="kpi-value">${peakMonthStreak} <span style="font-size:13px;font-weight:600;color:var(--text-muted)">days</span></div>
              <div class="kpi-sub">${Store.MONTH_NAMES[viewMonth]} run</div>
            </div>
          </div>
        </section>

        <div class="calendar-layout">
          <!-- Month Grid -->
          <section class="card" aria-label="Monthly calendar grid">
            <div class="cal-controls">
              <div class="cal-month-nav">
                <button type="button" class="btn-ghost-icon" id="cal-prev" aria-label="Previous month">${icon('chevLeft')}</button>
                <h2 class="cal-month-title">${Store.MONTH_NAMES[viewMonth]} ${viewYear}</h2>
                <button type="button" class="btn-ghost-icon" id="cal-next" aria-label="Next month">${icon('chevRight')}</button>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="cal-today">Today</button>
            </div>

            <div class="cal-weekdays" aria-hidden="true">
              ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(w => `<div class="cal-weekday">${w}</div>`).join('')}
            </div>

            <div class="cal-grid">
              ${cellsHtml.join('')}
            </div>

            <div class="cal-legend" aria-label="Calendar marker legend">
              <span class="cal-legend-item">
                <span class="legend-dot" style="background:var(--success);color:#fff">✓</span>
                <span>Completed</span>
              </span>
              <span class="cal-legend-item">
                <span class="legend-dot" style="background:var(--accent-soft);border:1.5px solid var(--accent);width:10px;height:10px"></span>
                <span>Partial</span>
              </span>
              <span class="cal-legend-item">
                <span class="legend-dot" style="background:var(--danger-soft);color:var(--danger)">×</span>
                <span>Missed</span>
              </span>
              <span class="cal-legend-item">
                <span class="legend-streak-line"></span>
                <span>Streak run</span>
              </span>
            </div>
          </section>

          <!-- Selected Day Detail -->
          <aside class="card" aria-label="Selected day details">
            <div class="card-header" style="margin-bottom:14px">
              <div>
                <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:var(--accent)">
                  ${selectedDate === tKey ? 'Today' : (selFuture ? 'Upcoming' : 'Past Day')}${selStreak >= 2 ? ` · 🔥 ${selStreak}d streak` : ''}
                </div>
                <h2 class="card-title" style="font-size:15.5px;margin-top:2px">${escapeHtml(Store.formatDisplayDate(selectedDate, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }))}</h2>
              </div>
              <span class="meta-pill tabular" style="font-weight:650">${selSummary.done}/${selSummary.total}</span>
            </div>

            ${selFuture ? `
              <div class="empty-state" style="padding:26px 10px">
                <div class="empty-state-icon">🗓️</div>
                <h3>Future date</h3>
                <p>Logging opens once this day arrives. ${selSummary.total} habit${selSummary.total === 1 ? '' : 's'} scheduled.</p>
              </div>
            ` : selSummary.total === 0 ? `
              <div class="empty-state" style="padding:26px 10px">
                <div class="empty-state-icon">🌿</div>
                <h3>${activeHabits.length === 0 ? 'No habits added yet' : 'Rest day'}</h3>
                <p>${activeHabits.length === 0 ? 'Create your first habit to start tracking daily check-ins on the calendar.' : 'No habits were scheduled for this date.'}</p>
                ${activeHabits.length === 0 ? `<button type="button" class="btn btn-primary btn-sm" data-go="add-habit">${icon('add')} Add Habit</button>` : ''}
              </div>
            ` : `
              <div class="today-list">
                ${selSummary.scheduled.map(h => {
                  const lg = Store.getLog(selectedDate, h.id);
                  return `<div class="habit-row ${lg.completed ? 'completed' : ''}" style="padding:10px 12px;--habit-color:${escapeHtml(h.color)}">
                    <button type="button" class="habit-check-btn ${lg.completed ? 'checked' : ''}" data-day-toggle="${escapeHtml(h.id)}"
                      aria-label="${lg.completed ? 'Mark incomplete' : 'Mark complete'}: ${escapeHtml(h.name)}">
                      ${icon('check')}
                    </button>
                    <div class="habit-emoji-badge" style="width:32px;height:32px;font-size:15px;border-radius:9px;background:${hexToRgba(h.color, 0.14)}">${escapeHtml(h.icon)}</div>
                    <div class="habit-row-info">
                      <div class="habit-row-name" style="font-size:13.5px">${escapeHtml(h.name)}</div>
                      <div class="habit-row-meta" style="font-size:11.5px">
                        ${h.type === 'count' ? `${lg.value}/${h.target} ${escapeHtml(h.unit)}` : (lg.completed ? 'Completed' : 'Not logged')}
                      </div>
                    </div>
                    ${h.type === 'count' ? `
                      <div class="stepper">
                        <button type="button" class="stepper-btn" data-day-step="${escapeHtml(h.id)}" data-dir="-1">−</button>
                        <span class="stepper-val" style="min-width:34px">${lg.value}</span>
                        <button type="button" class="stepper-btn" data-day-step="${escapeHtml(h.id)}" data-dir="1">+</button>
                      </div>
                    ` : ''}
                  </div>`;
                }).join('')}
              </div>
            `}

            <div class="day-note-box">
              <label class="form-label" for="day-note-textarea" style="display:flex;align-items:center;gap:6px">
                ${icon('note')} Daily Reflection Note
              </label>
              <textarea id="day-note-textarea" class="textarea" style="margin-top:6px;min-height:68px" placeholder="How did today feel? Any wins or blockers?">${escapeHtml(selNote)}</textarea>
              <div style="display:flex;justify-content:flex-end;margin-top:6px">
                <span id="day-note-saved" style="font-size:11.5px;color:var(--text-muted)">Auto-saved</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    `;

    bindEvents(container, app);
  }

  function bindEvents(container, app) {
    container.querySelectorAll('[data-open-guide]').forEach(btn => {
      btn.addEventListener('click', () => app.openGuideModal(btn.getAttribute('data-open-guide')));
    });

    container.querySelectorAll('[data-go]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-go');
        if (target === 'add-habit' && window.TabbyPages['add-habit']) {
          window.TabbyPages['add-habit'].resetDraftForEdit(null);
        }
        app.navigate(target);
      });
    });

    const prevBtn = container.querySelector('#cal-prev');
    const nextBtn = container.querySelector('#cal-next');
    const todayBtn = container.querySelector('#cal-today');
    const filterSel = container.querySelector('#cal-habit-filter');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        viewMonth--;
        if (viewMonth < 0) { viewMonth = 11; viewYear--; }
        render(container, app);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        viewMonth++;
        if (viewMonth > 11) { viewMonth = 0; viewYear++; }
        render(container, app);
      });
    }
    if (todayBtn) {
      todayBtn.addEventListener('click', () => {
        setSelectedDate(Store.todayKey());
        render(container, app);
      });
    }
    if (filterSel) {
      filterSel.addEventListener('change', () => {
        habitFilter = filterSel.value;
        render(container, app);
      });
    }

    container.querySelectorAll('[data-cal-date]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedDate = btn.getAttribute('data-cal-date');
        render(container, app);
      });
    });

    container.querySelectorAll('[data-day-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-day-toggle');
        const h = Store.getHabitById(id);
        const res = Store.toggleHabit(selectedDate, id);
        if (h && res) {
          app.toast(res.next.completed ? `Marked ${h.name} done` : `Unchecked ${h.name}`, () => {
            Store.setLog(selectedDate, id, res.prev.value, res.prev.note);
          });
        }
      });
    });

    container.querySelectorAll('[data-day-step]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-day-step');
        const dir = Number(btn.getAttribute('data-dir'));
        const h = Store.getHabitById(id);
        if (!h) return;
        Store.incrementHabit(selectedDate, id, dir * (h.step || 1));
      });
    });

    const noteArea = container.querySelector('#day-note-textarea');
    const savedLbl = container.querySelector('#day-note-saved');
    if (noteArea) {
      let timer = null;
      noteArea.addEventListener('input', () => {
        if (savedLbl) savedLbl.textContent = 'Saving…';
        clearTimeout(timer);
        timer = setTimeout(() => {
          Store.setDayNote(selectedDate, noteArea.value);
          if (savedLbl) savedLbl.textContent = 'Saved ✓';
        }, 320);
      });
    }
  }

  window.TabbyPages = window.TabbyPages || {};
  window.TabbyPages.calendar = { render, setSelectedDate };
})();
