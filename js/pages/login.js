/* ==========================================================================
   Tabby — Login & Account Onboarding Page
   Minimal modern productivity authentication powered by Supabase + Guest Mode
   ========================================================================== */

(function () {
  const { icon, escapeHtml } = window.TabbyUI;
  const Store = window.TabbyStore;
  const SB = window.TabbySupabase;

  let authTab = 'signin'; // signin | signup | magic | recover
  let emailVal = '';
  let nameVal = '';
  let passwordVal = '';
  let showPassword = false;
  let loading = false;
  let errorMsg = '';
  let successMsg = '';

  function setError(msg) {
    errorMsg = msg || '';
    successMsg = '';
  }

  function setAccountDeletedNotice(email) {
    authTab = 'signup';
    emailVal = email || '';
    passwordVal = '';
    errorMsg = '';
    successMsg = 'Your account and all its data were permanently deleted. Signing up again with the same email will create a brand-new account.';
  }

  function render(container, app) {
    const isConfigured = SB && SB.isConfigured();
    const isDark = Store.getTheme() === 'dark';

    const submitLabel = authTab === 'signin'
      ? 'Sign In'
      : authTab === 'signup'
        ? 'Create Account'
        : authTab === 'magic'
          ? 'Send Magic Link'
          : 'Send Reset Email';

    container.innerHTML = `
      <div class="auth-page page-enter">
        <div class="auth-topbar">
          <div class="auth-topbar-brand">
            <span class="brand-mark">${icon('brand')}</span>
            <span class="brand-name">Tabby</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span class="auth-env-pill ${isConfigured ? 'connected' : ''}">
              <span class="sync-dot ${isConfigured ? 'synced' : ''}"></span>
              ${isConfigured ? 'Supabase Connected' : 'Local Preview Mode'}
            </span>
            <button type="button" class="btn-ghost-icon" id="auth-theme-toggle" title="Toggle color theme" aria-label="Toggle color theme">
              ${icon(isDark ? 'sun' : 'moon')}
            </button>
          </div>
        </div>

        <div class="auth-shell">
          <div class="auth-card">
            <!-- Left Minimal Productivity Overview Column -->
            <div class="auth-brand-pane">
              <div>
                <div class="page-eyebrow" style="margin-bottom:6px">Daily Habit Studio</div>
                <h1 class="auth-hero-title">Build calm, consistent habits that stick.</h1>
                <p class="auth-hero-sub">Track daily check-ins, inspect visual streaks, and let Tabby's Adaptive Coach adjust your routines as life shifts.</p>

                <ul class="auth-feature-list">
                  <li>
                    <span class="auth-feature-icon">${icon('check')}</span>
                    <div>
                      <strong>Frictionless Check-Ins</strong>
                      <span>One-tap progress, count steppers, and quick notes.</span>
                    </div>
                  </li>
                  <li>
                    <span class="auth-feature-icon">${icon('spark')}</span>
                    <div>
                      <strong>Adaptive Habit Coach</strong>
                      <span>Dynamic frequency ease, habit stacks, and level-ups.</span>
                    </div>
                  </li>
                  <li>
                    <span class="auth-feature-icon">${icon('insights')}</span>
                    <div>
                      <strong>Cloud Sync via Supabase</strong>
                      <span>Sign in from any device or start locally in guest mode.</span>
                    </div>
                  </li>
                </ul>
              </div>

              <div class="auth-preview-mini">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                  <span style="font-size:12px;font-weight:650;color:var(--text)">Today's Momentum</span>
                  <span class="meta-pill tabular" style="background:var(--success-soft);color:var(--success)">🔥 16d streak</span>
                </div>
                <div style="display:flex;flex-direction:column;gap:6px">
                  <div class="auth-mini-row">
                    <span>🚶 Morning Walk</span>
                    <span style="color:var(--success);font-weight:650">Done ✓</span>
                  </div>
                  <div class="auth-mini-row">
                    <span>💧 Drink Water</span>
                    <span style="color:var(--accent);font-weight:650">6 / 8 glasses</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Right Auth Form Column -->
            <div class="auth-form-pane">
              <div class="pill-group" style="width:100%;display:grid;grid-template-columns:repeat(3,1fr);margin-bottom:18px" role="tablist" aria-label="Authentication mode">
                <button type="button" class="pill-btn ${authTab === 'signin' ? 'active' : ''}" data-auth-tab="signin">Sign In</button>
                <button type="button" class="pill-btn ${authTab === 'signup' ? 'active' : ''}" data-auth-tab="signup">Sign Up</button>
                <button type="button" class="pill-btn ${authTab === 'magic' ? 'active' : ''}" data-auth-tab="magic">Magic Link</button>
              </div>

              <div style="margin-bottom:16px">
                <h2 style="margin:0;font-size:20px;font-weight:700;letter-spacing:-0.02em">
                  ${authTab === 'signin' ? 'Welcome back' : authTab === 'signup' ? 'Create your account' : authTab === 'magic' ? 'Passwordless sign in' : 'Reset password'}
                </h2>
                <p style="margin:4px 0 0;font-size:13px;color:var(--text-secondary)">
                  ${authTab === 'signin'
                    ? 'Sign in to sync your habits across devices.'
                    : authTab === 'signup'
                      ? 'Start syncing habits, challenges, and timelines to Supabase.'
                      : authTab === 'magic'
                        ? 'We will email you a one-click sign-in link.'
                        : 'Enter your email and we will send a recovery link.'}
                </p>
              </div>

              ${!isConfigured ? `
                <div class="auth-notice" role="note">
                  <strong>Supabase keys not set yet.</strong> Add <code>SUPABASE_URL</code> &amp; <code>SUPABASE_ANON_KEY</code> in Vercel Environment Variables (or <code>env-config.json</code>) to enable cloud sign-in — or continue locally in Guest Mode below.
                </div>
              ` : ''}

              ${errorMsg ? `<div class="auth-alert error" role="alert">${escapeHtml(errorMsg)}</div>` : ''}
              ${successMsg ? `<div class="auth-alert success" role="status">${escapeHtml(successMsg)}</div>` : ''}

              <form id="auth-form" class="form-grid" style="gap:14px" novalidate>
                ${authTab === 'signup' ? `
                  <div class="form-field">
                    <label class="form-label" for="auth-name">Full Name</label>
                    <input type="text" id="auth-name" class="input" placeholder="Alex Rivera" value="${escapeHtml(nameVal)}" autocomplete="name" />
                  </div>
                ` : ''}

                <div class="form-field">
                  <label class="form-label" for="auth-email">Email Address</label>
                  <input type="email" id="auth-email" class="input" placeholder="you@example.com" value="${escapeHtml(emailVal)}" autocomplete="email" required />
                </div>

                ${(authTab === 'signin' || authTab === 'signup') ? `
                  <div class="form-field">
                    <div class="form-label-row">
                      <label class="form-label" for="auth-password">Password</label>
                      ${authTab === 'signin' ? `<button type="button" class="card-link" style="font-size:12px" id="auth-forgot-btn">Forgot password?</button>` : `<span class="form-hint">Min 6 characters</span>`}
                    </div>
                    <div class="password-wrap">
                      <input type="${showPassword ? 'text' : 'password'}" id="auth-password" class="input" placeholder="••••••••" value="${escapeHtml(passwordVal)}" autocomplete="${authTab === 'signup' ? 'new-password' : 'current-password'}" required />
                      <button type="button" class="password-toggle" id="auth-pw-toggle" aria-label="${showPassword ? 'Hide password' : 'Show password'}">
                        ${showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                ` : ''}

                <button type="submit" class="btn btn-primary" style="width:100%;height:40px" ${loading ? 'disabled' : ''}>
                  ${loading ? 'Please wait…' : submitLabel}
                </button>

                ${authTab === 'recover' ? `
                  <button type="button" class="card-link" style="align-self:center" data-auth-tab="signin">Back to Sign In</button>
                ` : ''}
              </form>

              <div class="auth-divider"><span>or continue with</span></div>

              <div class="auth-oauth-row">
                <button type="button" class="btn btn-secondary" data-oauth="google">
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5a4.7 4.7 0 0 1-2 3.1v2.6h3.2c1.9-1.7 3.1-4.3 3.1-7.5Z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.6c-.9.6-2 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.7A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.2 13.7A6 6 0 0 1 5.9 12c0-.6.1-1.2.3-1.7V7.6H2.9A10 10 0 0 0 2 12c0 1.6.4 3.1 1 4.4l3.2-2.7Z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.9 1.5l2.9-2.9A10 10 0 0 0 12 2 10 10 0 0 0 2.9 7.6l3.3 2.7C7 7.8 9.3 6 12 6Z"/></svg>
                  Google
                </button>
                <button type="button" class="btn btn-secondary" data-oauth="github">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.54 2.36 1.1 2.94.84.09-.65.35-1.1.64-1.35-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.95.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>
                  GitHub
                </button>
              </div>

              <button type="button" class="btn btn-secondary auth-guest-btn" id="auth-guest-btn">
                Continue as Guest (Saved Locally)
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    bindEvents(container, app);
  }

  function bindEvents(container, app) {
    const themeBtn = container.querySelector('#auth-theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => app.toggleTheme());
    }

    container.querySelectorAll('[data-auth-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        authTab = btn.getAttribute('data-auth-tab');
        errorMsg = '';
        successMsg = '';
        render(container, app);
      });
    });

    const forgotBtn = container.querySelector('#auth-forgot-btn');
    if (forgotBtn) {
      forgotBtn.addEventListener('click', () => {
        authTab = 'recover';
        errorMsg = '';
        successMsg = '';
        render(container, app);
      });
    }

    const nameIn = container.querySelector('#auth-name');
    if (nameIn) nameIn.addEventListener('input', () => { nameVal = nameIn.value; });

    const emailIn = container.querySelector('#auth-email');
    if (emailIn) emailIn.addEventListener('input', () => { emailVal = emailIn.value; });

    const pwIn = container.querySelector('#auth-password');
    if (pwIn) pwIn.addEventListener('input', () => { passwordVal = pwIn.value; });

    const pwToggle = container.querySelector('#auth-pw-toggle');
    if (pwToggle) {
      pwToggle.addEventListener('click', () => {
        showPassword = !showPassword;
        render(container, app);
      });
    }

    container.querySelectorAll('[data-oauth]').forEach(btn => {
      btn.addEventListener('click', () => {
        const provider = btn.getAttribute('data-oauth');
        if (!SB || !SB.isConfigured()) {
          errorMsg = 'Connect Supabase in Vercel Environment Variables (or env-config.json) to use OAuth sign-in, or click "Continue as Guest (Saved Locally)".';
          render(container, app);
          return;
        }
        try {
          SB.signInWithOAuth(provider);
        } catch (err) {
          errorMsg = err.message || 'Could not start OAuth login.';
          render(container, app);
        }
      });
    });

    const guestBtn = container.querySelector('#auth-guest-btn');
    if (guestBtn) {
      guestBtn.addEventListener('click', () => {
        if (SB) SB.setGuestMode(true);
        app.toast('Entered Guest Mode (saved locally)');
        app.navigate('home');
      });
    }

    const form = container.querySelector('#auth-form');
    if (form) {
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const trimmedEmail = (emailVal || '').trim();
        if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
          errorMsg = 'Please enter a valid email address.';
          successMsg = '';
          render(container, app);
          return;
        }

        if ((authTab === 'signin' || authTab === 'signup') && (!passwordVal || passwordVal.length < 6)) {
          errorMsg = 'Password must be at least 6 characters.';
          successMsg = '';
          render(container, app);
          return;
        }

        if (!SB || !SB.isConfigured()) {
          errorMsg = 'Supabase credentials are not configured yet. Set SUPABASE_URL & SUPABASE_ANON_KEY in Vercel (or env-config.json), or click "Continue as Guest (Saved Locally)".';
          successMsg = '';
          render(container, app);
          return;
        }

        loading = true;
        errorMsg = '';
        successMsg = '';
        render(container, app);

        try {
          if (authTab === 'signin') {
            await SB.signInWithPassword(trimmedEmail, passwordVal);
            loading = false;
            passwordVal = '';
            app.toast('Signed in & synced with Supabase!');
            app.navigate('home');
          } else if (authTab === 'signup') {
            const res = await SB.signUp(trimmedEmail, passwordVal, nameVal);
            loading = false;
            passwordVal = '';
            if (res.needsConfirmation) {
              successMsg = `Account created! Check ${trimmedEmail} to confirm your email before signing in.`;
              authTab = 'signin';
              render(container, app);
            } else {
              app.toast('Account created & synced!');
              app.navigate('home');
            }
          } else if (authTab === 'magic') {
            await SB.signInWithOtp(trimmedEmail);
            loading = false;
            successMsg = `Magic sign-in link sent to ${trimmedEmail}. Check your inbox!`;
            render(container, app);
          } else if (authTab === 'recover') {
            await SB.resetPassword(trimmedEmail);
            loading = false;
            successMsg = `Password reset email sent to ${trimmedEmail}.`;
            render(container, app);
          }
        } catch (err) {
          loading = false;
          errorMsg = err.message || 'Authentication failed. Please try again.';
          render(container, app);
        }
      });
    }
  }

  window.TabbyPages = window.TabbyPages || {};
  window.TabbyPages.login = { render, setError, setAccountDeletedNotice };
})();
