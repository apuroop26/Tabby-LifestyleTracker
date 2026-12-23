/* ==========================================================================
   Tabby — Adaptive Habit Coach Engine
   Analyzes user logs, streaks, weekday & time-of-day consistency to generate
   dynamic, actionable coaching for struggling and succeeding habits.
   ========================================================================== */

(function () {
  const COACH_KEY = 'tabby_coach_meta_v1';

  function loadMeta() {
    try {
      const raw = localStorage.getItem(COACH_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          dismissed: parsed.dismissed || {},
          applied: parsed.applied || {},
          lastCheckIn: parsed.lastCheckIn || null
        };
      }
    } catch (e) {}
    return { dismissed: {}, applied: {}, lastCheckIn: null };
  }

  function saveMeta(meta) {
    try {
      localStorage.setItem(COACH_KEY, JSON.stringify(meta));
    } catch (e) {}
  }

  function resetMeta() {
    saveMeta({ dismissed: {}, applied: {}, lastCheckIn: null });
  }

  function getActionKey(habitId, kind) {
    return `${habitId}::${kind}`;
  }

  function isDismissedOrRecent(meta, key) {
    const tKey = window.TabbyStore.todayKey();
    if (meta.dismissed[key] === tKey) return true;
    const appDate = meta.applied[key];
    if (appDate && appDate >= window.TabbyStore.addDays(tKey, -5)) return true;
    return false;
  }

  function getConsecutiveMisses(habit, tKey) {
    const Store = window.TabbyStore;
    const startKey = habit.createdAt || Store.addDays(tKey, -60);
    let misses = 0;
    // Check starting from yesterday so today's pending habit doesn't falsely count as a completed miss
    let cursor = Store.addDays(tKey, -1);
    for (let i = 0; i < 30 && cursor >= startKey; i++) {
      if (Store.isHabitScheduledOn(habit, cursor)) {
        if (!Store.getLog(cursor, habit.id).completed) {
          misses++;
        } else {
          break;
        }
      }
      cursor = Store.addDays(cursor, -1);
    }
    return misses;
  }

  function getStrongestWeekdays(dowOrder, count) {
    return dowOrder
      .slice()
      .sort((a, b) => b.rate - a.rate)
      .slice(0, count)
      .map(d => d.dow)
      .sort((a, b) => a - b);
  }

  function pickRecommendedReminder(todId) {
    if (todId === 'morning') return '08:15';
    if (todId === 'afternoon') return '13:15';
    if (todId === 'evening') return '19:45';
    return '10:30';
  }

  function getRewardMessage(habit, streak) {
    if (streak >= 21) {
      return `Reward unlocked: ${streak} days of ${habit.name}! Treat yourself to something restorative you genuinely enjoy today.`;
    }
    if (streak >= 14) {
      return `Reward unlocked: Two full weeks of ${habit.name}. Take a guilt-free break or celebratory treat tonight.`;
    }
    if (streak >= 7) {
      return `Reward unlocked: 7-day streak on ${habit.name}! Enjoy your favorite drink or 20 minutes of pure leisure.`;
    }
    return `Nice momentum on ${habit.name} — celebrate small wins to reinforce the habit loop.`;
  }

  /**
   * Analyze all active habits & overall behavior to return dynamic Coach insights
   */
  function analyze() {
    const Store = window.TabbyStore;
    const meta = loadMeta();
    const tKey = Store.todayKey();
    const activeHabits = Store.getHabits(false);
    const todaySum = Store.getDaySummary(tKey);
    const activeStreak = Store.getOverallActiveStreak();
    const insights30 = Store.getInsights(30);
    const insights14 = Store.getInsights(14);

    if (activeHabits.length === 0) {
      return {
        mode: 'starter',
        modeLabel: 'Ready to Begin',
        headline: 'Start small and build your first daily anchor.',
        encouragement: 'Add 1–3 simple habits first. Consistency beats intensity every time.',
        rewardBanner: null,
        strugglingCount: 0,
        succeedingCount: 0,
        recommendations: [],
        byHabitId: {},
        lastCheckIn: meta.lastCheckIn
      };
    }

    // Best time of day & strongest weekdays from recent 30d behavior
    const sortedTod = insights30.todStats.slice().sort((a, b) => b.rate - a.rate);
    const bestTod = sortedTod[0] || Store.getTimeOfDay('morning');
    const strongestDow = insights30.dowOrder.slice().sort((a, b) => b.rate - a.rate)[0];

    // Evaluate every active habit
    const evaluated = activeHabits.map(h => {
      const rate14 = Store.getHabitCompletionRate(h.id, 14);
      const rate30 = Store.getHabitCompletionRate(h.id, 30);
      const streaks = Store.getHabitStreaks(h.id);
      const misses = getConsecutiveMisses(h, tKey);
      const todayLog = Store.getLog(tKey, h.id);
      const scheduledToday = Store.isHabitScheduledOn(h, tKey);

      const hasHistory = rate14.total >= 4;
      const isStruggling = hasHistory && (rate14.rate < 58 || misses >= 2);
      const isSucceeding = !isStruggling && ((streaks.current >= 5 && rate14.rate >= 78) || (hasHistory && rate14.rate >= 85));

      return {
        habit: h,
        rate14,
        rate30,
        streaks,
        misses,
        todayLog,
        scheduledToday,
        isStruggling,
        isSucceeding
      };
    });

    // Anchor habits for habit-stacking (highest 14d rate among non-struggling habits)
    const anchors = evaluated
      .filter(e => !e.isStruggling && e.rate14.rate >= 70)
      .sort((a, b) => b.rate14.rate - a.rate14.rate || b.streaks.current - a.streaks.current);

    const recommendations = [];
    const byHabitId = {};

    evaluated.forEach(item => {
      const h = item.habit;

      if (item.isStruggling) {
        const actions = [];
        const tips = [];

        // 1. Frequency reduction suggestion
        if (h.frequency === 'daily') {
          const best4Days = getStrongestWeekdays(insights30.dowOrder, 4);
          actions.push({
            key: getActionKey(h.id, 'freq_reduce'),
            type: 'frequency',
            label: 'Ease to 4 days/wk',
            applyLabel: 'Switch to 4 best days',
            payload: { frequency: 'custom', customDays: best4Days }
          });
          tips.push(`Reduce frequency from daily to your 4 strongest days (${best4Days.map(d => Store.DAY_NAMES_SHORT[d]).join(', ')}) to rebuild momentum.`);
        } else if (h.frequency === 'weekdays' || (h.frequency === 'custom' && (h.customDays || []).length > 3)) {
          const best3Days = getStrongestWeekdays(insights30.dowOrder, 3);
          actions.push({
            key: getActionKey(h.id, 'freq_reduce'),
            type: 'frequency',
            label: 'Ease to 3 days/wk',
            applyLabel: 'Switch to 3 days/wk',
            payload: { frequency: 'custom', customDays: best3Days }
          });
          tips.push(`Scale back to 3 days/week (${best3Days.map(d => Store.DAY_NAMES_SHORT[d]).join(', ')}) until consistency hits 80%+.`);
        } else if (h.type === 'count' && h.target > 1) {
          const reducedTarget = Math.max(1, Math.round(h.target * 0.7));
          if (reducedTarget < h.target) {
            actions.push({
              key: getActionKey(h.id, 'target_reduce'),
              type: 'frequency',
              label: `Lower goal to ${reducedTarget} ${h.unit}`,
              applyLabel: `Set goal to ${reducedTarget}`,
              payload: { target: reducedTarget }
            });
            tips.push(`Trim the daily goal from ${h.target} to ${reducedTarget} ${h.unit} to lower friction.`);
          }
        }

        // 2. New reminder time / preferred time shift
        const suggestedTod = h.timeOfDay !== bestTod.id ? bestTod : Store.getTimeOfDay(h.timeOfDay);
        const suggestedReminder = pickRecommendedReminder(suggestedTod.id);
        if (h.timeOfDay !== bestTod.id || h.reminderTime !== suggestedReminder) {
          const reason = h.timeOfDay !== bestTod.id
            ? `Your ${bestTod.label} routine leads at ${bestTod.rate}% — shift to ${bestTod.label} (${suggestedReminder}).`
            : `Try an earlier ${suggestedTod.label.toLowerCase()} nudge at ${suggestedReminder} before energy dips.`;
          actions.push({
            key: getActionKey(h.id, 'reminder_shift'),
            type: 'reminder',
            label: `Move to ${suggestedTod.label} (${suggestedReminder})`,
            applyLabel: `Set ${suggestedTod.label} · ${suggestedReminder}`,
            payload: { timeOfDay: suggestedTod.id, reminderTime: suggestedReminder }
          });
          tips.push(reason);
        }

        // 3. Habit-stacking idea
        const anchor = anchors.find(a => a.habit.id !== h.id) || null;
        if (anchor) {
          const stackCue = `Stack: Right after "${anchor.habit.name}", do ${h.name}.`;
          const alreadyStacked = (h.description || '').includes(`Stack: Right after "${anchor.habit.name}"`);
          if (!alreadyStacked) {
            actions.push({
              key: getActionKey(h.id, 'habit_stack'),
              type: 'stack',
              label: `Stack after ${anchor.habit.name}`,
              applyLabel: `Stack after ${anchor.habit.name}`,
              payload: {
                timeOfDay: anchor.habit.timeOfDay,
                description: h.description ? `${h.description} (${stackCue})` : stackCue
              }
            });
          }
          tips.push(`Habit stack: "After ${anchor.habit.name} (${anchor.rate14.rate}% in 14d), do ${h.name}."`);
        }

        const activeActions = actions.filter(a => !isDismissedOrRecent(meta, a.key));
        const anyApplied = actions.some(a => Boolean(meta.applied[a.key]));
        const primaryAction = activeActions[0] || null;
        const cardKey = getActionKey(h.id, 'struggle_card');

        const rec = {
          id: cardKey,
          category: 'struggle',
          habit: h,
          rate14: item.rate14.rate,
          misses: item.misses,
          streak: item.streaks.current,
          diagnosis: item.misses >= 2
            ? `${item.rate14.rate}% in 14d · Missed last ${item.misses} scheduled days`
            : `${item.rate14.rate}% in 14d · Needs lower friction`,
          title: anyApplied && activeActions.length === 0
            ? `Recovery plan active for "${h.name}"`
            : `Make "${h.name}" easier to win`,
          summary: anyApplied && activeActions.length === 0
            ? 'Adjustments applied — check in over the next few days to rebuild momentum.'
            : (tips[0] || 'Reduce friction slightly so you can rebuild your streak.'),
          tips,
          actions: activeActions,
          appliedCount: actions.length - activeActions.length,
          primaryAction,
          dismissed: meta.dismissed[cardKey] === tKey
        };

        byHabitId[h.id] = rec;
        if (!rec.dismissed) recommendations.push(rec);
      } else if (item.isSucceeding) {
        const actions = [];
        const nextDiff = h.difficulty === 'easy' ? 'medium' : (h.difficulty === 'medium' ? 'hard' : null);

        let levelUpText = '';
        if (h.type === 'count') {
          const bump = h.step || 1;
          const nextTarget = h.target + bump;
          levelUpText = `You've hit ${item.rate14.rate}% consistency! Ready to level up from ${h.target} to ${nextTarget} ${h.unit}?`;
          actions.push({
            key: getActionKey(h.id, 'level_up_target'),
            type: 'level_up',
            label: `Level up to ${nextTarget} ${h.unit}`,
            applyLabel: `Increase goal → ${nextTarget} ${h.unit}`,
            payload: { target: nextTarget }
          });
        } else if (nextDiff) {
          const nextLabel = Store.getDifficulty(nextDiff).label;
          levelUpText = `${item.streaks.current}-day streak at ${item.rate14.rate}%! Ready to upgrade difficulty to ${nextLabel}?`;
          actions.push({
            key: getActionKey(h.id, 'level_up_diff'),
            type: 'level_up',
            label: `Upgrade to ${nextLabel}`,
            applyLabel: `Upgrade → ${nextLabel}`,
            payload: { difficulty: nextDiff }
          });
        } else {
          levelUpText = `Mastery pace! ${item.streaks.current}-day streak at ${item.rate14.rate}% consistency.`;
        }

        if (nextDiff && h.type === 'count') {
          const nextLabel = Store.getDifficulty(nextDiff).label;
          actions.push({
            key: getActionKey(h.id, 'level_up_diff'),
            type: 'level_up',
            label: `Mark as ${nextLabel}`,
            applyLabel: `Upgrade → ${nextLabel}`,
            payload: { difficulty: nextDiff }
          });
        }

        const activeActions = actions.filter(a => !isDismissedOrRecent(meta, a.key));
        const cardKey = getActionKey(h.id, 'success_card');
        const reward = getRewardMessage(h, item.streaks.current);

        const rec = {
          id: cardKey,
          category: 'success',
          habit: h,
          rate14: item.rate14.rate,
          misses: 0,
          streak: item.streaks.current,
          diagnosis: `${item.rate14.rate}% in 14d · 🔥 ${item.streaks.current}-day streak`,
          title: `Level up "${h.name}"`,
          summary: levelUpText,
          reward,
          tips: [levelUpText, reward],
          actions: activeActions,
          primaryAction: activeActions[0] || null,
          dismissed: meta.dismissed[cardKey] === tKey
        };

        byHabitId[h.id] = rec;
        if (!rec.dismissed) recommendations.push(rec);
      }
    });

    // Sort: struggling recovery cards first if any need attention, then top level-up opportunities
    recommendations.sort((a, b) => {
      if (a.category !== b.category) return a.category === 'struggle' ? -1 : 1;
      return a.category === 'struggle' ? a.rate14 - b.rate14 : b.streak - a.streak;
    });

    const strugglingCount = evaluated.filter(e => e.isStruggling).length;
    const succeedingCount = evaluated.filter(e => e.isSucceeding).length;

    // Overall coaching mode & encouragement
    let mode = 'steady';
    let modeLabel = 'Steady Momentum';
    let headline = '';
    let encouragement = '';
    let rewardBanner = null;

    if (todaySum.total > 0 && todaySum.done === todaySum.total) {
      mode = 'celebrating';
      modeLabel = 'Daily Sweep';
      headline = `All ${todaySum.total} habits completed today!`;
      encouragement = `${activeStreak}-day active streak running. Consistency like this compounds rapidly.`;
      rewardBanner = 'Reward unlocked: Step away guilt-free and enjoy your evening — you earned a full reset.';
    } else if (strugglingCount > succeedingCount && insights14.rate < 65) {
      mode = 'recovery';
      modeLabel = 'Recovery Mode';
      headline = 'Let’s lower friction and protect your core streak.';
      encouragement = `${strugglingCount} habit${strugglingCount === 1 ? ' needs' : 's need'} smaller steps or a better time slot${strongestDow ? ` — you perform best on ${strongestDow.fullLabel}s (${strongestDow.rate}%)` : ''}.`;
    } else if (insights14.rate >= 80 || succeedingCount >= 2) {
      mode = 'thriving';
      modeLabel = 'Thriving Pace';
      headline = `${insights14.rate}% completion over the last 14 days — strong momentum.`;
      encouragement = `${succeedingCount} habit${succeedingCount === 1 ? ' is' : 's are'} ready for a gentle level-up${bestTod ? `, and your ${bestTod.label} routine leads at ${bestTod.rate}%` : ''}.`;
      if (activeStreak >= 7) {
        rewardBanner = `Milestone reward (${activeStreak}-day active streak): Celebrate with a small intentional treat today.`;
      }
    } else {
      mode = 'steady';
      modeLabel = 'Building Rhythm';
      headline = `${todaySum.done} of ${todaySum.total} done today · ${insights14.rate}% 14-day consistency.`;
      encouragement = `${strongestDow ? `${strongestDow.fullLabel} is your peak day (${strongestDow.rate}%). ` : ''}Keep checking in — small reps build durable routines.`;
    }

    return {
      mode,
      modeLabel,
      headline,
      encouragement,
      rewardBanner,
      strugglingCount,
      succeedingCount,
      recommendations,
      byHabitId,
      lastCheckIn: meta.lastCheckIn,
      bestTod
    };
  }

  /**
   * Generate live coaching feedback right after a check-in on Home
   */
  function recordCheckIn(habitId, dateKey, result) {
    const Store = window.TabbyStore;
    const habit = Store.getHabitById(habitId);
    if (!habit || !result) return null;

    const meta = loadMeta();
    const streaks = Store.getHabitStreaks(habitId);
    const rate14 = Store.getHabitCompletionRate(habitId, 14);
    const daySum = Store.getDaySummary(dateKey);

    let feedback = null;

    if (result.next.completed) {
      const s = streaks.current;
      let tone = 'success';
      let title = `${habit.icon} ${habit.name} checked in!`;
      let message = '';
      let reward = '';
      let suggestedAction = null;

      if (daySum.total > 0 && daySum.done === daySum.total) {
        title = '🎉 Perfect day unlocked!';
        message = `You completed all ${daySum.total} habits today (${s}-day streak on ${habit.name}).`;
        reward = 'Reward: Take 20 guilt-free minutes for something you love tonight.';
      } else if ([3, 5, 7, 10, 14, 21, 30].includes(s)) {
        title = `🔥 ${s}-day streak on ${habit.name}!`;
        message = `Consistency is paying off (${rate14.rate}% over the last 14 days).`;
        reward = getRewardMessage(habit, s);
      } else if (rate14.rate >= 85 && s >= 5) {
        title = `⚡ Strong streak (${s}d) on ${habit.name}`;
        message = `At ${rate14.rate}% completion, you’re ready to level up when it feels comfortable.`;
        const analysis = analyze();
        const rec = analysis.byHabitId[habit.id];
        if (rec && rec.category === 'success' && rec.primaryAction) {
          suggestedAction = rec.primaryAction;
        }
      } else if (rate14.total >= 4 && rate14.rate < 58) {
        title = `💪 Bounce-back logged on ${habit.name}!`;
        message = 'Showing up after missed days is how habits recover. Keep tomorrow friction-free.';
      } else {
        title = `✓ ${habit.name} logged (${s}d streak)`;
        message = `${daySum.done}/${daySum.total} done today — ${Math.max(0, daySum.total - daySum.done)} left to keep momentum rolling.`;
      }

      feedback = {
        habitId,
        dateKey,
        tone,
        title,
        message,
        reward,
        suggestedAction,
        timestamp: Date.now()
      };
    } else if (result.next.value > 0 && habit.type === 'count') {
      const remaining = Math.max(0, habit.target - result.next.value);
      feedback = {
        habitId,
        dateKey,
        tone: 'progress',
        title: `Progress logged on ${habit.name}`,
        message: `${result.next.value}/${habit.target} ${habit.unit} — just ${remaining} ${habit.unit} to hit today’s goal.`,
        reward: '',
        suggestedAction: null,
        timestamp: Date.now()
      };
    } else {
      feedback = null;
    }

    meta.lastCheckIn = feedback;
    saveMeta(meta);
    return feedback;
  }

  function applyAction(habitId, actionKey, payload) {
    const Store = window.TabbyStore;
    const habit = Store.getHabitById(habitId);
    if (!habit || !payload) return null;

    const meta = loadMeta();
    meta.applied[actionKey] = Store.todayKey();
    if (meta.lastCheckIn && meta.lastCheckIn.suggestedAction && meta.lastCheckIn.suggestedAction.key === actionKey) {
      meta.lastCheckIn = null;
    }
    saveMeta(meta);
    if (window.TabbySupabase) window.TabbySupabase.syncCoachMeta(meta);

    if (window.TabbyChallenges && typeof window.TabbyChallenges.recordCoachMoment === 'function') {
      const labelMap = {
        freq_reduce: 'Coach Ease Applied',
        target_reduce: 'Coach Goal Adjusted',
        reminder_shift: 'Coach Time Shift',
        habit_stack: 'Coach Habit Stack Added',
        level_up_target: 'Coach Level-Up Applied',
        level_up_diff: 'Coach Difficulty Upgraded'
      };
      const kind = actionKey.split('::')[1] || '';
      window.TabbyChallenges.recordCoachMoment(
        `${labelMap[kind] || 'Coach Adjustment'}: ${habit.name}`,
        `Applied adaptive recommendation for "${habit.name}".`
      );
    }

    return Store.updateHabit(habitId, {
      name: habit.name,
      description: payload.description !== undefined ? payload.description : habit.description,
      icon: habit.icon,
      category: habit.category,
      color: habit.color,
      difficulty: payload.difficulty !== undefined ? payload.difficulty : habit.difficulty,
      type: habit.type,
      target: payload.target !== undefined ? payload.target : habit.target,
      unit: habit.unit,
      step: habit.step,
      frequency: payload.frequency !== undefined ? payload.frequency : habit.frequency,
      customDays: payload.customDays !== undefined ? payload.customDays : habit.customDays,
      timeOfDay: payload.timeOfDay !== undefined ? payload.timeOfDay : habit.timeOfDay,
      reminderTime: payload.reminderTime !== undefined ? payload.reminderTime : habit.reminderTime
    });
  }

  function dismissRecommendation(cardKey) {
    const meta = loadMeta();
    meta.dismissed[cardKey] = window.TabbyStore.todayKey();
    saveMeta(meta);
    if (window.TabbySupabase) window.TabbySupabase.syncCoachMeta(meta);
  }

  function clearDismissed() {
    const meta = loadMeta();
    meta.dismissed = {};
    saveMeta(meta);
    if (window.TabbySupabase) window.TabbySupabase.syncCoachMeta(meta);
  }

  function replaceMetaFromSync(next) {
    const cur = loadMeta();
    saveMeta({
      dismissed: (next && next.dismissed) || {},
      applied: (next && next.applied) || {},
      lastCheckIn: cur.lastCheckIn || null
    });
  }

  function clearLastCheckIn() {
    const meta = loadMeta();
    meta.lastCheckIn = null;
    saveMeta(meta);
  }

  window.TabbyCoach = {
    analyze,
    recordCheckIn,
    applyAction,
    dismissRecommendation,
    clearDismissed,
    clearLastCheckIn,
    resetMeta,
    replaceMetaFromSync
  };
})();
