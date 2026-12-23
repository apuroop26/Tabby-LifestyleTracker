/* ==========================================================================
   Tabby — Zero-Dependency Supabase Auth & PostgreSQL Sync Client
   Uses Supabase GoTrue REST API (/auth/v1) & PostgREST (/rest/v1)
   ========================================================================== */

(function () {
  const SESSION_KEY = 'tabby_sb_session_v1';
  const GUEST_KEY = 'tabby_guest_mode_v1';

  let syncStatus = 'local'; // local | syncing | synced | error
  let lastSyncError = '';
  const statusListeners = new Set();

  function cfg() {
    return window.TABBY_CONFIG || { supabaseUrl: '', supabaseAnonKey: '' };
  }

  function isConfigured() {
    const c = cfg();
    return Boolean(c.supabaseUrl && c.supabaseAnonKey);
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.access_token ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession(session) {
    try {
      if (!session) {
        localStorage.removeItem(SESSION_KEY);
      } else {
        const expiresAt = session.expires_at
          ? session.expires_at
          : Math.floor(Date.now() / 1000) + (Number(session.expires_in) || 3600);
        localStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, expires_at: expiresAt }));
      }
    } catch (e) {}
  }

  function isGuestMode() {
    try {
      return localStorage.getItem(GUEST_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function setGuestMode(enabled) {
    try {
      if (enabled) localStorage.setItem(GUEST_KEY, '1');
      else localStorage.removeItem(GUEST_KEY);
    } catch (e) {}
    notifyStatus();
  }

  function getUser() {
    const s = getSession();
    return (s && s.user) || null;
  }

  function isAuthenticated() {
    return Boolean(isConfigured() && getSession() && getUser());
  }

  function setSyncStatus(next, errMsg) {
    syncStatus = next;
    lastSyncError = errMsg || '';
    notifyStatus();
  }

  function getSyncStatus() {
    return { status: syncStatus, error: lastSyncError };
  }

  function subscribeStatus(fn) {
    statusListeners.add(fn);
    return () => statusListeners.delete(fn);
  }

  function notifyStatus() {
    statusListeners.forEach(fn => {
      try { fn(getSyncStatus()); } catch (e) {}
    });
  }

  function authHeaders(token) {
    const c = cfg();
    const headers = {
      apikey: c.supabaseAnonKey,
      'Content-Type': 'application/json'
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }

  async function authRequest(path, options) {
    const c = cfg();
    if (!isConfigured()) {
      throw new Error('Supabase is not configured yet.');
    }
    const res = await fetch(`${c.supabaseUrl}/auth/v1${path}`, options);
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch (e) {}
    if (!res.ok) {
      const msg = data.error_description || data.msg || data.message || data.error || `Auth error (${res.status})`;
      throw new Error(msg);
    }
    return data;
  }

  async function ensureValidToken() {
    const s = getSession();
    if (!s || !isConfigured()) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (s.expires_at && s.expires_at - nowSec > 60) {
      return s.access_token;
    }
    if (!s.refresh_token) {
      saveSession(null);
      return null;
    }
    try {
      const refreshed = await authRequest('/token?grant_type=refresh_token', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ refresh_token: s.refresh_token })
      });
      saveSession(refreshed);
      return refreshed.access_token;
    } catch (e) {
      saveSession(null);
      setSyncStatus('local');
      return null;
    }
  }

  async function handleAuthCallbackFromUrl() {
    if (!isConfigured()) return { handled: false };
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    const rawParams = hash.includes('access_token=')
      ? hash.replace(/^#/, '')
      : (search.includes('error_description=') || hash.includes('error_description=')
          ? (hash.includes('error_description=') ? hash.replace(/^#/, '') : search.replace(/^\?/, ''))
          : '');

    if (!rawParams) return { handled: false };
    const params = new URLSearchParams(rawParams);
    const errDesc = params.get('error_description');
    if (errDesc) {
      history.replaceState(null, '', '#login');
      return { handled: true, error: errDesc };
    }
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    const expiresIn = Number(params.get('expires_in')) || 3600;
    if (!accessToken) return { handled: false };

    try {
      const user = await authRequest('/user', {
        method: 'GET',
        headers: authHeaders(accessToken)
      });
      saveSession({
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: expiresIn,
        user
      });
      setGuestMode(false);
      history.replaceState(null, '', '#home');
      return { handled: true, user };
    } catch (e) {
      history.replaceState(null, '', '#login');
      return { handled: true, error: e.message };
    }
  }

  async function signInWithPassword(email, password) {
    const data = await authRequest('/token?grant_type=password', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ email: email.trim(), password })
    });
    saveSession(data);
    setGuestMode(false);
    await syncAfterLogin();
    return data;
  }

  async function signUp(email, password, fullName) {
    const redirectTo = window.location.origin + '/';
    const data = await authRequest(`/signup?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        email: email.trim(),
        password,
        data: { full_name: (fullName || '').trim() }
      })
    });
    if (data && data.access_token) {
      saveSession(data);
      setGuestMode(false);
      await syncAfterLogin();
      return { session: data, needsConfirmation: false };
    }
    return { session: null, needsConfirmation: true };
  }

  async function signInWithOtp(email) {
    const redirectTo = window.location.origin + '/';
    await authRequest(`/otp?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        email: email.trim(),
        create_user: true
      })
    });
    return true;
  }

  async function resetPassword(email) {
    const redirectTo = window.location.origin + '/';
    await authRequest(`/recover?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ email: email.trim() })
    });
    return true;
  }

  function signInWithOAuth(provider) {
    if (!isConfigured()) {
      throw new Error('Supabase is not configured yet.');
    }
    const c = cfg();
    const redirectTo = window.location.origin + '/';
    const url = `${c.supabaseUrl}/auth/v1/authorize?provider=${encodeURIComponent(provider)}&redirect_to=${encodeURIComponent(redirectTo)}`;
    window.location.href = url;
  }

  async function signOut() {
    const token = await ensureValidToken();
    if (token) {
      try {
        await authRequest('/logout', {
          method: 'POST',
          headers: authHeaders(token)
        });
      } catch (e) {}
    }
    saveSession(null);
    setGuestMode(false);
    if (window.TabbyStore && typeof window.TabbyStore.clearLocalOnly === 'function') {
      window.TabbyStore.clearLocalOnly();
    }
    setSyncStatus('local');
  }

  async function deleteAccount() {
    if (!isConfigured()) {
      throw new Error('Supabase is not configured yet.');
    }
    const user = getUser();
    const token = await ensureValidToken();
    if (!user || !user.id || !token) {
      throw new Error('Please sign in again before deleting your account.');
    }

    const deletedUserId = user.id;
    const c = cfg();
    let rpcError = '';

    // 1. Try self-service Postgres RPC (works both locally and on Vercel once SQL function is added)
    try {
      const rpcRes = await fetch(`${c.supabaseUrl}/rest/v1/rpc/delete_user_account`, {
        method: 'POST',
        headers: authHeaders(token),
        body: '{}'
      });
      if (rpcRes.ok) {
        cleanupDeletedAccountState(deletedUserId);
        return true;
      }
      const rpcTxt = await rpcRes.text();
      try {
        const parsed = JSON.parse(rpcTxt);
        rpcError = parsed.message || parsed.hint || parsed.error || '';
      } catch (e) {
        rpcError = rpcTxt;
      }
    } catch (e) {
      rpcError = (e && e.message) || '';
    }

    // 2. Fallback to Vercel Serverless Admin endpoint (/api/delete-account) if deployed with secret key
    let apiError = '';
    try {
      const apiRes = await fetch('/api/delete-account', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      if (apiRes.ok) {
        cleanupDeletedAccountState(deletedUserId);
        return true;
      }
      const apiTxt = await apiRes.text();
      try {
        const parsed = JSON.parse(apiTxt);
        apiError = parsed.error || '';
      } catch (e) {}
    } catch (e) {}

    throw new Error(
      apiError ||
      (rpcError && !/404|could not find the function/i.test(rpcError)
        ? `Account deletion failed: ${rpcError}`
        : 'Account deletion is not enabled on the backend yet. Add the delete_user_account() SQL function in Supabase or configure SUPABASE_SERVICE_ROLE_KEY in Vercel.')
    );
  }

  function cleanupDeletedAccountState(deletedUserId) {
    saveSession(null);
    setGuestMode(false);
    if (window.TabbyStore && typeof window.TabbyStore.clearLocalOnly === 'function') {
      window.TabbyStore.clearLocalOnly();
    }
    if (window.TabbyGuide && typeof window.TabbyGuide.clearOnboardingForKey === 'function') {
      window.TabbyGuide.clearOnboardingForKey(`user:${deletedUserId}`);
    }
    setSyncStatus('local');
  }

  /* -------------------- PostgREST Sync Helpers -------------------- */

  async function restRequest(path, options) {
    const c = cfg();
    const token = await ensureValidToken();
    if (!token) throw new Error('Not signed in');
    const res = await fetch(`${c.supabaseUrl}/rest/v1${path}`, {
      ...options,
      headers: {
        ...authHeaders(token),
        ...(options && options.headers ? options.headers : {})
      }
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(txt || `Database error (${res.status})`);
    }
    const txt = await res.text();
    return txt ? JSON.parse(txt) : null;
  }

  function toHabitRow(h, userId, idx) {
    return {
      id: h.id,
      user_id: userId,
      name: h.name,
      description: h.description || '',
      icon: h.icon || '🎯',
      category: h.category || 'health',
      color: h.color || '#5B6AD0',
      difficulty: h.difficulty || 'medium',
      type: h.type || 'check',
      target: Number(h.target) || 1,
      unit: h.unit || 'done',
      step: Number(h.step) || 1,
      frequency: h.frequency || 'daily',
      custom_days: Array.isArray(h.customDays) ? h.customDays : [0, 1, 2, 3, 4, 5, 6],
      time_of_day: h.timeOfDay || 'anytime',
      reminder_time: h.reminderTime || '',
      created_at_date: h.createdAt || window.TabbyStore.todayKey(),
      archived: Boolean(h.archived),
      sort_order: idx || 0,
      updated_at: new Date().toISOString()
    };
  }

  function fromHabitRow(r) {
    return {
      id: r.id,
      name: r.name,
      description: r.description || '',
      icon: r.icon || '🎯',
      category: r.category || 'health',
      color: r.color || '#5B6AD0',
      difficulty: r.difficulty || 'medium',
      type: r.type || 'check',
      target: Number(r.target) || 1,
      unit: r.unit || 'done',
      step: Number(r.step) || 1,
      frequency: r.frequency || 'daily',
      customDays: Array.isArray(r.custom_days) ? r.custom_days : [0, 1, 2, 3, 4, 5, 6],
      timeOfDay: r.time_of_day || 'anytime',
      reminderTime: r.reminder_time || '',
      createdAt: r.created_at_date || window.TabbyStore.todayKey(),
      archived: Boolean(r.archived)
    };
  }

  async function pullWorkspace() {
    const user = getUser();
    if (!user || !isConfigured()) return false;
    setSyncStatus('syncing');
    try {
      const [habitsRows, logsRows, notesRows, chRows, ceRows, cmRows] = await Promise.all([
        restRequest(`/habits?user_id=eq.${encodeURIComponent(user.id)}&order=sort_order.asc`, { method: 'GET' }),
        restRequest(`/habit_logs?user_id=eq.${encodeURIComponent(user.id)}`, { method: 'GET' }),
        restRequest(`/day_notes?user_id=eq.${encodeURIComponent(user.id)}`, { method: 'GET' }),
        restRequest(`/user_challenges?user_id=eq.${encodeURIComponent(user.id)}`, { method: 'GET' }),
        restRequest(`/coach_events?user_id=eq.${encodeURIComponent(user.id)}`, { method: 'GET' }),
        restRequest(`/coach_meta?user_id=eq.${encodeURIComponent(user.id)}`, { method: 'GET' })
      ]);

      const hasCloudData = (habitsRows && habitsRows.length > 0) || (logsRows && logsRows.length > 0);
      if (!hasCloudData) {
        // Brand-new cloud account: seed Supabase with the user's current local workspace
        await pushFullWorkspace();
        setSyncStatus('synced');
        return true;
      }

      const habits = (habitsRows || []).map(fromHabitRow);
      const logs = {};
      (logsRows || []).forEach(r => {
        if (!logs[r.log_date]) logs[r.log_date] = {};
        logs[r.log_date][r.habit_id] = {
          value: Number(r.value) || 0,
          completed: Boolean(r.completed),
          note: r.note || '',
          updatedAt: r.updated_at || new Date().toISOString()
        };
      });

      const dayNotes = {};
      (notesRows || []).forEach(r => {
        if (r.note) dayNotes[r.note_date] = r.note;
      });

      if (window.TabbyStore && typeof window.TabbyStore.replaceStateFromSync === 'function') {
        window.TabbyStore.replaceStateFromSync({ habits, logs, dayNotes, version: 1 });
      }

      if (window.TabbyChallenges && typeof window.TabbyChallenges.replaceFromSync === 'function') {
        const joined = {};
        (chRows || []).forEach(r => {
          joined[r.challenge_id] = {
            startedAt: r.started_at,
            completedAt: r.completed_at || null
          };
        });
        const coachEvents = (ceRows || []).map(r => ({
          id: r.id,
          dateKey: r.event_date,
          title: r.title,
          detail: r.detail || ''
        }));
        window.TabbyChallenges.replaceFromSync({ joined, coachEvents });
      }

      if (window.TabbyCoach && typeof window.TabbyCoach.replaceMetaFromSync === 'function' && cmRows && cmRows[0]) {
        window.TabbyCoach.replaceMetaFromSync({
          dismissed: cmRows[0].dismissed || {},
          applied: cmRows[0].applied || {}
        });
      }

      setSyncStatus('synced');
      return true;
    } catch (e) {
      console.warn('Supabase pull error:', e);
      setSyncStatus('error', e.message);
      return false;
    }
  }

  async function pushFullWorkspace() {
    const user = getUser();
    if (!user || !isConfigured()) return;
    setSyncStatus('syncing');
    try {
      const st = window.TabbyStore.getState();
      const habitRows = (st.habits || []).map((h, i) => toHabitRow(h, user.id, i));
      if (habitRows.length > 0) {
        await restRequest('/habits?on_conflict=user_id,id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify(habitRows)
        });
      }

      const logRows = [];
      Object.keys(st.logs || {}).forEach(dk => {
        const day = st.logs[dk];
        if (!day) return;
        Object.keys(day).forEach(hid => {
          const entry = day[hid];
          if (!entry) return;
          logRows.push({
            user_id: user.id,
            habit_id: hid,
            log_date: dk,
            value: Number(entry.value) || 0,
            completed: Boolean(entry.completed),
            note: entry.note || '',
            updated_at: entry.updatedAt || new Date().toISOString()
          });
        });
      });
      if (logRows.length > 0) {
        await restRequest('/habit_logs?on_conflict=user_id,habit_id,log_date', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify(logRows)
        });
      }

      const noteRows = Object.keys(st.dayNotes || {}).map(dk => ({
        user_id: user.id,
        note_date: dk,
        note: st.dayNotes[dk],
        updated_at: new Date().toISOString()
      }));
      if (noteRows.length > 0) {
        await restRequest('/day_notes?on_conflict=user_id,note_date', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify(noteRows)
        });
      }

      if (window.TabbyChallenges && typeof window.TabbyChallenges.exportRawState === 'function') {
        const chRaw = window.TabbyChallenges.exportRawState();
        const chRows = Object.keys(chRaw.joined || {}).map(cid => ({
          user_id: user.id,
          challenge_id: cid,
          started_at: chRaw.joined[cid].startedAt,
          completed_at: chRaw.joined[cid].completedAt || null,
          updated_at: new Date().toISOString()
        }));
        if (chRows.length > 0) {
          await restRequest('/user_challenges?on_conflict=user_id,challenge_id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates' },
            body: JSON.stringify(chRows)
          });
        }
        const ceRows = (chRaw.coachEvents || []).map(ce => ({
          id: ce.id,
          user_id: user.id,
          event_date: ce.dateKey,
          title: ce.title,
          detail: ce.detail || ''
        }));
        if (ceRows.length > 0) {
          await restRequest('/coach_events?on_conflict=user_id,id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates' },
            body: JSON.stringify(ceRows)
          });
        }
      }
      setSyncStatus('synced');
    } catch (e) {
      console.warn('Supabase push error:', e);
      setSyncStatus('error', e.message);
    }
  }

  async function syncAfterLogin() {
    await pullWorkspace();
  }

  function safeBgSync(fn) {
    if (!isAuthenticated()) return;
    setSyncStatus('syncing');
    Promise.resolve()
      .then(fn)
      .then(() => setSyncStatus('synced'))
      .catch(e => {
        console.warn('Background sync failed:', e);
        setSyncStatus('error', e.message);
      });
  }

  function syncHabit(habit) {
    safeBgSync(async () => {
      const user = getUser();
      await restRequest('/habits?on_conflict=user_id,id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify([toHabitRow(habit, user.id, 0)])
      });
    });
  }

  function deleteRemoteHabit(habitId) {
    safeBgSync(async () => {
      const user = getUser();
      await restRequest(`/habits?user_id=eq.${encodeURIComponent(user.id)}&id=eq.${encodeURIComponent(habitId)}`, { method: 'DELETE' });
      await restRequest(`/habit_logs?user_id=eq.${encodeURIComponent(user.id)}&habit_id=eq.${encodeURIComponent(habitId)}`, { method: 'DELETE' });
    });
  }

  function syncLog(dateKey, habitId, entry) {
    safeBgSync(async () => {
      const user = getUser();
      if (!entry || (entry.value === 0 && !entry.note)) {
        await restRequest(
          `/habit_logs?user_id=eq.${encodeURIComponent(user.id)}&habit_id=eq.${encodeURIComponent(habitId)}&log_date=eq.${encodeURIComponent(dateKey)}`,
          { method: 'DELETE' }
        );
      } else {
        await restRequest('/habit_logs?on_conflict=user_id,habit_id,log_date', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify([{
            user_id: user.id,
            habit_id: habitId,
            log_date: dateKey,
            value: Number(entry.value) || 0,
            completed: Boolean(entry.completed),
            note: entry.note || '',
            updated_at: entry.updatedAt || new Date().toISOString()
          }])
        });
      }
    });
  }

  function syncDayNote(dateKey, note) {
    safeBgSync(async () => {
      const user = getUser();
      if (!note) {
        await restRequest(
          `/day_notes?user_id=eq.${encodeURIComponent(user.id)}&note_date=eq.${encodeURIComponent(dateKey)}`,
          { method: 'DELETE' }
        );
      } else {
        await restRequest('/day_notes?on_conflict=user_id,note_date', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify([{
            user_id: user.id,
            note_date: dateKey,
            note,
            updated_at: new Date().toISOString()
          }])
        });
      }
    });
  }

  function syncChallenge(challengeId, joinObj) {
    safeBgSync(async () => {
      const user = getUser();
      if (!joinObj) {
        await restRequest(
          `/user_challenges?user_id=eq.${encodeURIComponent(user.id)}&challenge_id=eq.${encodeURIComponent(challengeId)}`,
          { method: 'DELETE' }
        );
      } else {
        await restRequest('/user_challenges?on_conflict=user_id,challenge_id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify([{
            user_id: user.id,
            challenge_id: challengeId,
            started_at: joinObj.startedAt,
            completed_at: joinObj.completedAt || null,
            updated_at: new Date().toISOString()
          }])
        });
      }
    });
  }

  function syncCoachEvent(ev) {
    safeBgSync(async () => {
      const user = getUser();
      await restRequest('/coach_events?on_conflict=user_id,id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify([{
          id: ev.id,
          user_id: user.id,
          event_date: ev.dateKey,
          title: ev.title,
          detail: ev.detail || ''
        }])
      });
    });
  }

  function syncCoachMeta(meta) {
    safeBgSync(async () => {
      const user = getUser();
      await restRequest('/coach_meta?on_conflict=user_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify([{
          user_id: user.id,
          dismissed: meta.dismissed || {},
          applied: meta.applied || {},
          updated_at: new Date().toISOString()
        }])
      });
    });
  }

  function clearRemoteWorkspace() {
    safeBgSync(async () => {
      const user = getUser();
      const uid = encodeURIComponent(user.id);
      await Promise.all([
        restRequest(`/habits?user_id=eq.${uid}`, { method: 'DELETE' }),
        restRequest(`/habit_logs?user_id=eq.${uid}`, { method: 'DELETE' }),
        restRequest(`/day_notes?user_id=eq.${uid}`, { method: 'DELETE' }),
        restRequest(`/user_challenges?user_id=eq.${uid}`, { method: 'DELETE' }),
        restRequest(`/coach_events?user_id=eq.${uid}`, { method: 'DELETE' }),
        restRequest(`/coach_meta?user_id=eq.${uid}`, { method: 'DELETE' })
      ]);
    });
  }

  window.TabbySupabase = {
    isConfigured,
    getSession,
    getUser,
    isAuthenticated,
    isGuestMode,
    setGuestMode,
    getSyncStatus,
    subscribeStatus,
    handleAuthCallbackFromUrl,
    signInWithPassword,
    signUp,
    signInWithOtp,
    resetPassword,
    signInWithOAuth,
    signOut,
    deleteAccount,
    pullWorkspace,
    pushFullWorkspace,
    syncHabit,
    deleteRemoteHabit,
    syncLog,
    syncDayNote,
    syncChallenge,
    syncCoachEvent,
    syncCoachMeta,
    clearRemoteWorkspace
  };
})();
