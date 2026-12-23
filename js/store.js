/* ==========================================================================
   Tabby — Client-side Store, Seed Data, Streaks & Analytics Engine
   Persists seamlessly in localStorage (works on file:// and http://)
   ========================================================================== */

(function () {
  const STORAGE_KEY = 'tabby_habit_tracker_v1';
  const THEME_KEY = 'tabby_theme_v1';

  const CATEGORIES = [
    { id: 'health', label: 'Health', color: '#4B9B7E', emoji: '🌿' },
    { id: 'mindfulness', label: 'Mindfulness', color: '#6D68B8', emoji: '🧘' },
    { id: 'learning', label: 'Learning', color: '#5388C4', emoji: '📚' },
    { id: 'productivity', label: 'Productivity', color: '#C98A4B', emoji: '⚡' },
    { id: 'creativity', label: 'Creativity', color: '#BF6B84', emoji: '🎨' },
    { id: 'lifestyle', label: 'Lifestyle', color: '#4E9494', emoji: '✨' }
  ];

  const PALETTE = [
    '#5B6AD0', '#4B9B7E', '#5388C4', '#6D68B8',
    '#BF6B84', '#4E9494', '#C98A4B', '#72806E'
  ];

  const ICON_OPTIONS = [
    '💧', '🏃', '🧘', '📚', '✍️', '🥗', '🚶', '😴',
    '🎯', '🎨', '🎸', '💻', '🧠', '☀️', '🌙', '🧹',
    '💊', '🫁', '📵', '☕', '🪴', '🏋️', '🚲', '📝'
  ];

  const TIME_OF_DAY = [
    { id: 'morning', label: 'Morning', icon: '🌅' },
    { id: 'afternoon', label: 'Afternoon', icon: '☀️' },
    { id: 'evening', label: 'Evening', icon: '🌙' },
    { id: 'anytime', label: 'Anytime', icon: '⏱️' }
  ];

  const DIFFICULTIES = [
    { id: 'easy', label: 'Easy', hint: 'Low friction', color: '#4B9B7E' },
    { id: 'medium', label: 'Medium', hint: 'Steady effort', color: '#5B6AD0' },
    { id: 'hard', label: 'Hard', hint: 'High focus', color: '#C98A4B' }
  ];

  const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAY_NAMES_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const TEMPLATES = [
    { name: 'Drink Water', description: 'Stay hydrated throughout the day.', icon: '💧', category: 'health', color: '#5388C4', difficulty: 'easy', type: 'count', target: 8, unit: 'glasses', step: 1, frequency: 'daily', timeOfDay: 'anytime' },
    { name: 'Morning Walk', description: '20 minutes of daylight and fresh air.', icon: '🚶', category: 'health', color: '#4B9B7E', difficulty: 'easy', type: 'check', target: 1, unit: 'done', step: 1, frequency: 'daily', timeOfDay: 'morning' },
    { name: 'Meditate', description: 'Quiet breathwork before starting work.', icon: '🧘', category: 'mindfulness', color: '#6D68B8', difficulty: 'medium', type: 'count', target: 10, unit: 'min', step: 5, frequency: 'daily', timeOfDay: 'morning' },
    { name: 'Read Non-Fiction', description: 'A chapter or 20 pages before bed.', icon: '📚', category: 'learning', color: '#5B6AD0', difficulty: 'medium', type: 'count', target: 20, unit: 'pages', step: 5, frequency: 'daily', timeOfDay: 'evening' },
    { name: 'Evening Journal', description: 'Write down 3 wins and tomorrow’s focus.', icon: '✍️', category: 'mindfulness', color: '#BF6B84', difficulty: 'easy', type: 'check', target: 1, unit: 'done', step: 1, frequency: 'daily', timeOfDay: 'evening' },
    { name: 'Deep Work Block', description: 'One uninterrupted focus session.', icon: '🎯', category: 'productivity', color: '#C98A4B', difficulty: 'hard', type: 'count', target: 2, unit: 'sessions', step: 1, frequency: 'weekdays', timeOfDay: 'afternoon' }
  ];

  /* -------------------- Date Helpers (Local Timezone) -------------------- */

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toDateKey(date) {
    const d = date instanceof Date ? date : parseDateKey(date);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }

  function todayKey() {
    return toDateKey(new Date());
  }

  function addDays(dateKey, delta) {
    const d = parseDateKey(dateKey);
    d.setDate(d.getDate() + delta);
    return toDateKey(d);
  }

  function formatDisplayDate(dateKey, opts) {
    const d = parseDateKey(dateKey);
    return d.toLocaleDateString(undefined, opts || { weekday: 'long', month: 'long', day: 'numeric' });
  }

  function formatShortDate(dateKey) {
    const d = parseDateKey(dateKey);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function isFutureKey(dateKey) {
    return dateKey > todayKey();
  }

  function getCategory(catId) {
    return CATEGORIES.find(c => c.id === catId) || CATEGORIES[0];
  }

  function getTimeOfDay(todId) {
    return TIME_OF_DAY.find(t => t.id === todId) || TIME_OF_DAY[3];
  }

  function getDifficulty(diffId) {
    return DIFFICULTIES.find(d => d.id === diffId) || DIFFICULTIES[1];
  }

  function isHabitScheduledOn(habit, dateKey) {
    if (!habit || habit.archived) return false;
    if (habit.createdAt && dateKey < habit.createdAt) return false;
    const d = parseDateKey(dateKey);
    const dow = d.getDay(); // 0=Sun .. 6=Sat
    switch (habit.frequency) {
      case 'weekdays':
        return dow >= 1 && dow <= 5;
      case 'weekends':
        return dow === 0 || dow === 6;
      case 'custom':
        return Array.isArray(habit.customDays) && habit.customDays.includes(dow);
      case 'daily':
      default:
        return true;
    }
  }

  function formatFrequencyLabel(habit) {
    switch (habit.frequency) {
      case 'weekdays': return 'Mon–Fri';
      case 'weekends': return 'Sat–Sun';
      case 'custom': {
        const days = (habit.customDays || []).slice().sort((a, b) => a - b);
        if (days.length === 7) return 'Every day';
        if (days.length === 0) return 'No days';
        return days.map(d => DAY_NAMES_SHORT[d]).join(', ');
      }
      case 'daily':
      default:
        return 'Every day';
    }
  }

  /* -------------------- Deterministic Seed Data -------------------- */

  function createSeedState() {
    const tKey = todayKey();
    const startKey = addDays(tKey, -55);

    const habits = [
      {
        id: 'hab_hydrate',
        name: 'Drink Water',
        description: 'Hit 8 glasses of water spread across the day.',
        icon: '💧',
        category: 'health',
        color: '#5388C4',
        type: 'count',
        target: 8,
        unit: 'glasses',
        step: 1,
        frequency: 'daily',
        customDays: [0, 1, 2, 3, 4, 5, 6],
        timeOfDay: 'anytime',
        difficulty: 'easy',
        reminderTime: '10:00',
        createdAt: startKey,
        archived: false
      },
      {
        id: 'hab_walk',
        name: 'Morning Walk',
        description: 'Get outside for 20 minutes of daylight and movement.',
        icon: '🚶',
        category: 'health',
        color: '#4B9B7E',
        type: 'check',
        target: 1,
        unit: 'done',
        step: 1,
        frequency: 'daily',
        customDays: [0, 1, 2, 3, 4, 5, 6],
        timeOfDay: 'morning',
        difficulty: 'easy',
        reminderTime: '08:00',
        createdAt: startKey,
        archived: false
      },
      {
        id: 'hab_meditate',
        name: 'Mindful Breathing',
        description: 'Ten calm minutes to reset focus before opening inbox.',
        icon: '🧘',
        category: 'mindfulness',
        color: '#6D68B8',
        type: 'count',
        target: 10,
        unit: 'min',
        step: 5,
        frequency: 'daily',
        customDays: [0, 1, 2, 3, 4, 5, 6],
        timeOfDay: 'morning',
        difficulty: 'medium',
        reminderTime: '07:30',
        createdAt: startKey,
        archived: false
      },
      {
        id: 'hab_deepwork',
        name: 'Deep Work Sprints',
        description: 'Complete two 45-minute distraction-free work blocks.',
        icon: '🎯',
        category: 'productivity',
        color: '#C98A4B',
        type: 'count',
        target: 2,
        unit: 'sprints',
        step: 1,
        frequency: 'weekdays',
        customDays: [1, 2, 3, 4, 5],
        timeOfDay: 'afternoon',
        difficulty: 'hard',
        reminderTime: '13:30',
        createdAt: startKey,
        archived: false
      },
      {
        id: 'hab_read',
        name: 'Read Pages',
        description: 'Read a book for at least 25 pages in the evening.',
        icon: '📚',
        category: 'learning',
        color: '#5B6AD0',
        type: 'count',
        target: 25,
        unit: 'pages',
        step: 5,
        frequency: 'daily',
        customDays: [0, 1, 2, 3, 4, 5, 6],
        timeOfDay: 'evening',
        difficulty: 'medium',
        reminderTime: '21:00',
        createdAt: startKey,
        archived: false
      },
      {
        id: 'hab_sketch',
        name: 'Sketch or Journal',
        description: 'Quick creative doodle, note, or reflection entry.',
        icon: '🎨',
        category: 'creativity',
        color: '#BF6B84',
        type: 'check',
        target: 1,
        unit: 'done',
        step: 1,
        frequency: 'custom',
        customDays: [0, 2, 4, 6],
        timeOfDay: 'evening',
        difficulty: 'easy',
        reminderTime: '20:00',
        createdAt: startKey,
        archived: false
      },
      {
        id: 'hab_stretch',
        name: 'Posture Stretch',
        description: '5-minute neck, shoulder, and hip mobility reset.',
        icon: '🫁',
        category: 'health',
        color: '#4E9494',
        type: 'check',
        target: 1,
        unit: 'done',
        step: 1,
        frequency: 'weekdays',
        customDays: [1, 2, 3, 4, 5],
        timeOfDay: 'afternoon',
        difficulty: 'easy',
        reminderTime: '15:30',
        createdAt: startKey,
        archived: false
      },
      {
        id: 'hab_nophone',
        name: 'Screen-Free Bedtime',
        description: 'Leave phone charging outside arm’s reach 30 min pre-sleep.',
        icon: '📵',
        category: 'lifestyle',
        color: '#72806E',
        type: 'check',
        target: 1,
        unit: 'done',
        step: 1,
        frequency: 'daily',
        customDays: [0, 1, 2, 3, 4, 5, 6],
        timeOfDay: 'evening',
        difficulty: 'hard',
        reminderTime: '22:15',
        createdAt: startKey,
        archived: false
      }
    ];

    // Pseudo-random seeded generator so demo data looks organic & consistent
    let seed = 4207;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }

    const baseOdds = {
      hab_hydrate: 0.86,
      hab_walk: 0.84,
      hab_meditate: 0.78,
      hab_deepwork: 0.82,
      hab_read: 0.72,
      hab_sketch: 0.74,
      hab_stretch: 0.77,
      hab_nophone: 0.65
    };

    const logs = {};
    const dayNotes = {};

    for (let offset = -50; offset <= -1; offset++) {
      const dk = addDays(tKey, offset);
      const dow = parseDateKey(dk).getDay();
      // Slightly higher consistency mid-week, softer on Sundays
      const dayBoost = dow === 2 || dow === 3 ? 0.08 : (dow === 0 ? -0.1 : 0);
      // Slight upward trend over recent weeks
      const recencyBoost = offset > -14 ? 0.09 : 0;

      logs[dk] = {};
      if (offset === -17 || offset === -31) {
        if (offset === -17) dayNotes[dk] = 'Travel day — took a full rest and reset.';
        continue;
      }
      for (const h of habits) {
        if (!isHabitScheduledOn(h, dk)) continue;
        // Ensure nice current streaks for the top habits in the last 6-15 days
        const forceStreak =
          (h.id === 'hab_walk' && offset >= -15) ||
          (h.id === 'hab_hydrate' && offset >= -12) ||
          (h.id === 'hab_meditate' && offset >= -7) ||
          (h.id === 'hab_deepwork' && offset >= -8);

        // Give Screen-Free Bedtime & Sketch or Journal realistic recent friction so Adaptive Coach surfaces recovery guidance
        const forceStruggle =
          (h.id === 'hab_nophone' && offset >= -10 && offset !== -5 && offset !== -9) ||
          (h.id === 'hab_sketch' && offset >= -10 && offset !== -4);

        const chance = Math.min(0.95, Math.max(0.2, (baseOdds[h.id] || 0.75) + dayBoost + recencyBoost));
        const done = forceStruggle ? false : (forceStreak || rand() < chance);
        if (done) {
          logs[dk][h.id] = {
            value: h.target,
            completed: true,
            updatedAt: `${dk}T18:00:00`
          };
        } else if (h.type === 'count' && rand() < 0.55) {
          const partial = Math.max(h.step, Math.round((h.target * (0.3 + rand() * 0.4)) / h.step) * h.step);
          if (partial < h.target) {
            logs[dk][h.id] = {
              value: partial,
              completed: false,
              updatedAt: `${dk}T19:30:00`
            };
          }
        }
      }
      if (offset === -1) dayNotes[dk] = 'Solid energy all day. Evening walk helped unwind.';
      if (offset === -4) dayNotes[dk] = 'Focused morning sprint — zero notifications until noon.';
    }

    // Seed partial progress for today so dashboard immediately looks alive & interactive
    logs[tKey] = {
      hab_walk: { value: 1, completed: true, updatedAt: `${tKey}T08:25:00` },
      hab_meditate: { value: 10, completed: true, updatedAt: `${tKey}T07:45:00` },
      hab_hydrate: { value: 5, completed: false, updatedAt: `${tKey}T11:20:00` },
      hab_deepwork: { value: 1, completed: false, updatedAt: `${tKey}T10:30:00` }
    };
    dayNotes[tKey] = 'Off to a calm start — keep momentum through the afternoon!';

    return { habits, logs, dayNotes, version: 1 };
  }

  /* -------------------- State Management -------------------- */

  let state = loadState();
  const listeners = new Set();

  function normalizeHabit(h) {
    return {
      ...h,
      difficulty: DIFFICULTIES.some(d => d.id === h.difficulty) ? h.difficulty : 'medium'
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.habits) && parsed.logs) {
          return {
            habits: parsed.habits.map(normalizeHabit),
            logs: parsed.logs,
            dayNotes: parsed.dayNotes || {},
            version: 1
          };
        }
      }
    } catch (e) {
      console.warn('Could not load Tabby state:', e);
    }
    const seed = createSeedState();
    saveStateRaw(seed);
    return seed;
  }

  function saveStateRaw(next) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      console.warn('Could not persist Tabby state:', e);
    }
  }

  function commit(skipNotify) {
    saveStateRaw(state);
    if (!skipNotify) {
      listeners.forEach(fn => {
        try { fn(state); } catch (e) { console.error(e); }
      });
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getTheme() {
    try {
      return localStorage.getItem(THEME_KEY) || 'light';
    } catch (e) {
      return 'light';
    }
  }

  function setTheme(theme) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {}
    document.documentElement.setAttribute('data-theme', theme);
  }

  function getState() {
    return state;
  }

  function getHabits(includeArchived) {
    return state.habits.filter(h => includeArchived ? true : !h.archived);
  }

  function getHabitById(id) {
    return state.habits.find(h => h.id === id) || null;
  }

  function getScheduledHabits(dateKey) {
    return state.habits.filter(h => isHabitScheduledOn(h, dateKey));
  }

  function getLog(dateKey, habitId) {
    const entry = state.logs[dateKey] && state.logs[dateKey][habitId];
    return entry ? { ...entry } : { value: 0, completed: false };
  }

  function setLog(dateKey, habitId, value, note) {
    const habit = getHabitById(habitId);
    if (!habit) return null;
    const prev = getLog(dateKey, habitId);
    const clamped = Math.max(0, Math.round(Number(value) || 0));
    const completed = clamped >= habit.target;
    const resolvedNote = note !== undefined ? String(note).trim() : (prev.note || '');

    if (!state.logs[dateKey]) state.logs[dateKey] = {};
    if (clamped === 0 && !resolvedNote) {
      delete state.logs[dateKey][habitId];
    } else {
      state.logs[dateKey][habitId] = {
        value: clamped,
        completed,
        note: resolvedNote,
        updatedAt: new Date().toISOString()
      };
    }
    commit();
    if (window.TabbySupabase) window.TabbySupabase.syncLog(dateKey, habitId, state.logs[dateKey][habitId] || null);
    return { prev, next: getLog(dateKey, habitId) };
  }

  function toggleHabit(dateKey, habitId) {
    const habit = getHabitById(habitId);
    if (!habit) return null;
    const cur = getLog(dateKey, habitId);
    const targetVal = cur.completed ? 0 : habit.target;
    return setLog(dateKey, habitId, targetVal, cur.note);
  }

  function incrementHabit(dateKey, habitId, delta) {
    const habit = getHabitById(habitId);
    if (!habit) return null;
    const cur = getLog(dateKey, habitId);
    const step = delta !== undefined ? delta : (habit.step || 1);
    const nextVal = Math.max(0, cur.value + step);
    return setLog(dateKey, habitId, nextVal, cur.note);
  }

  function setDayNote(dateKey, text) {
    if (!state.dayNotes) state.dayNotes = {};
    const trimmed = String(text || '').trim();
    if (!trimmed) {
      delete state.dayNotes[dateKey];
    } else {
      state.dayNotes[dateKey] = trimmed;
    }
    commit(true);
    if (window.TabbySupabase) window.TabbySupabase.syncDayNote(dateKey, trimmed);
  }

  function getDayNote(dateKey) {
    return (state.dayNotes && state.dayNotes[dateKey]) || '';
  }

  function addHabit(payload) {
    const id = 'hab_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    const habit = {
      id,
      name: payload.name.trim(),
      description: (payload.description || '').trim(),
      icon: payload.icon || '🎯',
      category: payload.category || 'health',
      color: payload.color || '#5B6AD0',
      type: payload.type === 'count' ? 'count' : 'check',
      target: payload.type === 'count' ? Math.max(1, Number(payload.target) || 1) : 1,
      unit: payload.type === 'count' ? ((payload.unit || 'times').trim() || 'times') : 'done',
      step: payload.type === 'count' ? Math.max(1, Number(payload.step) || 1) : 1,
      frequency: payload.frequency || 'daily',
      customDays: Array.isArray(payload.customDays) ? payload.customDays : [0, 1, 2, 3, 4, 5, 6],
      timeOfDay: payload.timeOfDay || 'anytime',
      difficulty: DIFFICULTIES.some(d => d.id === payload.difficulty) ? payload.difficulty : 'medium',
      reminderTime: payload.reminderTime || '',
      createdAt: todayKey(),
      archived: false
    };
    state.habits.unshift(habit);
    commit();
    if (window.TabbySupabase) window.TabbySupabase.syncHabit(habit);
    return habit;
  }

  function updateHabit(id, payload) {
    const idx = state.habits.findIndex(h => h.id === id);
    if (idx === -1) return null;
    const prev = state.habits[idx];
    const nextType = payload.type === 'count' ? 'count' : 'check';
    state.habits[idx] = {
      ...prev,
      name: payload.name.trim(),
      description: (payload.description || '').trim(),
      icon: payload.icon || prev.icon,
      category: payload.category || prev.category,
      color: payload.color || prev.color,
      type: nextType,
      target: nextType === 'count' ? Math.max(1, Number(payload.target) || 1) : 1,
      unit: nextType === 'count' ? ((payload.unit || 'times').trim() || 'times') : 'done',
      step: nextType === 'count' ? Math.max(1, Number(payload.step) || 1) : 1,
      frequency: payload.frequency || 'daily',
      customDays: Array.isArray(payload.customDays) ? payload.customDays : prev.customDays,
      timeOfDay: payload.timeOfDay || 'anytime',
      difficulty: DIFFICULTIES.some(d => d.id === payload.difficulty) ? payload.difficulty : (prev.difficulty || 'medium'),
      reminderTime: payload.reminderTime || ''
    };
    // Only recalculate completion status for today/future logs so past days stay true to their original goal
    const updated = state.habits[idx];
    const tKey = todayKey();
    Object.keys(state.logs).forEach(dk => {
      if (dk < tKey) return;
      const entry = state.logs[dk][id];
      if (entry) {
        entry.completed = entry.value >= updated.target;
      }
    });
    commit();
    if (window.TabbySupabase) window.TabbySupabase.syncHabit(updated);
    return updated;
  }

  function toggleArchiveHabit(id) {
    const habit = getHabitById(id);
    if (!habit) return null;
    habit.archived = !habit.archived;
    commit();
    if (window.TabbySupabase) window.TabbySupabase.syncHabit(habit);
    return habit;
  }

  function deleteHabit(id) {
    const idx = state.habits.findIndex(h => h.id === id);
    if (idx === -1) return false;
    state.habits.splice(idx, 1);
    Object.keys(state.logs).forEach(dk => {
      if (state.logs[dk] && state.logs[dk][id]) {
        delete state.logs[dk][id];
      }
    });
    commit();
    if (window.TabbySupabase) window.TabbySupabase.deleteRemoteHabit(id);
    return true;
  }

  function resetDemoData() {
    state = createSeedState();
    if (window.TabbyCoach && typeof window.TabbyCoach.resetMeta === 'function') {
      window.TabbyCoach.resetMeta();
    }
    if (window.TabbyChallenges && typeof window.TabbyChallenges.resetChallenges === 'function') {
      window.TabbyChallenges.resetChallenges();
    }
    commit();
  }

  function clearAllData() {
    state = { habits: [], logs: {}, dayNotes: {}, version: 1 };
    if (window.TabbyCoach && typeof window.TabbyCoach.resetMeta === 'function') {
      window.TabbyCoach.resetMeta();
    }
    if (window.TabbyChallenges && typeof window.TabbyChallenges.clearChallenges === 'function') {
      window.TabbyChallenges.clearChallenges();
    }
    commit();
  }

  function replaceStateFromSync(nextState) {
    if (!nextState) return;
    state = {
      habits: Array.isArray(nextState.habits) ? nextState.habits.map(normalizeHabit) : [],
      logs: nextState.logs || {},
      dayNotes: nextState.dayNotes || {},
      version: 1
    };
    commit();
  }

  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(raw) {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.habits) || typeof parsed.logs !== 'object') {
      throw new Error('Invalid Tabby backup file.');
    }
    state = {
      habits: parsed.habits.map(normalizeHabit),
      logs: parsed.logs,
      dayNotes: parsed.dayNotes || {},
      version: 1
    };
    commit();
  }

  /* -------------------- Streak & Analytics Calculations -------------------- */

  function getHabitStreaks(habitId) {
    const habit = getHabitById(habitId);
    if (!habit) return { current: 0, longest: 0 };

    const tKey = todayKey();
    const startKey = habit.createdAt || addDays(tKey, -180);

    // Compute current streak walking backwards from today (if today isn't completed yet, allow streak from yesterday)
    let current = 0;
    let cursor = tKey;
    const todayScheduled = isHabitScheduledOn(habit, tKey);
    const todayDone = getLog(tKey, habitId).completed;

    if (todayScheduled && !todayDone) {
      cursor = addDays(tKey, -1);
    }

    let guard = 0;
    while (cursor >= startKey && guard < 400) {
      guard++;
      if (isHabitScheduledOn(habit, cursor)) {
        if (getLog(cursor, habitId).completed) {
          current++;
        } else {
          break;
        }
      }
      cursor = addDays(cursor, -1);
    }

    // Compute longest streak scanning forward
    let longest = 0;
    let run = 0;
    let scan = startKey;
    guard = 0;
    while (scan <= tKey && guard < 600) {
      guard++;
      if (isHabitScheduledOn(habit, scan)) {
        if (getLog(scan, habitId).completed) {
          run++;
          if (run > longest) longest = run;
        } else {
          run = 0;
        }
      }
      scan = addDays(scan, 1);
    }

    return { current, longest };
  }

  function getDaySummary(dateKey, filterHabitId) {
    const scheduled = filterHabitId && filterHabitId !== 'all'
      ? [getHabitById(filterHabitId)].filter(h => h && isHabitScheduledOn(h, dateKey))
      : getScheduledHabits(dateKey);

    let done = 0;
    for (const h of scheduled) {
      if (getLog(dateKey, h.id).completed) done++;
    }
    const total = scheduled.length;
    const rate = total > 0 ? Math.round((done / total) * 100) : 0;
    return { dateKey, scheduled, total, done, rate };
  }

  function getHabitCompletionRate(habitId, days) {
    const habit = getHabitById(habitId);
    if (!habit) return { done: 0, total: 0, rate: 0 };
    const tKey = todayKey();
    let done = 0;
    let total = 0;
    for (let i = 0; i < days; i++) {
      const dk = addDays(tKey, -i);
      if (isHabitScheduledOn(habit, dk)) {
        total++;
        if (getLog(dk, habitId).completed) done++;
      }
    }
    return { done, total, rate: total > 0 ? Math.round((done / total) * 100) : 0 };
  }

  function getHabitTotalLogs(habitId) {
    let count = 0;
    Object.keys(state.logs).forEach(dk => {
      if (state.logs[dk] && state.logs[dk][habitId] && state.logs[dk][habitId].completed) {
        count++;
      }
    });
    return count;
  }

  function getAllTimeCompletedCount() {
    let count = 0;
    Object.keys(state.logs).forEach(dk => {
      const day = state.logs[dk];
      if (!day) return;
      Object.keys(day).forEach(hid => {
        if (day[hid] && day[hid].completed) count++;
      });
    });
    return count;
  }

  function getOverallActiveStreak() {
    // Consecutive days with >= 50% scheduled habits completed.
    // If today is still in progress (below 50%), count from yesterday so the streak doesn't falsely drop to 0 mid-day.
    const tKey = todayKey();
    let streak = 0;
    let cursor = tKey;
    const todaySum = getDaySummary(tKey);
    const todayThreshold = todaySum.total > 0 ? Math.max(1, Math.ceil(todaySum.total * 0.5)) : 1;
    if (todaySum.total > 0 && todaySum.done < todayThreshold) {
      cursor = addDays(tKey, -1);
    }
    for (let i = 0; i < 365; i++) {
      const sum = getDaySummary(cursor);
      if (sum.total === 0) {
        cursor = addDays(cursor, -1);
        continue;
      }
      if (sum.done >= Math.max(1, Math.ceil(sum.total * 0.5))) {
        streak++;
        cursor = addDays(cursor, -1);
      } else {
        break;
      }
    }
    return streak;
  }

  function getBestOverallStreak() {
    const activeHabits = getHabits(false);
    let best = 0;
    for (const h of activeHabits) {
      const s = getHabitStreaks(h.id);
      if (s.longest > best) best = s.longest;
    }
    return best;
  }

  function getPeriodSeries(days, endOffset) {
    const tKey = todayKey();
    const offset = endOffset || 0;
    const series = [];
    for (let i = days - 1; i >= 0; i--) {
      const dk = addDays(tKey, -(i + offset));
      series.push(getDaySummary(dk));
    }
    return series;
  }

  function getInsights(days) {
    const tKey = todayKey();
    const extended = getPeriodSeries(days + 6, 0);
    const current = extended.slice(6);
    const previous = getPeriodSeries(days, days);

    // Compute 7-day rolling consistency rate for each day in `current`
    current.forEach((day, idx) => {
      const win = extended.slice(idx, idx + 7);
      const wDone = win.reduce((s, d) => s + d.done, 0);
      const wTotal = win.reduce((s, d) => s + d.total, 0);
      day.rollingRate = wTotal > 0 ? Math.round((wDone / wTotal) * 100) : 0;
    });

    // Compute continuous active streak growth trajectory through `current`
    const streakLookback = days + 90;
    let runningStreak = 0;
    const streakByDate = {};
    for (let i = streakLookback - 1; i >= 0; i--) {
      const dk = addDays(tKey, -i);
      const sum = getDaySummary(dk);
      let inProgress = false;
      if (sum.total > 0) {
        const threshold = Math.max(1, Math.ceil(sum.total * 0.5));
        if (sum.done >= threshold) {
          runningStreak++;
        } else if (dk === tKey) {
          // Today is still in progress: hold prior streak without false drop to 0
          inProgress = true;
        } else {
          runningStreak = 0;
        }
      }
      streakByDate[dk] = { streak: runningStreak, inProgress };
    }
    const streakSeries = current.map(d => ({
      dateKey: d.dateKey,
      done: d.done,
      total: d.total,
      rate: d.rate,
      streak: (streakByDate[d.dateKey] && streakByDate[d.dateKey].streak) || 0,
      inProgress: Boolean(streakByDate[d.dateKey] && streakByDate[d.dateKey].inProgress)
    }));

    const sumTotals = arr => arr.reduce((acc, d) => ({ done: acc.done + d.done, total: acc.total + d.total }), { done: 0, total: 0 });
    const curTotals = sumTotals(current);
    const prevTotals = sumTotals(previous);

    const rate = curTotals.total > 0 ? Math.round((curTotals.done / curTotals.total) * 100) : 0;
    const prevRate = prevTotals.total > 0 ? Math.round((prevTotals.done / prevTotals.total) * 100) : 0;
    const delta = prevTotals.total > 0 ? rate - prevRate : 0;
    const perfectDays = current.filter(d => d.total > 0 && d.done === d.total).length;

    // Day-of-week breakdown (Mon..Sun order)
    const dowBuckets = Array.from({ length: 7 }, (_, i) => ({
      dow: i,
      label: DAY_NAMES_SHORT[i],
      fullLabel: DAY_NAMES_FULL[i],
      done: 0,
      total: 0
    }));
    current.forEach(day => {
      const dow = parseDateKey(day.dateKey).getDay();
      dowBuckets[dow].done += day.done;
      dowBuckets[dow].total += day.total;
    });
    const dowOrder = [1, 2, 3, 4, 5, 6, 0].map(i => {
      const b = dowBuckets[i];
      return {
        ...b,
        rate: b.total > 0 ? Math.round((b.done / b.total) * 100) : 0
      };
    });

    // Weekday vs Weekend split
    const wdSum = dowOrder.slice(0, 5).reduce((a, d) => ({ done: a.done + d.done, total: a.total + d.total }), { done: 0, total: 0 });
    const weSum = dowOrder.slice(5).reduce((a, d) => ({ done: a.done + d.done, total: a.total + d.total }), { done: 0, total: 0 });
    const weekSplit = {
      weekdayRate: wdSum.total > 0 ? Math.round((wdSum.done / wdSum.total) * 100) : 0,
      weekendRate: weSum.total > 0 ? Math.round((weSum.done / weSum.total) * 100) : 0,
      weekdayDone: wdSum.done,
      weekdayTotal: wdSum.total,
      weekendDone: weSum.done,
      weekendTotal: weSum.total
    };

    // Category breakdown
    const catMap = {};
    CATEGORIES.forEach(c => {
      catMap[c.id] = { ...c, done: 0, total: 0, habitsCount: 0 };
    });
    const activeHabits = getHabits(false);
    activeHabits.forEach(h => {
      if (catMap[h.category]) catMap[h.category].habitsCount++;
      const r = getHabitCompletionRate(h.id, days);
      if (catMap[h.category]) {
        catMap[h.category].done += r.done;
        catMap[h.category].total += r.total;
      }
    });
    const categories = Object.values(catMap)
      .filter(c => c.total > 0 || c.habitsCount > 0)
      .map(c => ({
        ...c,
        rate: c.total > 0 ? Math.round((c.done / c.total) * 100) : 0
      }))
      .sort((a, b) => b.rate - a.rate);

    // Time of day breakdown
    const todStats = TIME_OF_DAY.map(t => {
      let done = 0;
      let total = 0;
      let habitsCount = 0;
      activeHabits.filter(h => h.timeOfDay === t.id).forEach(h => {
        habitsCount++;
        const r = getHabitCompletionRate(h.id, days);
        done += r.done;
        total += r.total;
      });
      return { ...t, habitsCount, done, total, rate: total > 0 ? Math.round((done / total) * 100) : 0 };
    }).filter(t => t.total > 0);

    // Difficulty behavioral pattern breakdown
    const difficultyStats = DIFFICULTIES.map(df => {
      let done = 0;
      let total = 0;
      let habitsCount = 0;
      activeHabits.filter(h => (h.difficulty || 'medium') === df.id).forEach(h => {
        habitsCount++;
        const r = getHabitCompletionRate(h.id, days);
        done += r.done;
        total += r.total;
      });
      return { ...df, habitsCount, done, total, rate: total > 0 ? Math.round((done / total) * 100) : 0 };
    }).filter(df => df.total > 0 || df.habitsCount > 0);

    // Leaderboard
    const leaderboard = activeHabits.map(h => {
      const r = getHabitCompletionRate(h.id, days);
      const streaks = getHabitStreaks(h.id);
      return {
        habit: h,
        ...r,
        currentStreak: streaks.current,
        longestStreak: streaks.longest,
        totalLogs: getHabitTotalLogs(h.id)
      };
    }).sort((a, b) => b.rate - a.rate || b.currentStreak - a.currentStreak);

    return {
      days,
      series: current,
      streakSeries,
      rate,
      prevRate,
      delta,
      completedCount: curTotals.done,
      scheduledCount: curTotals.total,
      perfectDays,
      dowOrder,
      weekSplit,
      categories,
      todStats,
      difficultyStats,
      leaderboard
    };
  }

  window.TabbyStore = {
    CATEGORIES,
    PALETTE,
    ICON_OPTIONS,
    TIME_OF_DAY,
    DIFFICULTIES,
    DAY_NAMES_SHORT,
    DAY_NAMES_FULL,
    MONTH_NAMES,
    TEMPLATES,
    toDateKey,
    parseDateKey,
    todayKey,
    addDays,
    formatDisplayDate,
    formatShortDate,
    isFutureKey,
    getCategory,
    getTimeOfDay,
    getDifficulty,
    isHabitScheduledOn,
    formatFrequencyLabel,
    subscribe,
    getTheme,
    setTheme,
    getState,
    getHabits,
    getHabitById,
    getScheduledHabits,
    getLog,
    setLog,
    toggleHabit,
    incrementHabit,
    setDayNote,
    getDayNote,
    addHabit,
    updateHabit,
    toggleArchiveHabit,
    deleteHabit,
    resetDemoData,
    clearAllData,
    replaceStateFromSync,
    exportJSON,
    importJSON,
    getHabitStreaks,
    getDaySummary,
    getHabitCompletionRate,
    getHabitTotalLogs,
    getAllTimeCompletedCount,
    getOverallActiveStreak,
    getBestOverallStreak,
    getPeriodSeries,
    getInsights
  };
})();
