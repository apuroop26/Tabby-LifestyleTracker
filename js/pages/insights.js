/* ==========================================================================
   Tabby — Insights & Analytics Page
   Completion trends, weekday consistency, category stats, leaderboard & data tools
   ========================================================================== */

(function () {
  const { icon, escapeHtml, hexToRgba } = window.TabbyUI;
  const Store = window.TabbyStore;
  const Coach = window.TabbyCoach;
  const Challenges = window.TabbyChallenges;
  const Charts = window.TabbyCharts;

  let rangeDays = 30; // 7 | 30 | 90
  let coachFilter = 'all'; // all | struggle | success
  let timelineFilter = 'all'; // all | milestone | streak | challenge | coach
  let timelineOrder = 'newest'; // newest | chronological

  function buildTakeaways(data) {
    const tips = [];
    if (data.leaderboard.length === 0) {
      return [{ icon: '🌱', html: 'Add a couple of daily habits and check in for a few days to unlock personalized insights.' }];
    }

    // Trend comparison
    if (data.delta > 0) {
      tips.push({ icon: '📈', html: `Your completion rate is <strong>up ${data.delta}%</strong> compared to the previous ${data.days} days.` });
    } else if (data.delta < 0) {
      tips.push({ icon: '🧭', html: `Completion dipped <strong>${Math.abs(data.delta)}%</strong> vs the previous period — try narrowing focus to 2–3 anchor habits.` });
    } else {
      tips.push({ icon: '⚖️', html: `Your consistency held steady at <strong>${data.rate}%</strong> across the last ${data.days} days.` });
    }

    // Strongest day of week
    const validDow = data.dowOrder.filter(d => d.total > 0);
    if (validDow.length >= 2) {
      const sortedDow = validDow.slice().sort((a, b) => b.rate - a.rate);
      const best = sortedDow[0];
      const worst = sortedDow[sortedDow.length - 1];
      tips.push({ icon: '📅', html: `Strongest day is <strong>${best.fullLabel} (${best.rate}%)</strong>. Lighten or pair tasks on <strong>${worst.fullLabel} (${worst.rate}%)</strong>.` });
    }

    // Best time of day
    if (data.todStats.length >= 2) {
      const sortedTod = data.todStats.slice().sort((a, b) => b.rate - a.rate);
      const topTod = sortedTod[0];
      tips.push({ icon: topTod.icon, html: `<strong>${topTod.label}</strong> habits perform best at <strong>${topTod.rate}%</strong> completion.` });
    }

    // Opportunity habit
    const lowest = data.leaderboard[data.leaderboard.length - 1];
    if (lowest && lowest.rate < 80) {
      tips.push({ icon: '💡', html: `Biggest opportunity: <strong>${escapeHtml(lowest.habit.name)}</strong> (${lowest.rate}%). Making the daily goal smaller can restart momentum.` });
    }

    return tips.slice(0, 4);
  }

  function render(container, app) {
    const data = Store.getInsights(rangeDays);
    const coach = Coach.analyze();
    const challengesList = Challenges ? Challenges.getChallenges() : [];
    const badges = Challenges ? Challenges.getAchievements() : [];
    const unlockedCount = badges.filter(b => b.unlocked).length;
    const timelineData = Challenges ? Challenges.buildTimeline() : { dayOne: Store.todayKey(), events: [] };
    const filteredTimeline = timelineData.events
      .filter(ev => timelineFilter === 'all' || ev.type === timelineFilter)
      .slice();
    if (timelineOrder === 'chronological') filteredTimeline.reverse();

    const bestOverallStreak = Store.getBestOverallStreak();
    const topHabit = data.leaderboard[0] || null;
    const takeaways = buildTakeaways(data);
    const tKey = Store.todayKey();
    const filteredCoachRecs = coach.recommendations.filter(r => coachFilter === 'all' || r.category === coachFilter);
    const peakWindowStreak = data.streakSeries && data.streakSeries.length > 0
      ? Math.max(...data.streakSeries.map(d => d.streak))
      : 0;
    const latestStreak = data.streakSeries && data.streakSeries.length > 0
      ? data.streakSeries[data.streakSeries.length - 1].streak
      : 0;

    container.innerHTML = `
      <div class="page-enter">
        <div class="page-header">
          <div class="page-title-group">
            <div class="page-eyebrow">Analytics</div>
            <h1 class="page-title">Insights</h1>
            <p class="page-subtitle">Spot patterns, tackle challenges, earn animated badges, and export your journey.</p>
          </div>
          <div class="page-header-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="ins-share-card">${icon('spark')} Share PNG Card</button>
            <button type="button" class="btn btn-secondary btn-sm" id="ins-export-infographic">${icon('download')} Export Infographic</button>
            <div class="pill-group" role="tablist" aria-label="Time range">
              ${[7, 30, 90].map(d => `
                <button type="button" class="pill-btn ${rangeDays === d ? 'active' : ''}" data-range="${d}">${d} Days</button>
              `).join('')}
            </div>
            <button type="button" class="btn-ghost-icon topbar-guide-btn compact" data-open-guide="insights" title="How to use Tabby" aria-label="How to use Tabby">${icon('guide')}</button>
          </div>
        </div>

        <!-- Hero KPI Strip -->
        <section class="kpi-grid">
          <div class="kpi-card">
            ${Charts.progressRingSvg(data.rate, {
              size: 48,
              stroke: 5,
              color: data.rate >= 75 ? 'var(--success)' : 'var(--accent)',
              label: `${data.rate}%`
            })}
            <div class="kpi-body">
              <div class="kpi-label">Completion Rate</div>
              <div class="kpi-value">${data.rate}%</div>
              <div class="kpi-sub" style="color:${data.delta >= 0 ? 'var(--success)' : 'var(--danger)'}">
                ${data.delta > 0 ? `↑ +${data.delta}%` : data.delta < 0 ? `↓ ${data.delta}%` : '→ Steady'} vs prev ${rangeDays}d
              </div>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-icon-box" style="background:var(--warning-soft);color:var(--warning)">${icon('flame')}</div>
            <div class="kpi-body">
              <div class="kpi-label">Best Habit Streak</div>
              <div class="kpi-value">${bestOverallStreak} <span style="font-size:13px;font-weight:650;color:var(--text-muted)">days</span></div>
              <div class="kpi-sub">All-time personal record</div>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-icon-box" style="background:var(--success-soft);color:var(--success)">${icon('trophy')}</div>
            <div class="kpi-body">
              <div class="kpi-label">Perfect Days</div>
              <div class="kpi-value">${data.perfectDays}</div>
              <div class="kpi-sub">In the last ${rangeDays} days</div>
            </div>
          </div>

          <div class="kpi-card">
            <div class="kpi-icon-box" style="background:var(--accent-soft);color:var(--accent)">${icon('spark')}</div>
            <div class="kpi-body">
              <div class="kpi-label">Most Consistent</div>
              <div class="kpi-value" style="font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                ${topHabit ? `${escapeHtml(topHabit.habit.icon)} ${escapeHtml(topHabit.habit.name)}` : '—'}
              </div>
              <div class="kpi-sub">${topHabit ? `${topHabit.rate}% · ${topHabit.currentStreak}d streak` : 'No data yet'}</div>
            </div>
          </div>
        </section>

        <!-- Adaptive Habit Coach Section -->
        <section class="card" style="margin-bottom:20px" aria-label="Adaptive Habit Coach">
          <div class="card-header">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <h2 class="card-title">${icon('spark')} Adaptive Habit Coach</h2>
              <span class="coach-mode-pill ${escapeHtml(coach.mode)}">${escapeHtml(coach.modeLabel)}</span>
            </div>
            <div class="pill-group" role="tablist" aria-label="Filter coach recommendations">
              <button type="button" class="pill-btn ${coachFilter === 'all' ? 'active' : ''}" data-coach-filter="all">All (${coach.recommendations.length})</button>
              <button type="button" class="pill-btn ${coachFilter === 'struggle' ? 'active' : ''}" data-coach-filter="struggle">Support (${coach.recommendations.filter(r => r.category === 'struggle').length})</button>
              <button type="button" class="pill-btn ${coachFilter === 'success' ? 'active' : ''}" data-coach-filter="success">Level Up (${coach.recommendations.filter(r => r.category === 'success').length})</button>
            </div>
          </div>

          <div class="coach-overview-box">
            <div style="min-width:0;flex:1">
              <div style="font-size:14px;font-weight:650;color:var(--text)">${escapeHtml(coach.headline)}</div>
              <div style="font-size:12.5px;color:var(--text-secondary);margin-top:3px">${escapeHtml(coach.encouragement)}</div>
              ${coach.rewardBanner ? `<div class="coach-reward-line" style="margin-top:8px">🎁 ${escapeHtml(coach.rewardBanner)}</div>` : ''}
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="coach-refresh-dismissed">Refresh Tips</button>
          </div>

          ${filteredCoachRecs.length === 0 ? `
            <div class="empty-state" style="padding:22px 12px">
              <div class="empty-state-icon">✨</div>
              <h3>No active suggestions in this view</h3>
              <p>Keep logging daily check-ins — your Coach adjusts dynamically as your patterns evolve.</p>
            </div>
          ` : `
            <div class="coach-cards-grid">
              ${filteredCoachRecs.map(rec => `
                <article class="coach-card">
                  <div class="coach-card-head">
                    <div class="coach-card-habit">
                      <span class="habit-emoji-badge" style="width:36px;height:36px;font-size:17px;background:${hexToRgba(rec.habit.color, 0.13)}">${escapeHtml(rec.habit.icon)}</span>
                      <div style="min-width:0">
                        <div class="coach-card-title">${escapeHtml(rec.title)}</div>
                        <div class="coach-card-diag">${escapeHtml(rec.diagnosis)}</div>
                      </div>
                    </div>
                    <span class="coach-mode-pill ${rec.category === 'struggle' ? 'recovery' : 'thriving'}">
                      ${rec.category === 'struggle' ? 'Support' : 'Level Up'}
                    </span>
                  </div>

                  <ul class="coach-tips-list">
                    ${rec.tips.map(t => `<li>${escapeHtml(t)}</li>`).join('')}
                  </ul>

                  <div class="coach-actions-row">
                    ${rec.actions.length > 0 ? rec.actions.map(act => `
                      <button type="button" class="coach-action-btn ${rec.category === 'success' ? 'success' : ''}"
                        data-ins-coach-apply="${escapeHtml(rec.habit.id)}" data-ins-coach-key="${escapeHtml(act.key)}">
                        ${escapeHtml(act.applyLabel)}
                      </button>
                    `).join('') : (rec.appliedCount > 0 ? `<span class="meta-pill" style="background:var(--success-soft);color:var(--success)">Adjustments applied ✓</span>` : '')}
                    <button type="button" class="btn btn-secondary btn-sm" style="height:28px;font-size:11.5px;margin-left:auto" data-ins-coach-dismiss="${escapeHtml(rec.id)}">
                      Dismiss
                    </button>
                  </div>
                </article>
              `).join('')}
            </div>
          `}
        </section>

        <!-- Consistency Trends + Streak Growth -->
        <div class="insights-grid-2">
          <section class="card">
            <div class="card-header">
              <h2 class="card-title">${icon('insights')} Consistency Trends</h2>
              <div class="chart-legend-inline">
                <span class="chart-legend-item"><span class="chart-legend-dot" style="background:var(--accent)"></span>Daily %</span>
                <span class="chart-legend-item"><span class="chart-legend-line"></span>7d avg</span>
              </div>
            </div>
            ${Charts.trendChartHtml(data.series, 'consistency-trend')}
          </section>

          <section class="card">
            <div class="card-header">
              <h2 class="card-title">${icon('flame')} Streak Growth</h2>
              <span class="meta-pill tabular">Current ${latestStreak}d · Peak ${peakWindowStreak}d</span>
            </div>
            ${Charts.streakGrowthChartHtml(data.streakSeries, 'streak-growth')}
          </section>
        </div>

        <!-- Behavioral Patterns: Day-of-Week + Time-of-Day & Friction -->
        <div class="insights-grid-2">
          <section class="card">
            <div class="card-header">
              <h2 class="card-title">${icon('calendar')} Behavioral Patterns: Weekly</h2>
              <span class="meta-pill tabular">${rangeDays}d rhythm</span>
            </div>
            ${Charts.weekdayChartHtml(data.dowOrder)}
            <div class="pattern-split-strip">
              <div class="pattern-mini-box">
                <span class="pattern-mini-lbl">Weekdays (Mon–Fri)</span>
                <span class="pattern-mini-val">${data.weekSplit.weekdayRate}%</span>
              </div>
              <div class="pattern-mini-box">
                <span class="pattern-mini-lbl">Weekends (Sat–Sun)</span>
                <span class="pattern-mini-val">${data.weekSplit.weekendRate}%</span>
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-header">
              <h2 class="card-title">${icon('clock')} Behavioral Patterns: Time & Friction</h2>
              <span class="meta-pill tabular">${data.todStats.length} windows</span>
            </div>
            ${Charts.timeOfDayChartHtml(data.todStats)}
            ${data.difficultyStats.length > 0 ? `
              <div class="pattern-split-strip" style="grid-template-columns:repeat(${Math.min(3, data.difficultyStats.length)},minmax(0,1fr))">
                ${data.difficultyStats.map(df => `
                  <div class="pattern-mini-box">
                    <span class="pattern-mini-lbl"><span style="width:7px;height:7px;border-radius:50%;background:${df.color};display:inline-block;margin-right:5px"></span>${escapeHtml(df.label)}</span>
                    <span class="pattern-mini-val">${df.rate}%</span>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </section>
        </div>

        <!-- Category Breakdown + Key Takeaways -->
        <div class="insights-grid-2">
          <section class="card">
            <div class="card-header">
              <h2 class="card-title">${icon('target')} Category Breakdown</h2>
              <span class="meta-pill tabular">${data.completedCount}/${data.scheduledCount} done</span>
            </div>
            ${data.categories.length === 0 ? `
              <p style="color:var(--text-muted);font-size:13px">No categories tracked yet.</p>
            ` : `
              <div class="summary-cat-list" style="gap:13px">
                ${data.categories.map(c => `
                  <div class="summary-cat-row">
                    <div class="summary-cat-head">
                      <span>${c.emoji} ${escapeHtml(c.label)} <span style="color:var(--text-muted);font-weight:500">(${c.habitsCount})</span></span>
                      <span class="tabular"><strong>${c.rate}%</strong> <span style="color:var(--text-muted)">(${c.done}/${c.total})</span></span>
                    </div>
                    <div class="summary-cat-track" style="height:8px">
                      <div class="summary-cat-fill" style="width:${c.rate}%;background:${c.color}"></div>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </section>

          <section class="card">
            <div class="card-header">
              <h2 class="card-title">${icon('spark')} Key Takeaways</h2>
            </div>
            <div class="takeaways-list">
              ${takeaways.map(t => `
                <div class="takeaway-item">
                  <span class="takeaway-icon">${t.icon}</span>
                  <div>${t.html}</div>
                </div>
              `).join('')}
            </div>
          </section>
        </div>

        <!-- Performance Leaderboard -->
        <section class="card" style="margin-bottom:20px">
          <div class="card-header">
            <h2 class="card-title">${icon('trophy')} Habit Performance Leaderboard</h2>
            <span class="meta-pill">Last ${rangeDays} days</span>
          </div>
          ${data.leaderboard.length === 0 ? `
            <div class="empty-state" style="padding:20px">
              <p>Create habits to compare performance and streaks here.</p>
            </div>
          ` : `
            <div class="table-scroll">
              <table class="leaderboard-table">
                <thead>
                  <tr>
                    <th>Habit</th>
                    <th>Completion Rate</th>
                    <th>Current Streak</th>
                    <th>Best Streak</th>
                    <th>14-Day Activity</th>
                  </tr>
                </thead>
                <tbody>
                  ${data.leaderboard.map(row => {
                    const dots = [];
                    for (let i = 13; i >= 0; i--) {
                      const dk = Store.addDays(tKey, -i);
                      const sched = Store.isHabitScheduledOn(row.habit, dk);
                      const lg = Store.getLog(dk, row.habit.id);
                      const bg = !sched ? 'var(--bg-subtle)' : (lg.completed ? row.habit.color : (lg.value > 0 ? hexToRgba(row.habit.color, 0.4) : 'var(--bg-subtle)'));
                      dots.push(`<span style="width:9px;height:9px;border-radius:3px;display:inline-block;background:${bg};opacity:${sched ? 1 : 0.35}"></span>`);
                    }
                    return `<tr>
                      <td>
                        <div class="lb-habit-cell">
                          <span class="habit-emoji-badge" style="width:32px;height:32px;font-size:15px;border-radius:9px;background:${hexToRgba(row.habit.color, 0.14)}">${escapeHtml(row.habit.icon)}</span>
                          <div>
                            <div>${escapeHtml(row.habit.name)}</div>
                            <div style="font-size:11px;font-weight:500;color:var(--text-muted)">${escapeHtml(Store.formatFrequencyLabel(row.habit))} · ${escapeHtml(Store.getDifficulty(row.habit.difficulty).label)}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div class="lb-rate-wrap">
                          <div class="lb-rate-track"><div class="lb-rate-fill" style="width:${row.rate}%;background:${escapeHtml(row.habit.color)}"></div></div>
                          <span class="tabular" style="font-weight:750;min-width:36px;text-align:right">${row.rate}%</span>
                        </div>
                      </td>
                      <td class="tabular" style="font-weight:750">🔥 ${row.currentStreak}d</td>
                      <td class="tabular" style="color:var(--text-secondary)">${row.longestStreak}d</td>
                      <td><div style="display:flex;gap:3px;align-items:center">${dots.join('')}</div></td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          `}
        </section>

        <!-- Challenge Modes + Animated Achievement Badges -->
        <section class="card" style="margin-bottom:20px" aria-label="Challenge Modes and Achievement Badges">
          <div class="card-header">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <h2 class="card-title">${icon('trophy')} Challenge Modes</h2>
              <span class="meta-pill tabular">${challengesList.filter(c => c.completed).length} won · ${challengesList.filter(c => c.joined && !c.completed).length} active</span>
            </div>
            <button type="button" class="card-link" id="ins-share-challenge">Share Challenge PNG</button>
          </div>

          <div class="challenges-grid">
            ${challengesList.map(ch => `
              <article class="challenge-card ${ch.completed ? 'completed' : ''}">
                <div class="challenge-head">
                  <div style="display:flex;align-items:flex-start;gap:10px;min-width:0">
                    <span class="habit-emoji-badge" style="width:36px;height:36px;font-size:17px;background:${hexToRgba(ch.color, 0.14)}">${ch.icon}</span>
                    <div style="min-width:0">
                      <div class="challenge-title">${escapeHtml(ch.title)}</div>
                      <div class="challenge-sub">${escapeHtml(ch.subtitle)}</div>
                    </div>
                  </div>
                  <span class="coach-mode-pill ${ch.completed ? 'thriving' : (ch.joined ? 'steady' : '')}" style="${!ch.joined ? 'background:var(--bg-subtle);color:var(--text-muted)' : ''}">
                    ${ch.completed ? 'Won ✓' : (ch.joined ? 'Active' : 'Open')}
                  </span>
                </div>

                <div class="challenge-progress-wrap">
                  <div class="challenge-progress-meta">
                    <span>${ch.joined ? `${ch.progress}/${ch.target} days` : `Goal: ${ch.target} days`}</span>
                    <span>${ch.joined ? `${ch.pct}%` : escapeHtml(ch.badgeName)}</span>
                  </div>
                  <div class="challenge-progress-track">
                    <div class="challenge-progress-fill" style="width:${ch.joined ? ch.pct : 0}%;background:${ch.completed ? 'var(--success)' : escapeHtml(ch.color)}"></div>
                  </div>
                </div>

                <div class="challenge-footer">
                  ${ch.completed ? `
                    <span style="font-size:11.5px;font-weight:600;color:var(--success)">🏅 ${escapeHtml(ch.badgeName)}</span>
                    <button type="button" class="coach-inline-apply" data-share-challenge-btn="${escapeHtml(ch.id)}">Share Win</button>
                  ` : ch.joined ? `
                    <span style="font-size:11.5px;color:var(--text-muted)">Started ${escapeHtml(Store.formatShortDate(ch.startedAt))}</span>
                    <button type="button" class="btn btn-secondary btn-sm" style="height:28px;font-size:11.5px" data-leave-challenge="${escapeHtml(ch.id)}">Leave</button>
                  ` : `
                    <span style="font-size:11.5px;color:var(--text-muted)">Unlocks "${escapeHtml(ch.badgeName)}"</span>
                    <button type="button" class="btn btn-primary btn-sm" style="height:28px;font-size:11.5px" data-join-challenge="${escapeHtml(ch.id)}">Start Challenge</button>
                  `}
                </div>
              </article>
            `).join('')}
          </div>

          <div style="margin-top:20px;padding-top:18px;border-top:1px solid var(--border)">
            <div class="card-header" style="margin-bottom:12px">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                <h3 class="card-title">${icon('spark')} Animated Achievement Badges</h3>
                <span class="meta-pill tabular">${unlockedCount}/${badges.length} unlocked</span>
              </div>
              <button type="button" class="card-link" id="ins-share-streak">Share Streak Badge</button>
            </div>

            <div class="badges-grid">
              ${badges.map(b => `
                <button type="button" class="badge-card ${b.unlocked ? 'unlocked' : 'locked'}" data-badge-share="${b.unlocked ? escapeHtml(b.id) : ''}" title="${escapeHtml(b.desc)}">
                  <div class="badge-icon-orb" style="background:${hexToRgba(b.color, b.unlocked ? 0.16 : 0.08)}">${b.icon}</div>
                  <div class="badge-title">${escapeHtml(b.title)}</div>
                  <div class="badge-desc">${escapeHtml(b.desc)}</div>
                  <span class="badge-status-pill">${b.unlocked ? 'Unlocked ✓' : `${b.currentVal}/${b.req}`}</span>
                </button>
              `).join('')}
            </div>
          </div>
        </section>

        <!-- Scrollable Habit Journey Timeline (Day One -> Today) -->
        <section class="card" style="margin-bottom:20px" aria-label="Habit Journey Timeline">
          <div class="card-header" style="flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <h2 class="card-title">${icon('clock')} Habit Journey Timeline</h2>
              <span class="meta-pill tabular">Since ${escapeHtml(Store.formatShortDate(timelineData.dayOne))} · ${filteredTimeline.length} moments</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <div class="pill-group" role="tablist" aria-label="Filter timeline events">
                ${[
                  { id: 'all', lbl: 'All' },
                  { id: 'milestone', lbl: 'Milestones' },
                  { id: 'streak', lbl: 'Streaks' },
                  { id: 'challenge', lbl: 'Challenges' },
                  { id: 'coach', lbl: 'Coach' }
                ].map(f => `
                  <button type="button" class="pill-btn ${timelineFilter === f.id ? 'active' : ''}" data-tl-filter="${f.id}">${f.lbl}</button>
                `).join('')}
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="tl-order-toggle">
                ${timelineOrder === 'newest' ? 'Newest First' : 'Day One First'}
              </button>
            </div>
          </div>

          <div class="timeline-scroll">
            ${filteredTimeline.length === 0 ? `
              <div class="empty-state" style="padding:20px">
                <p>No timeline events match this filter yet.</p>
              </div>
            ` : `
              <div class="timeline-list">
                ${filteredTimeline.map(ev => `
                  <div class="timeline-item">
                    <span class="timeline-node" style="--node-color:${escapeHtml(ev.color)}"></span>
                    <div class="timeline-content">
                      <div class="timeline-top">
                        <span>${ev.icon}</span>
                        <span class="timeline-title">${escapeHtml(ev.title)}</span>
                        <span class="meta-pill" style="text-transform:capitalize">${escapeHtml(ev.type)}</span>
                      </div>
                      <div class="timeline-detail">${escapeHtml(ev.detail)}</div>
                    </div>
                    <span class="timeline-date">${escapeHtml(Store.formatShortDate(ev.dateKey))}</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </section>

        <!-- Data Management Footer Card -->
        <section class="card">
          <div class="data-tools-bar">
            <div>
              <div style="font-size:14px;font-weight:650">Data & Backups</div>
              <div style="font-size:12.5px;color:var(--text-muted)">${window.TabbySupabase && window.TabbySupabase.isAuthenticated() ? 'Synced with your Supabase account and cached locally.' : 'Everything stays privately in your browser’s local storage.'}</div>
            </div>
            <div class="data-tools-btns">
              <button type="button" class="btn btn-secondary btn-sm" id="ins-export">${icon('download')} Export JSON</button>
              <button type="button" class="btn btn-secondary btn-sm" id="ins-import">${icon('upload')} Import JSON</button>
              <button type="button" class="btn btn-secondary btn-sm" id="ins-clear-all">Clear All Data</button>
              ${window.TabbySupabase && window.TabbySupabase.isAuthenticated() ? `<button type="button" class="btn btn-danger btn-sm" id="ins-delete-account">${icon('trash')} Delete Account</button>` : ''}
            </div>
          </div>
        </section>
      </div>
    `;

    Charts.bindChartTooltips(container);
    bindEvents(container, app);
  }

  function bindEvents(container, app) {
    container.querySelectorAll('[data-open-guide]').forEach(btn => {
      btn.addEventListener('click', () => app.openGuideModal(btn.getAttribute('data-open-guide')));
    });

    container.querySelectorAll('[data-range]').forEach(btn => {
      btn.addEventListener('click', () => {
        rangeDays = Number(btn.getAttribute('data-range'));
        render(container, app);
      });
    });

    container.querySelectorAll('[data-coach-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        coachFilter = btn.getAttribute('data-coach-filter');
        render(container, app);
      });
    });

    container.querySelectorAll('[data-ins-coach-apply]').forEach(btn => {
      btn.addEventListener('click', () => {
        const hid = btn.getAttribute('data-ins-coach-apply');
        const key = btn.getAttribute('data-ins-coach-key');
        const analysis = Coach.analyze();
        const rec = analysis.byHabitId[hid];
        const act = rec && rec.actions.find(a => a.key === key);
        if (!act) return;
        const updated = Coach.applyAction(hid, act.key, act.payload);
        if (updated) {
          app.toast(`Applied "${act.applyLabel}" to ${updated.name}!`);
        }
      });
    });

    container.querySelectorAll('[data-ins-coach-dismiss]').forEach(btn => {
      btn.addEventListener('click', () => {
        Coach.dismissRecommendation(btn.getAttribute('data-ins-coach-dismiss'));
        render(container, app);
      });
    });

    const refreshBtn = container.querySelector('#coach-refresh-dismissed');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        Coach.clearDismissed();
        render(container, app);
        app.toast('Coach recommendations refreshed.');
      });
    }

    const shareCardBtn = container.querySelector('#ins-share-card');
    if (shareCardBtn) shareCardBtn.addEventListener('click', () => app.openShareModal('streak'));

    const shareChallengeBtn = container.querySelector('#ins-share-challenge');
    if (shareChallengeBtn) shareChallengeBtn.addEventListener('click', () => app.openShareModal('challenge'));

    const shareStreakBtn = container.querySelector('#ins-share-streak');
    if (shareStreakBtn) shareStreakBtn.addEventListener('click', () => app.openShareModal('streak'));

    container.querySelectorAll('[data-badge-share]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-badge-share');
        if (id) app.openShareModal(id === 'bdg_challenger' ? 'challenge' : 'streak');
      });
    });

    const infographicBtn = container.querySelector('#ins-export-infographic');
    if (infographicBtn) infographicBtn.addEventListener('click', () => app.openInfographicModal());

    container.querySelectorAll('[data-share-challenge-btn]').forEach(btn => {
      btn.addEventListener('click', () => app.openShareModal('challenge'));
    });

    container.querySelectorAll('[data-join-challenge]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!Challenges) return;
        const id = btn.getAttribute('data-join-challenge');
        Challenges.joinChallenge(id);
        render(container, app);
        app.toast('Challenge started! Keep checking in daily.');
      });
    });

    container.querySelectorAll('[data-leave-challenge]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!Challenges) return;
        const id = btn.getAttribute('data-leave-challenge');
        Challenges.leaveChallenge(id);
        render(container, app);
        app.toast('Left challenge.');
      });
    });

    container.querySelectorAll('[data-tl-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        timelineFilter = btn.getAttribute('data-tl-filter');
        render(container, app);
      });
    });

    const orderToggle = container.querySelector('#tl-order-toggle');
    if (orderToggle) {
      orderToggle.addEventListener('click', () => {
        timelineOrder = timelineOrder === 'newest' ? 'chronological' : 'newest';
        render(container, app);
      });
    }

    const expBtn = container.querySelector('#ins-export');
    if (expBtn) expBtn.addEventListener('click', () => app.exportData());

    const impBtn = container.querySelector('#ins-import');
    if (impBtn) impBtn.addEventListener('click', () => app.triggerImport());

    const clearBtn = container.querySelector('#ins-clear-all');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        app.confirmModal({
          title: 'Clear All Data?',
          message: 'This will permanently delete every habit, log entry, and note stored in Tabby.',
          confirmLabel: 'Clear Everything',
          danger: true,
          onConfirm: () => {
            Store.clearAllData();
            app.toast('All data cleared.');
          }
        });
      });
    }

    const delAccountBtn = container.querySelector('#ins-delete-account');
    if (delAccountBtn) {
      delAccountBtn.addEventListener('click', () => app.promptDeleteAccount());
    }
  }

  window.TabbyPages = window.TabbyPages || {};
  window.TabbyPages.insights = { render };
})();
