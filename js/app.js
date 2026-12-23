/* ==========================================================================
   Tabby — Application Shell, Router, Navigation, Toasts & Modals
   ========================================================================== */

(function () {
  const { icon, escapeHtml } = window.TabbyUI;
  const Store = window.TabbyStore;
  const Charts = window.TabbyCharts;

  const NAV_ITEMS = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'habits', label: 'Habits', icon: 'habits' },
    { id: 'add-habit', label: 'Add Habit', icon: 'add', isAdd: true },
    { id: 'calendar', label: 'Calendar', icon: 'calendar' },
    { id: 'insights', label: 'Insights', icon: 'insights' }
  ];

  let currentRoute = 'home';
  let routeParam = null;

  const mainEl = document.getElementById('main-content');
  const sideNavEl = document.getElementById('side-nav');
  const mobileNavEl = document.getElementById('mobile-nav');
  const sidebarProgressEl = document.getElementById('sidebar-progress-card');
  const sidebarAccountEl = document.getElementById('sidebar-account-slot');
  const mobileAuthBtn = document.getElementById('mobile-auth-btn');
  const toastContainer = document.getElementById('toast-container');
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const modalFooter = document.getElementById('modal-footer');
  const modalClose = document.getElementById('modal-close');
  const importInput = document.getElementById('import-file-input');

  function renderBrandsAndIcons() {
    const b1 = document.getElementById('brand-logo');
    const b2 = document.getElementById('mobile-brand-logo');
    const expIcon = document.getElementById('export-icon');
    const mobGuideBtn = document.getElementById('mobile-guide-btn');
    if (b1) b1.innerHTML = icon('brand');
    if (b2) b2.innerHTML = icon('brand');
    if (expIcon) expIcon.innerHTML = icon('download');
    if (mobGuideBtn) mobGuideBtn.innerHTML = icon('guide');
    updateThemeButtons();
  }

  function updateThemeButtons() {
    const isDark = Store.getTheme() === 'dark';
    const markup = icon(isDark ? 'sun' : 'moon');
    const t1 = document.getElementById('theme-toggle');
    const t2 = document.getElementById('mobile-theme-toggle');
    if (t1) t1.innerHTML = markup;
    if (t2) t2.innerHTML = markup;
  }

  function toggleTheme() {
    const next = Store.getTheme() === 'dark' ? 'light' : 'dark';
    Store.setTheme(next);
    updateThemeButtons();
    if (currentRoute === 'login') renderCurrentPage();
  }

  function renderAccountSlot() {
    const SB = window.TabbySupabase;
    const isAuth = SB && SB.isAuthenticated();
    const user = SB && SB.getUser();
    const syncInfo = SB ? SB.getSyncStatus() : { status: 'local' };

    if (mobileAuthBtn) {
      mobileAuthBtn.textContent = isAuth ? 'Account' : 'Sign In';
    }

    if (!sidebarAccountEl) return;
    if (isAuth && user) {
      const displayName = (user.user_metadata && user.user_metadata.full_name) || user.email || 'Account';
      const initial = String(displayName).trim().charAt(0).toUpperCase() || 'T';
      const syncLabel = syncInfo.status === 'syncing'
        ? 'Syncing…'
        : syncInfo.status === 'error'
          ? 'Sync error'
          : 'Synced ✓';
      sidebarAccountEl.innerHTML = `
        <div class="sidebar-account-card">
          <button type="button" class="sidebar-account-trigger" id="btn-open-account" title="Account settings & delete account">
            <div class="account-avatar">${escapeHtml(initial)}</div>
            <div class="account-meta">
              <div class="account-name">${escapeHtml(displayName)}</div>
              <div class="account-status"><span class="sync-dot ${escapeHtml(syncInfo.status)}"></span>${syncLabel}</div>
            </div>
          </button>
          <button type="button" class="btn-icon-only" id="btn-sign-out" title="Sign out" aria-label="Sign out">${icon('restore')}</button>
        </div>
      `;
      const openAccBtn = document.getElementById('btn-open-account');
      if (openAccBtn) {
        openAccBtn.addEventListener('click', () => openAccountModal());
      }
      const signOutBtn = document.getElementById('btn-sign-out');
      if (signOutBtn) {
        signOutBtn.addEventListener('click', async () => {
          await SB.signOut();
          toast('Signed out');
          navigate('login');
        });
      }
    } else {
      sidebarAccountEl.innerHTML = `
        <div class="sidebar-account-card">
          <div class="account-avatar guest">G</div>
          <div class="account-meta">
            <div class="account-name">Guest Mode</div>
            <div class="account-status"><span class="sync-dot"></span>Saved locally</div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-go-login" style="height:28px;padding:0 9px;font-size:11.5px">Sign In</button>
        </div>
      `;
      const goLogin = document.getElementById('btn-go-login');
      if (goLogin) {
        goLogin.addEventListener('click', () => navigate('login'));
      }
    }
  }

  function renderNav() {
    const activeHabitsCount = Store.getHabits(false).length;
    const todaySum = Store.getDaySummary(Store.todayKey());
    const remaining = Math.max(0, todaySum.total - todaySum.done);

    if (sideNavEl) {
      sideNavEl.innerHTML = NAV_ITEMS.map(item => {
        const badge = item.id === 'home' && remaining > 0
          ? `<span class="nav-badge">${remaining}</span>`
          : (item.id === 'habits' ? `<span class="nav-badge">${activeHabitsCount}</span>` : '');
        return `<a href="#${item.id}" class="nav-item ${item.isAdd ? 'nav-divider-top' : ''} ${currentRoute === item.id ? 'active' : ''}" data-nav="${item.id}">
          ${icon(item.icon)}
          <span>${item.label}</span>
          ${badge}
        </a>`;
      }).join('');

      sideNavEl.querySelectorAll('[data-nav]').forEach(el => {
        el.addEventListener('click', e => {
          e.preventDefault();
          const target = el.getAttribute('data-nav');
          if (target === 'add-habit' && window.TabbyPages['add-habit']) {
            window.TabbyPages['add-habit'].resetDraftForEdit(null);
          }
          navigate(target);
        });
      });
    }

    if (mobileNavEl) {
      mobileNavEl.innerHTML = NAV_ITEMS.map(item => {
        return `<a href="#${item.id}" class="mobile-nav-item ${currentRoute === item.id ? 'active' : ''}" data-nav="${item.id}">
          ${icon(item.icon)}
          <span>${item.isAdd ? 'Add' : item.label}</span>
        </a>`;
      }).join('');

      mobileNavEl.querySelectorAll('[data-nav]').forEach(el => {
        el.addEventListener('click', e => {
          e.preventDefault();
          const target = el.getAttribute('data-nav');
          if (target === 'add-habit' && window.TabbyPages['add-habit']) {
            window.TabbyPages['add-habit'].resetDraftForEdit(null);
          }
          navigate(target);
        });
      });
    }

    if (sidebarProgressEl) {
      const streak = Store.getOverallActiveStreak();
      sidebarProgressEl.innerHTML = `
        ${Charts.progressRingSvg(todaySum.rate, {
          size: 42,
          stroke: 4.5,
          color: todaySum.rate === 100 ? 'var(--success)' : 'var(--accent)',
          label: `${todaySum.done}/${todaySum.total}`
        })}
        <div class="sidebar-progress-info">
          <div class="sidebar-progress-title">${todaySum.rate === 100 && todaySum.total > 0 ? 'All done today!' : 'Daily Momentum'}</div>
          <div class="sidebar-progress-sub">🔥 ${streak}-day active streak</div>
        </div>
      `;
    }
  }

  function renderCurrentPage() {
    document.body.classList.toggle('is-auth-route', currentRoute === 'login');
    const pageMod = window.TabbyPages[currentRoute] || window.TabbyPages.home;
    renderNav();
    renderAccountSlot();
    pageMod.render(mainEl, appApi, routeParam);

    const SB = window.TabbySupabase;
    const canShowApp = !SB || SB.isAuthenticated() || SB.isGuestMode();
    if (
      currentRoute !== 'login' &&
      canShowApp &&
      window.TabbyGuide &&
      typeof window.TabbyGuide.maybeShowFirstTimeOnboarding === 'function' &&
      modalBackdrop &&
      modalBackdrop.hidden
    ) {
      window.TabbyGuide.maybeShowFirstTimeOnboarding(appApi);
    }
  }

  function navigate(route, param) {
    const valid = route === 'login' || NAV_ITEMS.some(i => i.id === route) ? route : 'home';
    currentRoute = valid;
    routeParam = param || null;
    const hash = param ? `#${valid}/${encodeURIComponent(param)}` : `#${valid}`;
    if (window.location.hash !== hash) {
      history.replaceState(null, '', hash);
    }
    renderCurrentPage();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function openEditHabit(id) {
    if (window.TabbyPages['add-habit']) {
      window.TabbyPages['add-habit'].resetDraftForEdit(id);
    }
    navigate('add-habit', id);
  }

  function openCalendarDate(dateKey) {
    if (window.TabbyPages.calendar) {
      window.TabbyPages.calendar.setSelectedDate(dateKey);
    }
    navigate('calendar');
  }

  function parseHash() {
    const raw = (window.location.hash || '#home').replace(/^#/, '');
    const [page, param] = raw.split('/');
    const valid = page === 'login' || NAV_ITEMS.some(i => i.id === page) ? page : 'home';
    currentRoute = valid;
    routeParam = param ? decodeURIComponent(param) : null;
  }

  /* -------------------- Toasts -------------------- */

  function toast(message, undoFn) {
    if (!toastContainer) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${escapeHtml(message)}</span>`;
    if (typeof undoFn === 'function') {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'toast-undo';
      undoBtn.textContent = 'Undo';
      undoBtn.addEventListener('click', () => {
        undoFn();
        el.remove();
      });
      el.appendChild(undoBtn);
    }
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 180ms ease';
      setTimeout(() => el.remove(), 200);
    }, undoFn ? 4200 : 2800);
  }

  /* -------------------- Confirmation Modal -------------------- */

  let modalConfirmHandler = null;

  function closeModal() {
    if (!modalBackdrop) return;
    modalBackdrop.hidden = true;
    const card = modalBackdrop.querySelector('.modal-card');
    if (card) card.classList.remove('modal-wide');
    modalConfirmHandler = null;
  }

  function confirmModal({ title, message, confirmLabel, danger, onConfirm }) {
    if (!modalBackdrop) return;
    const card = modalBackdrop.querySelector('.modal-card');
    if (card) card.classList.remove('modal-wide');
    modalTitle.textContent = title || 'Confirm';
    modalBody.textContent = message || '';
    modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary btn-sm" id="modal-cancel">Cancel</button>
      <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'} btn-sm" id="modal-confirm">${escapeHtml(confirmLabel || 'Confirm')}</button>
    `;
    modalConfirmHandler = onConfirm;
    modalBackdrop.hidden = false;

    const cancelBtn = document.getElementById('modal-cancel');
    const confirmBtn = document.getElementById('modal-confirm');
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        const fn = modalConfirmHandler;
        closeModal();
        if (typeof fn === 'function') fn();
      });
      confirmBtn.focus();
    }
  }

  /* -------------------- Import / Export -------------------- */

  function exportData() {
    const json = Store.exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tabby-habits-${Store.todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    toast('Exported Tabby backup JSON');
  }

  function triggerImport() {
    if (importInput) {
      importInput.value = '';
      importInput.click();
    }
  }

  function openShareModal(initialFocus) {
    if (!modalBackdrop || !window.TabbyExport) return;
    const Export = window.TabbyExport;
    const card = modalBackdrop.querySelector('.modal-card');
    if (card) card.classList.add('modal-wide');

    let selectedTheme = Store.getTheme() === 'dark' ? 'midnight' : 'alabaster';
    let selectedFocus = initialFocus || 'streak';

    modalTitle.textContent = 'Share Achievement Card';
    modalBody.innerHTML = `
      <div class="export-controls-row">
        <div class="pill-group" role="tablist" aria-label="Card focus">
          <button type="button" class="pill-btn ${selectedFocus === 'streak' ? 'active' : ''}" data-share-focus="streak">Streak Milestone</button>
          <button type="button" class="pill-btn ${selectedFocus === 'challenge' ? 'active' : ''}" data-share-focus="challenge">Challenge Win</button>
        </div>
        <div class="pill-group" role="tablist" aria-label="Card theme">
          ${Object.keys(Export.CARD_THEMES).map(k => `
            <button type="button" class="pill-btn ${selectedTheme === k ? 'active' : ''}" data-share-theme="${k}">${escapeHtml(Export.CARD_THEMES[k].name)}</button>
          `).join('')}
        </div>
      </div>
      <div class="canvas-preview-wrap">
        <canvas id="share-card-canvas"></canvas>
      </div>
    `;
    modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary btn-sm" id="share-close">Close</button>
      <button type="button" class="btn btn-secondary btn-sm" id="share-copy">Copy Image</button>
      <button type="button" class="btn btn-primary btn-sm" id="share-download">${icon('download')} Download PNG</button>
    `;
    modalBackdrop.hidden = false;

    const canvas = document.getElementById('share-card-canvas');
    const redraw = () => {
      if (canvas) Export.drawShareCard(canvas, { theme: selectedTheme, focus: selectedFocus });
    };
    redraw();

    modalBody.querySelectorAll('[data-share-focus]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedFocus = btn.getAttribute('data-share-focus');
        modalBody.querySelectorAll('[data-share-focus]').forEach(b => b.classList.toggle('active', b === btn));
        redraw();
      });
    });

    modalBody.querySelectorAll('[data-share-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedTheme = btn.getAttribute('data-share-theme');
        modalBody.querySelectorAll('[data-share-theme]').forEach(b => b.classList.toggle('active', b === btn));
        redraw();
      });
    });

    const closeBtn = document.getElementById('share-close');
    const copyBtn = document.getElementById('share-copy');
    const dlBtn = document.getElementById('share-download');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const ok = await Export.copyCanvasPng(canvas);
        toast(ok ? 'Copied PNG card to clipboard!' : 'Clipboard copy unavailable — use Download PNG.');
      });
    }
    if (dlBtn) {
      dlBtn.addEventListener('click', () => {
        Export.downloadCanvasPng(canvas, `tabby-achievement-${Store.todayKey()}.png`);
        toast('Downloaded achievement PNG card!');
      });
    }
  }

  function openInfographicModal() {
    if (!modalBackdrop || !window.TabbyExport) return;
    const Export = window.TabbyExport;
    const card = modalBackdrop.querySelector('.modal-card');
    if (card) card.classList.add('modal-wide');

    let selectedTheme = Store.getTheme() === 'dark' ? 'midnight' : 'alabaster';

    modalTitle.textContent = 'Progress Infographic';
    modalBody.innerHTML = `
      <div class="export-controls-row">
        <span style="font-size:12.5px;color:var(--text-secondary)">Full visual summary of streaks, 30-day heatmap, categories & journey milestones.</span>
        <div class="pill-group" role="tablist" aria-label="Infographic theme">
          ${Object.keys(Export.CARD_THEMES).map(k => `
            <button type="button" class="pill-btn ${selectedTheme === k ? 'active' : ''}" data-info-theme="${k}">${escapeHtml(Export.CARD_THEMES[k].name)}</button>
          `).join('')}
        </div>
      </div>
      <div class="canvas-preview-wrap">
        <canvas id="infographic-canvas"></canvas>
      </div>
    `;
    modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary btn-sm" id="info-close">Close</button>
      <button type="button" class="btn btn-primary btn-sm" id="info-download">${icon('download')} Export Infographic PNG</button>
    `;
    modalBackdrop.hidden = false;

    const canvas = document.getElementById('infographic-canvas');
    const redraw = () => {
      if (canvas) Export.drawProgressInfographic(canvas, { theme: selectedTheme });
    };
    redraw();

    modalBody.querySelectorAll('[data-info-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedTheme = btn.getAttribute('data-info-theme');
        modalBody.querySelectorAll('[data-info-theme]').forEach(b => b.classList.toggle('active', b === btn));
        redraw();
      });
    });

    const closeBtn = document.getElementById('info-close');
    const dlBtn = document.getElementById('info-download');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (dlBtn) {
      dlBtn.addEventListener('click', () => {
        Export.downloadCanvasPng(canvas, `tabby-infographic-${Store.todayKey()}.png`);
        toast('Exported stylized progress infographic!');
      });
    }
  }

  function openGuideModal(focusRoute) {
    if (window.TabbyGuide && typeof window.TabbyGuide.openModal === 'function') {
      window.TabbyGuide.openModal(appApi, focusRoute || currentRoute);
    }
  }

  function promptDeleteAccount() {
    const SB = window.TabbySupabase;
    const user = SB && SB.getUser();
    if (!modalBackdrop || !SB || !SB.isAuthenticated() || !user) {
      toast('Sign in with a Supabase account to manage account deletion.');
      return;
    }

    const card = modalBackdrop.querySelector('.modal-card');
    if (card) card.classList.remove('modal-wide');
    const userEmail = user.email || 'your account';

    modalTitle.textContent = 'Delete Account Permanently?';
    modalBody.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px">
        <p style="margin:0;color:var(--text);font-weight:600">
          Are you sure you want to delete <span style="word-break:break-all">${escapeHtml(userEmail)}</span> permanently?
        </p>
        <p style="margin:0">
          This will erase your account and all synced data (habits, check-in logs, daily notes, challenges, and coach history). This action cannot be undone.
        </p>
        <p style="margin:0;font-size:12.5px;color:var(--text-muted)">
          If you log in or sign up again later with the same email, it will start as a brand-new empty account.
        </p>
        <div class="auth-alert error" id="del-acc-err" hidden></div>
      </div>
    `;
    modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary btn-sm" id="del-acc-cancel">No, Keep Account</button>
      <button type="button" class="btn btn-danger btn-sm" id="del-acc-confirm">Yes, Delete Account</button>
    `;
    modalBackdrop.hidden = false;

    const cancelBtn = document.getElementById('del-acc-cancel');
    const confirmBtn = document.getElementById('del-acc-confirm');
    const errBox = document.getElementById('del-acc-err');

    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    if (confirmBtn) {
      confirmBtn.addEventListener('click', async () => {
        confirmBtn.disabled = true;
        if (cancelBtn) cancelBtn.disabled = true;
        confirmBtn.textContent = 'Deleting…';
        if (errBox) errBox.hidden = true;
        try {
          await SB.deleteAccount();
          closeModal();
          if (window.TabbyPages && window.TabbyPages.login && typeof window.TabbyPages.login.setAccountDeletedNotice === 'function') {
            window.TabbyPages.login.setAccountDeletedNotice(userEmail);
          }
          toast('Account and all data permanently deleted.');
          navigate('login');
        } catch (err) {
          confirmBtn.disabled = false;
          if (cancelBtn) cancelBtn.disabled = false;
          confirmBtn.textContent = 'Yes, Delete Account';
          if (errBox) {
            errBox.textContent = (err && err.message) || 'Could not delete account.';
            errBox.hidden = false;
          }
        }
      });
      if (cancelBtn) cancelBtn.focus();
    }
  }

  function openAccountModal() {
    const SB = window.TabbySupabase;
    const user = SB && SB.getUser();
    if (!modalBackdrop || !SB || !SB.isAuthenticated() || !user) {
      navigate('login');
      return;
    }

    const card = modalBackdrop.querySelector('.modal-card');
    if (card) card.classList.remove('modal-wide');
    const displayName = (user.user_metadata && user.user_metadata.full_name) || user.email || 'Account';
    const initial = String(displayName).trim().charAt(0).toUpperCase() || 'T';

    modalTitle.textContent = 'Account Settings';
    modalBody.innerHTML = `
      <div class="account-modal-profile">
        <div class="account-avatar" style="width:42px;height:42px;font-size:16px">${escapeHtml(initial)}</div>
        <div style="min-width:0">
          <div style="font-size:14.5px;font-weight:700;color:var(--text)">${escapeHtml(displayName)}</div>
          <div style="font-size:12.5px;color:var(--text-muted);word-break:break-all">${escapeHtml(user.email || '')}</div>
        </div>
      </div>
      <div class="account-danger-box">
        <div style="font-size:13px;font-weight:650;color:var(--text);margin-bottom:4px">Delete Account Permanently</div>
        <p style="margin:0 0 10px;font-size:12.5px;color:var(--text-secondary)">
          Permanently remove your account and all stored habits, streaks, notes, and challenges. Re-registering later with the same email creates a new account.
        </p>
        <button type="button" class="btn btn-danger btn-sm" id="acc-modal-delete">${icon('trash')} Delete Account</button>
      </div>
    `;
    modalFooter.innerHTML = `
      <button type="button" class="btn btn-secondary btn-sm" id="acc-modal-signout" style="margin-right:auto">Sign Out</button>
      <button type="button" class="btn btn-primary btn-sm" id="acc-modal-close">Done</button>
    `;
    modalBackdrop.hidden = false;

    const closeBtn = document.getElementById('acc-modal-close');
    const signOutBtn = document.getElementById('acc-modal-signout');
    const deleteBtn = document.getElementById('acc-modal-delete');

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (signOutBtn) {
      signOutBtn.addEventListener('click', async () => {
        closeModal();
        await SB.signOut();
        toast('Signed out');
        navigate('login');
      });
    }
    if (deleteBtn) {
      deleteBtn.addEventListener('click', () => promptDeleteAccount());
    }
  }

  const appApi = {
    navigate,
    openEditHabit,
    openCalendarDate,
    openShareModal,
    openInfographicModal,
    openGuideModal,
    openAccountModal,
    promptDeleteAccount,
    toggleTheme,
    toast,
    confirmModal,
    exportData,
    triggerImport
  };

  /* -------------------- Initialization -------------------- */

  async function init() {
    Store.setTheme(Store.getTheme());
    renderBrandsAndIcons();

    if (typeof window.loadTabbyConfig === 'function') {
      await window.loadTabbyConfig();
    }

    const SB = window.TabbySupabase;
    if (SB) {
      const cb = await SB.handleAuthCallbackFromUrl();
      if (cb && cb.error && window.TabbyPages.login) {
        window.TabbyPages.login.setError(cb.error);
      }
      SB.subscribeStatus(() => renderAccountSlot());
    }

    parseHash();
    const rawHash = window.location.hash || '';
    if (!rawHash && SB && !SB.isAuthenticated() && !SB.isGuestMode()) {
      currentRoute = 'login';
    } else if (SB && !SB.isAuthenticated() && !SB.isGuestMode() && currentRoute !== 'login') {
      currentRoute = 'login';
    }

    // Theme toggles
    ['theme-toggle', 'mobile-theme-toggle'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.addEventListener('click', toggleTheme);
    });

    if (mobileAuthBtn) {
      mobileAuthBtn.addEventListener('click', () => {
        if (SB && SB.isAuthenticated()) {
          openAccountModal();
        } else {
          navigate('login');
        }
      });
    }

    const expQuick = document.getElementById('btn-export-quick');
    if (expQuick) expQuick.addEventListener('click', exportData);

    const mobGuideBtn = document.getElementById('mobile-guide-btn');
    if (mobGuideBtn) mobGuideBtn.addEventListener('click', () => openGuideModal(currentRoute));

    // Brand clicks go home
    document.querySelectorAll('.brand').forEach(b => {
      b.addEventListener('click', e => {
        e.preventDefault();
        navigate('home');
      });
    });

    // Modal dismiss handlers
    if (modalClose) modalClose.addEventListener('click', closeModal);
    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', e => {
        if (e.target === modalBackdrop) closeModal();
      });
    }
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && modalBackdrop && !modalBackdrop.hidden) {
        closeModal();
      }
    });

    // File import handler
    if (importInput) {
      importInput.addEventListener('change', () => {
        const file = importInput.files && importInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            Store.importJSON(String(reader.result || ''));
            toast('Imported Tabby backup!');
          } catch (err) {
            toast('Could not import file — invalid JSON format.');
          }
        };
        reader.readAsText(file);
      });
    }

    // Hash routing sync
    window.addEventListener('hashchange', () => {
      parseHash();
      renderCurrentPage();
    });

    // Re-render current view whenever store mutates
    Store.subscribe(() => {
      renderCurrentPage();
    });

    renderCurrentPage();

    if (SB && SB.isAuthenticated()) {
      SB.pullWorkspace().then(ok => {
        if (ok) renderCurrentPage();
      });
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
