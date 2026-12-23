/* ==========================================================================
   Tabby — Challenge Modes, Animated Achievement Badges & Journey Timeline
   ========================================================================== */

(function () {
  const CHALLENGES_KEY = 'tabby_challenges_v1';

  const CHALLENGE_CATALOG = [
    {
      id: 'chl_streak_7',
      kind: 'streak',
      title: '7-Day Streak Sprint',
      subtitle: 'Keep your momentum alive for 7 consecutive days.',
      icon: '🔥',
      color: '#5B6AD0',
      targetDays: 7,
      badgeName: '7-Day Sprinter'
    },
    {
      id: 'chl_weekend',
      kind: 'weekend',
      title: 'Weekend Intensive',
      subtitle: 'Hit 75%+ completion across Saturday & Sunday.',
      icon: '⚡',
      color: '#C98A4B',
      targetDays: 2,
      minRate: 75,
      badgeName: 'Weekend Warrior'
    },
    {
      id: 'chl_cat_health',
      kind: 'category',
      category: 'health',
      title: 'Health Vitality (5 Days)',
      subtitle: 'Complete all scheduled Health habits on 5 days.',
      icon: '🌿',
      color: '#4B9B7E',
      targetDays: 5,
      badgeName: 'Vitality Finisher'
    },
    {
      id: 'chl_cat_mind',
      kind: 'category',
      category: 'mindfulness',
      title: 'Mindful Calm (5 Days)',
      subtitle: 'Log Mindfulness habits cleanly across 5 days.',
      icon: '🧘',
      color: '#6D68B8',
      targetDays: 5,
      badgeName: 'Calm Architect'
    },
    {
      id: 'chl_cat_learn',
      kind: 'category',
      category: 'learning',
      title: 'Deep Focus & Learning',
      subtitle: 'Check in on Learning or Productivity habits 6 times.',
      icon: '📚',
      color: '#5388C4',
      categories: ['learning', 'productivity'],
      targetDays: 6,
      badgeName: 'Focus Scholar'
    }
  ];

  const BADGE_DEFS = [
    { id: 'bdg_first', title: 'First Spark', desc: 'Log your first completed habit', icon: '✨', color: '#5B6AD0', reqType: 'totalLogs', req: 1 },
    { id: 'bdg_streak_3', title: '3-Day Igniter', desc: 'Reach a 3-day habit streak', icon: '🌱', color: '#4B9B7E', reqType: 'bestStreak', req: 3 },
    { id: 'bdg_streak_7', title: '7-Day Builder', desc: 'Sustain a 7-day streak', icon: '🔥', color: '#C98A4B', reqType: 'bestStreak', req: 7 },
    { id: 'bdg_streak_14', title: '14-Day Rhythm', desc: 'Two full weeks unbroken', icon: '⚡', color: '#5388C4', reqType: 'bestStreak', req: 14 },
    { id: 'bdg_streak_21', title: '21-Day Loop', desc: 'Habit loop locked in', icon: '💫', color: '#6D68B8', reqType: 'bestStreak', req: 21 },
    { id: 'bdg_streak_30', title: '30-Day Mastery', desc: 'Full month streak record', icon: '👑', color: '#BF6B84', reqType: 'bestStreak', req: 30 },
    { id: 'bdg_perfect', title: 'Perfect Sweep', desc: 'Complete 100% in a day', icon: '🎯', color: '#3E9374', reqType: 'perfectDays', req: 1 },
    { id: 'bdg_challenger', title: 'Challenge Winner', desc: 'Complete any challenge mode', icon: '🏆', color: '#C28238', reqType: 'challengeWins', req: 1 }
  ];

  function createSeedChallenges() {
    const Store = window.TabbyStore;
    const tKey = Store.todayKey();
    return {
      joined: {
        // Active 7-day streak challenge started 5 days ago -> shows rich live progress (e.g., 5/7 or 6/7)
        chl_streak_7: {
          startedAt: Store.addDays(tKey, -5),
          completedAt: null
        },
        // Pre-completed Weekend Intensive from previous weekend so Challenge Win & Share Card work immediately
        chl_weekend: {
          startedAt: Store.addDays(tKey, -10),
          completedAt: Store.addDays(tKey, -3)
        },
        // Active Health 5-day challenge started 3 days ago
        chl_cat_health: {
          startedAt: Store.addDays(tKey, -3),
          completedAt: null
        }
      },
      coachEvents: [
        {
          id: 'ce_seed_1',
          dateKey: Store.addDays(tKey, -16),
          title: 'Coach Recovery Moment',
          detail: 'Bounced back after Dec 6 rest day and started an unbroken streak run.'
        },
        {
          id: 'ce_seed_2',
          dateKey: Store.addDays(tKey, -8),
          title: 'Morning Anchor Recognized',
          detail: 'Coach flagged Morning Walk (100% consistency) as your strongest anchor habit.'
        }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(CHALLENGES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.joined) {
          return {
            joined: parsed.joined,
            coachEvents: Array.isArray(parsed.coachEvents) ? parsed.coachEvents : []
          };
        }
      }
    } catch (e) {}
    const seed = createSeedChallenges();
    saveState(seed);
    return seed;
  }

  function saveState(next) {
    try {
      localStorage.setItem(CHALLENGES_KEY, JSON.stringify(next));
    } catch (e) {}
  }

  function resetChallenges() {
    const seed = createSeedChallenges();
    saveState(seed);
    return seed;
  }

  function clearChallenges() {
    const empty = { joined: {}, coachEvents: [] };
    saveState(empty);
    return empty;
  }

  function recordCoachMoment(title, detail) {
    const Store = window.TabbyStore;
    const st = loadState();
    const id = 'ce_' + Date.now().toString(36);
    const ev = {
      id,
      dateKey: Store.todayKey(),
      title,
      detail
    };
    st.coachEvents.unshift(ev);
    if (st.coachEvents.length > 40) st.coachEvents.length = 40;
    saveState(st);
    if (window.TabbySupabase) window.TabbySupabase.syncCoachEvent(ev);
  }

  function joinChallenge(challengeId) {
    const Store = window.TabbyStore;
    const st = loadState();
    if (!st.joined[challengeId]) {
      st.joined[challengeId] = {
        startedAt: Store.todayKey(),
        completedAt: null
      };
      saveState(st);
      if (window.TabbySupabase) window.TabbySupabase.syncChallenge(challengeId, st.joined[challengeId]);
    }
    return st.joined[challengeId];
  }

  function leaveChallenge(challengeId) {
    const st = loadState();
    if (st.joined[challengeId]) {
      delete st.joined[challengeId];
      saveState(st);
      if (window.TabbySupabase) window.TabbySupabase.syncChallenge(challengeId, null);
    }
  }

  function evaluateChallenge(def, joinInfo, st) {
    const Store = window.TabbyStore;
    const tKey = Store.todayKey();
    const joined = Boolean(joinInfo);
    const startKey = joinInfo ? joinInfo.startedAt : Store.addDays(tKey, -6);

    let progress = 0;
    const target = def.targetDays;
    let lastQualifyingDate = null;

    if (joinInfo && joinInfo.completedAt) {
      progress = target;
      lastQualifyingDate = joinInfo.completedAt;
    } else if (def.kind === 'streak') {
      // Count consecutive qualifying days (>=50% scheduled) from startKey up to today (or latest qualifying)
      let cur = 0;
      let cursor = startKey;
      for (let i = 0; i < 60 && cursor <= tKey; i++) {
        const sum = Store.getDaySummary(cursor);
        if (sum.total > 0) {
          const threshold = Math.max(1, Math.ceil(sum.total * 0.5));
          if (sum.done >= threshold) {
            cur++;
            lastQualifyingDate = cursor;
          } else if (cursor < tKey) {
            cur = 0;
          }
        }
        cursor = Store.addDays(cursor, 1);
      }
      progress = Math.min(target, cur);
    } else if (def.kind === 'weekend') {
      // Evaluate weekend days (Sat + Sun) since startKey (or most recent weekend)
      let hits = 0;
      let cursor = startKey;
      for (let i = 0; i < 45 && cursor <= tKey; i++) {
        const dow = Store.parseDateKey(cursor).getDay();
        if (dow === 0 || dow === 6) {
          const sum = Store.getDaySummary(cursor);
          if (sum.total > 0 && sum.rate >= (def.minRate || 75)) {
            hits++;
            lastQualifyingDate = cursor;
          }
        }
        cursor = Store.addDays(cursor, 1);
      }
      progress = Math.min(target, hits);
    } else if (def.kind === 'category') {
      const cats = def.categories || [def.category];
      const catHabits = Store.getHabits(false).filter(h => cats.includes(h.category));
      let hits = 0;
      let cursor = startKey;
      for (let i = 0; i < 60 && cursor <= tKey; i++) {
        const sched = catHabits.filter(h => Store.isHabitScheduledOn(h, cursor));
        if (sched.length > 0 && sched.every(h => Store.getLog(cursor, h.id).completed)) {
          hits++;
          lastQualifyingDate = cursor;
        }
        cursor = Store.addDays(cursor, 1);
      }
      progress = Math.min(target, hits);
    }

    const completed = joined && (Boolean(joinInfo.completedAt) || progress >= target);
    if (joined && completed && !joinInfo.completedAt && st) {
      joinInfo.completedAt = lastQualifyingDate || tKey;
      saveState(st);
    }

    const pct = Math.min(100, Math.round((progress / target) * 100));
    return {
      ...def,
      joined,
      startedAt: joinInfo ? joinInfo.startedAt : null,
      completedAt: joinInfo ? joinInfo.completedAt : null,
      completed,
      progress,
      target,
      pct
    };
  }

  function getChallenges() {
    const st = loadState();
    return CHALLENGE_CATALOG.map(def => evaluateChallenge(def, st.joined[def.id] || null, st));
  }

  function getAchievements() {
    const Store = window.TabbyStore;
    const totalLogs = Store.getAllTimeCompletedCount();
    const bestStreak = Store.getBestOverallStreak();
    const activeStreak = Store.getOverallActiveStreak();
    const maxStreak = Math.max(bestStreak, activeStreak);
    const insights90 = Store.getInsights(90);
    const perfectDays = insights90.perfectDays;
    const challenges = getChallenges();
    const challengeWins = challenges.filter(c => c.completed).length;

    const metrics = {
      totalLogs,
      bestStreak: maxStreak,
      perfectDays,
      challengeWins
    };

    return BADGE_DEFS.map(b => {
      const currentVal = metrics[b.reqType] || 0;
      const unlocked = currentVal >= b.req;
      const pct = Math.min(100, Math.round((currentVal / b.req) * 100));
      return {
        ...b,
        currentVal,
        unlocked,
        pct
      };
    });
  }

  /**
   * Build chronological Habit Journey Timeline from Day One through Today
   */
  function buildTimeline() {
    const Store = window.TabbyStore;
    const st = loadState();
    const tKey = Store.todayKey();
    const allHabits = Store.getHabits(true);
    const logDates = Object.keys(Store.getState().logs || {}).filter(dk => dk <= tKey).sort();
    const createdDates = allHabits.map(h => h.createdAt).filter(Boolean).sort();

    const dayOne = [logDates[0], createdDates[0]].filter(Boolean).sort()[0] || tKey;
    const events = [];

    // 1. Day One marker
    events.push({
      id: 'tl_day_one',
      dateKey: dayOne,
      type: 'milestone',
      icon: '🌱',
      color: '#4B9B7E',
      title: 'Day One — Habit Journey Started',
      detail: `Created your workspace with ${allHabits.length} habit${allHabits.length === 1 ? '' : 's'} tracked from ${Store.formatShortDate(dayOne)}.`
    });

    // 2. Habit additions after Day One
    allHabits.forEach(h => {
      if (h.createdAt && h.createdAt > dayOne) {
        events.push({
          id: `tl_add_${h.id}`,
          dateKey: h.createdAt,
          type: 'milestone',
          icon: h.icon,
          color: h.color,
          title: `Started "${h.name}"`,
          detail: `Added to ${Store.getCategory(h.category).label} (${Store.formatFrequencyLabel(h)} · ${Store.getDifficulty(h.difficulty).label}).`
        });
      }
    });

    // 3. Scan daily logs from Day One to Today for milestones, streak records & perfect days
    let cumulative = 0;
    const milestoneThresholds = [1, 25, 50, 100, 200, 300, 500];
    const hitThresholds = new Set();

    let activeStreak = 0;
    let streakRecord = 0;
    const streakMilestones = [3, 7, 14, 21, 30];
    const hitStreaks = new Set();

    let perfectCount = 0;
    let scan = dayOne;
    let guard = 0;

    while (scan <= tKey && guard < 400) {
      guard++;
      const sum = Store.getDaySummary(scan);
      if (sum.total > 0) {
        cumulative += sum.done;
        milestoneThresholds.forEach(th => {
          if (cumulative >= th && !hitThresholds.has(th)) {
            hitThresholds.add(th);
            events.push({
              id: `tl_cum_${th}`,
              dateKey: scan,
              type: 'milestone',
              icon: th === 1 ? '✨' : '🎯',
              color: '#5B6AD0',
              title: th === 1 ? 'First Habit Completed' : `${th} Total Check-Ins`,
              detail: th === 1
                ? 'Logged your very first completed check-in on Tabby.'
                : `Reached ${th} cumulative habit completions across your routines.`
            });
          }
        });

        const threshold = Math.max(1, Math.ceil(sum.total * 0.5));
        if (sum.done >= threshold) {
          activeStreak++;
          if (activeStreak > streakRecord && activeStreak >= 5 && (activeStreak === 7 || activeStreak === 14 || activeStreak === 21 || activeStreak >= streakRecord + 5)) {
            streakRecord = activeStreak;
          }
          streakMilestones.forEach(sm => {
            if (activeStreak === sm && !hitStreaks.has(sm)) {
              hitStreaks.add(sm);
              events.push({
                id: `tl_streak_${sm}`,
                dateKey: scan,
                type: 'streak',
                icon: sm >= 14 ? '👑' : '🔥',
                color: '#C98A4B',
                title: `${sm}-Day Streak Milestone`,
                detail: `Sustained ${sm} consecutive qualifying days — building real consistency.`
              });
            }
          });
        } else if (scan < tKey) {
          activeStreak = 0;
        }

        if (sum.done === sum.total) {
          perfectCount++;
          if (perfectCount === 1 || scan === tKey || perfectCount % 5 === 0) {
            events.push({
              id: `tl_perf_${scan}`,
              dateKey: scan,
              type: 'milestone',
              icon: '⭐',
              color: '#3E9374',
              title: perfectCount === 1 ? 'First Perfect Day (100%)' : `Perfect Day #${perfectCount}`,
              detail: `Completed all ${sum.total} scheduled habits on ${Store.formatShortDate(scan)}.`
            });
          }
        }
      }
      scan = Store.addDays(scan, 1);
    }

    // 4. Top individual habit streak record highlight
    let bestHabit = null;
    let bestHabitLen = 0;
    allHabits.filter(h => !h.archived).forEach(h => {
      const s = Store.getHabitStreaks(h.id);
      if (s.longest > bestHabitLen) {
        bestHabitLen = s.longest;
        bestHabit = h;
      }
    });
    if (bestHabit && bestHabitLen >= 5) {
      events.push({
        id: `tl_record_${bestHabit.id}`,
        dateKey: tKey,
        type: 'streak',
        icon: '🏆',
        color: bestHabit.color,
        title: `Personal Record: ${bestHabitLen}d on ${bestHabit.name}`,
        detail: `Your longest individual habit streak so far (${bestHabit.icon} ${bestHabit.name}).`
      });
    }

    // 5. Challenge starts & completions
    getChallenges().forEach(ch => {
      if (!ch.joined) return;
      if (ch.completed && ch.completedAt) {
        events.push({
          id: `tl_chl_win_${ch.id}`,
          dateKey: ch.completedAt,
          type: 'challenge',
          icon: '🏅',
          color: ch.color,
          title: `Challenge Won: ${ch.title}`,
          detail: `Earned "${ch.badgeName}" badge (${ch.progress}/${ch.target} completed).`
        });
      } else if (ch.startedAt) {
        events.push({
          id: `tl_chl_join_${ch.id}`,
          dateKey: ch.startedAt,
          type: 'challenge',
          icon: ch.icon,
          color: ch.color,
          title: `Joined ${ch.title}`,
          detail: `Currently ${ch.progress}/${ch.target} (${ch.pct}%) toward "${ch.badgeName}".`
        });
      }
    });

    // 6. Important Coaching Moments
    (st.coachEvents || []).forEach(ce => {
      events.push({
        id: ce.id,
        dateKey: ce.dateKey,
        type: 'coach',
        icon: '🧭',
        color: '#6D68B8',
        title: ce.title,
        detail: ce.detail
      });
    });

    return {
      dayOne,
      events: events.sort((a, b) => b.dateKey.localeCompare(a.dateKey) || a.id.localeCompare(b.id))
    };
  }

  function replaceFromSync(next) {
    const clean = {
      joined: (next && next.joined) || {},
      coachEvents: Array.isArray(next && next.coachEvents) ? next.coachEvents : []
    };
    saveState(clean);
  }

  function exportRawState() {
    return loadState();
  }

  window.TabbyChallenges = {
    CHALLENGE_CATALOG,
    BADGE_DEFS,
    getChallenges,
    joinChallenge,
    leaveChallenge,
    getAchievements,
    buildTimeline,
    recordCoachMoment,
    resetChallenges,
    clearChallenges,
    replaceFromSync,
    exportRawState
  };
})();
