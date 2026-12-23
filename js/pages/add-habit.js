/* ==========================================================================
   Tabby — Add / Edit Habit Page
   Structured sections, required fields (name, category, frequency, preferred time,
   difficulty), comprehensive inline validation & live previews
   ========================================================================== */

(function () {
  const { icon, escapeHtml, hexToRgba } = window.TabbyUI;
  const Store = window.TabbyStore;

  let draft = null;
  let editingId = null;
  let fieldErrors = {};
  let submitAttempted = false;

  function defaultDraft() {
    return {
      name: '',
      description: '',
      icon: '💧',
      category: 'health',
      color: '#5B6AD0',
      difficulty: 'medium',
      type: 'check',
      target: 8,
      unit: 'glasses',
      step: 1,
      frequency: 'daily',
      customDays: [1, 2, 3, 4, 5],
      timeOfDay: 'morning',
      reminderTime: ''
    };
  }

  function loadForEdit(id) {
    const existing = id ? Store.getHabitById(id) : null;
    if (existing) {
      editingId = existing.id;
      draft = {
        name: existing.name,
        description: existing.description || '',
        icon: existing.icon || '🎯',
        category: existing.category || 'health',
        color: existing.color || '#5B6AD0',
        difficulty: existing.difficulty || 'medium',
        type: existing.type || 'check',
        target: existing.target || 1,
        unit: existing.unit || 'times',
        step: existing.step || 1,
        frequency: existing.frequency || 'daily',
        customDays: Array.isArray(existing.customDays) ? existing.customDays.slice() : [1, 2, 3, 4, 5],
        timeOfDay: existing.timeOfDay || 'anytime',
        reminderTime: existing.reminderTime || ''
      };
    } else {
      editingId = null;
      draft = defaultDraft();
    }
    fieldErrors = {};
    submitAttempted = false;
  }

  function validateDraft(d) {
    const errs = {};
    const trimmedName = (d.name || '').trim();

    if (!trimmedName) {
      errs.name = 'Habit name is required.';
    } else if (trimmedName.length < 2) {
      errs.name = 'Habit name must be at least 2 characters.';
    } else if (trimmedName.length > 60) {
      errs.name = 'Habit name must be 60 characters or fewer.';
    } else {
      const dup = Store.getHabits(false).find(
        h => h.id !== editingId && h.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (dup) {
        errs.name = `An active habit named "${dup.name}" already exists.`;
      }
    }

    if (!Store.CATEGORIES.some(c => c.id === d.category)) {
      errs.category = 'Please choose a valid category.';
    }

    if (!Store.TIME_OF_DAY.some(t => t.id === d.timeOfDay)) {
      errs.timeOfDay = 'Please choose a preferred time of day.';
    }

    if (!Store.DIFFICULTIES.some(df => df.id === d.difficulty)) {
      errs.difficulty = 'Please select a difficulty level.';
    }

    if (!['daily', 'weekdays', 'weekends', 'custom'].includes(d.frequency)) {
      errs.frequency = 'Please choose a valid frequency.';
    } else if (d.frequency === 'custom' && (!Array.isArray(d.customDays) || d.customDays.length === 0)) {
      errs.customDays = 'Select at least one day of the week for your custom schedule.';
    }

    if (d.type === 'count') {
      const targetNum = Number(d.target);
      const stepNum = Number(d.step);
      const unitTrim = (d.unit || '').trim();
      if (!Number.isFinite(targetNum) || targetNum < 1 || targetNum > 10000 || !Number.isInteger(targetNum)) {
        errs.target = 'Daily goal must be a whole number between 1 and 10,000.';
      }
      if (!unitTrim) {
        errs.unit = 'Enter a unit (e.g. glasses, min, pages).';
      } else if (unitTrim.length > 20) {
        errs.unit = 'Unit must be 20 characters or fewer.';
      }
      if (!Number.isFinite(stepNum) || stepNum < 1 || !Number.isInteger(stepNum)) {
        errs.step = 'Step must be at least 1.';
      } else if (Number.isFinite(targetNum) && targetNum >= 1 && stepNum > targetNum) {
        errs.step = 'Step cannot exceed your daily goal.';
      }
    }

    return errs;
  }

  function renderError(key, id) {
    if (!fieldErrors[key]) return '';
    return `<div class="field-error" id="${id || 'err-' + key}" role="alert">${escapeHtml(fieldErrors[key])}</div>`;
  }

  function render(container, app, routeParam) {
    if (routeParam && routeParam !== editingId) {
      loadForEdit(routeParam);
    } else if (!routeParam && editingId) {
      loadForEdit(null);
    } else if (!draft) {
      draft = defaultDraft();
    }

    const cat = Store.getCategory(draft.category);
    const tod = Store.getTimeOfDay(draft.timeOfDay);
    const diff = Store.getDifficulty(draft.difficulty);
    const freqLabel = Store.formatFrequencyLabel(draft);
    const errorCount = Object.keys(fieldErrors).length;
    const descLen = (draft.description || '').length;

    container.innerHTML = `
      <div class="page-enter">
        <div class="page-header">
          <div class="page-title-group">
            <div class="page-eyebrow">${editingId ? 'Edit Habit' : 'Create New'}</div>
            <h1 class="page-title">${editingId ? 'Update Habit' : 'Add Habit'}</h1>
            <p class="page-subtitle">${editingId ? 'Adjust details, schedule, or difficulty anytime.' : 'Set your habit name, category, frequency, preferred time, and difficulty.'}</p>
          </div>
          <div class="page-header-actions">
            <button type="button" class="btn btn-secondary" data-go="${editingId ? 'habits' : 'home'}">Cancel</button>
            <button type="button" class="btn-ghost-icon topbar-guide-btn" data-open-guide="add-habit" title="How to use Tabby" aria-label="How to use Tabby">${icon('guide')}</button>
          </div>
        </div>

        ${!editingId ? `
          <div style="margin-bottom:8px;font-size:11.5px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.05em">Starter Templates</div>
          <div class="templates-strip">
            ${Store.TEMPLATES.map((t, idx) => `
              <button type="button" class="template-chip" data-template-idx="${idx}">
                <span>${t.icon}</span>
                <span>${escapeHtml(t.name)}</span>
              </button>
            `).join('')}
          </div>
        ` : ''}

        <div class="add-layout">
          <form class="card form-grid" id="habit-form" novalidate>
            ${submitAttempted && errorCount > 0 ? `
              <div class="form-error" role="alert" style="padding:10px 12px;background:var(--danger-soft);border-radius:10px">
                Please fix ${errorCount} highlighted field${errorCount === 1 ? '' : 's'} below before saving.
              </div>
            ` : ''}

            <!-- Section 1: Core Details -->
            <div class="form-section">
              <div class="form-section-head">
                <h2 class="form-section-title">1. Core Details</h2>
                <span class="form-section-sub">Required fields marked *</span>
              </div>

              <div class="form-field">
                <div class="form-label-row">
                  <label class="form-label" for="hf-name">Habit Name <span class="req">*</span></label>
                  <span class="form-hint tabular" id="hf-name-count">${(draft.name || '').trim().length}/60</span>
                </div>
                <input type="text" id="hf-name" class="input ${fieldErrors.name ? 'is-invalid' : ''}" maxlength="60"
                  placeholder="e.g., Drink Water, Read 20 Pages, Stretch" value="${escapeHtml(draft.name)}"
                  aria-invalid="${fieldErrors.name ? 'true' : 'false'}" required />
                ${renderError('name')}
              </div>

              <div class="form-field">
                <div class="form-label-row">
                  <label class="form-label" for="hf-desc">Motivation / Description</label>
                  <span class="form-hint tabular" id="hf-desc-count">${descLen}/180</span>
                </div>
                <textarea id="hf-desc" class="textarea" maxlength="180" placeholder="Optional note on why this habit matters…">${escapeHtml(draft.description)}</textarea>
              </div>

              <div class="form-row-2">
                <div class="form-field">
                  <label class="form-label" for="hf-category">Category <span class="req">*</span></label>
                  <select id="hf-category" class="select ${fieldErrors.category ? 'is-invalid' : ''}">
                    ${Store.CATEGORIES.map(c => `
                      <option value="${c.id}" ${draft.category === c.id ? 'selected' : ''}>${c.emoji} ${escapeHtml(c.label)}</option>
                    `).join('')}
                  </select>
                  ${renderError('category')}
                </div>

                <div class="form-field">
                  <label class="form-label" for="hf-tod">Preferred Time <span class="req">*</span></label>
                  <select id="hf-tod" class="select ${fieldErrors.timeOfDay ? 'is-invalid' : ''}">
                    ${Store.TIME_OF_DAY.map(t => `
                      <option value="${t.id}" ${draft.timeOfDay === t.id ? 'selected' : ''}>${t.icon} ${t.label}</option>
                    `).join('')}
                  </select>
                  ${renderError('timeOfDay')}
                </div>
              </div>
            </div>

            <hr class="form-section-sep" />

            <!-- Section 2: Difficulty & Schedule -->
            <div class="form-section">
              <div class="form-section-head">
                <h2 class="form-section-title">2. Difficulty & Schedule</h2>
                <span class="form-section-sub">Set realistic effort and cadence</span>
              </div>

              <div class="form-field">
                <span class="form-label">Difficulty <span class="req">*</span></span>
                <div class="segmented-3 ${fieldErrors.difficulty ? 'is-invalid' : ''}" role="radiogroup" aria-label="Habit difficulty">
                  ${Store.DIFFICULTIES.map(df => `
                    <button type="button" class="segmented-card ${draft.difficulty === df.id ? 'selected' : ''}" data-difficulty="${df.id}" role="radio" aria-checked="${draft.difficulty === df.id}">
                      <div class="segmented-card-title" style="display:flex;align-items:center;gap:6px">
                        <span style="width:8px;height:8px;border-radius:50%;background:${df.color};display:inline-block"></span>
                        <span>${df.label}</span>
                      </div>
                      <div class="segmented-card-desc">${df.hint}</div>
                    </button>
                  `).join('')}
                </div>
                ${renderError('difficulty')}
              </div>

              <div class="form-row-2">
                <div class="form-field">
                  <label class="form-label" for="hf-freq">Frequency <span class="req">*</span></label>
                  <select id="hf-freq" class="select ${fieldErrors.frequency ? 'is-invalid' : ''}">
                    <option value="daily" ${draft.frequency === 'daily' ? 'selected' : ''}>Every day</option>
                    <option value="weekdays" ${draft.frequency === 'weekdays' ? 'selected' : ''}>Weekdays (Mon–Fri)</option>
                    <option value="weekends" ${draft.frequency === 'weekends' ? 'selected' : ''}>Weekends (Sat–Sun)</option>
                    <option value="custom" ${draft.frequency === 'custom' ? 'selected' : ''}>Custom days</option>
                  </select>
                  ${renderError('frequency')}
                </div>

                <div class="form-field">
                  <label class="form-label" for="hf-reminder">Reminder Time (optional)</label>
                  <input type="time" id="hf-reminder" class="input tabular" value="${escapeHtml(draft.reminderTime)}" />
                </div>
              </div>

              ${draft.frequency === 'custom' ? `
                <div class="form-field">
                  <span class="form-label">Repeat On <span class="req">*</span></span>
                  <div class="day-toggles ${fieldErrors.customDays ? 'is-invalid' : ''}">
                    ${[1, 2, 3, 4, 5, 6, 0].map(dow => `
                      <button type="button" class="day-toggle-btn ${draft.customDays.includes(dow) ? 'selected' : ''}" data-dow="${dow}">
                        ${Store.DAY_NAMES_SHORT[dow]}
                      </button>
                    `).join('')}
                  </div>
                  ${fieldErrors.customDays ? renderError('customDays') : '<span class="form-hint">Pick at least one day of the week.</span>'}
                </div>
              ` : ''}
            </div>

            <hr class="form-section-sep" />

            <!-- Section 3: Tracking Style -->
            <div class="form-section">
              <div class="form-section-head">
                <h2 class="form-section-title">3. Tracking Style</h2>
                <span class="form-section-sub">How daily progress is logged</span>
              </div>

              <div class="form-field">
                <div class="segmented-group">
                  <button type="button" class="segmented-card ${draft.type === 'check' ? 'selected' : ''}" data-type="check">
                    <div class="segmented-card-title">✓ Yes / No Check</div>
                    <div class="segmented-card-desc">Single tap daily completion</div>
                  </button>
                  <button type="button" class="segmented-card ${draft.type === 'count' ? 'selected' : ''}" data-type="count">
                    <div class="segmented-card-title">123 Measurable Target</div>
                    <div class="segmented-card-desc">Track glasses, minutes, pages, reps</div>
                  </button>
                </div>
              </div>

              ${draft.type === 'count' ? `
                <div class="form-row-3">
                  <div class="form-field">
                    <label class="form-label" for="hf-target">Daily Goal <span class="req">*</span></label>
                    <input type="number" id="hf-target" class="input tabular ${fieldErrors.target ? 'is-invalid' : ''}" min="1" max="10000" value="${escapeHtml(draft.target)}" />
                    ${renderError('target')}
                  </div>
                  <div class="form-field">
                    <label class="form-label" for="hf-unit">Unit <span class="req">*</span></label>
                    <input type="text" id="hf-unit" class="input ${fieldErrors.unit ? 'is-invalid' : ''}" maxlength="20" placeholder="glasses, min, pages" value="${escapeHtml(draft.unit)}" />
                    ${renderError('unit')}
                  </div>
                  <div class="form-field">
                    <label class="form-label" for="hf-step">Quick Step <span class="req">*</span></label>
                    <input type="number" id="hf-step" class="input tabular ${fieldErrors.step ? 'is-invalid' : ''}" min="1" max="1000" value="${escapeHtml(draft.step)}" />
                    ${renderError('step')}
                  </div>
                </div>
              ` : ''}
            </div>

            <hr class="form-section-sep" />

            <!-- Section 4: Appearance -->
            <div class="form-section">
              <div class="form-section-head">
                <h2 class="form-section-title">4. Appearance</h2>
                <span class="form-section-sub">Color & icon badge</span>
              </div>

              <div class="form-field">
                <span class="form-label">Accent Color</span>
                <div class="color-picker">
                  ${Store.PALETTE.map(hex => `
                    <button type="button" class="color-swatch ${draft.color.toLowerCase() === hex.toLowerCase() ? 'selected' : ''}"
                      data-color="${hex}" style="background:${hex}" aria-label="Select color ${hex}"></button>
                  `).join('')}
                </div>
              </div>

              <div class="form-field">
                <span class="form-label">Icon</span>
                <div class="icon-picker">
                  ${Store.ICON_OPTIONS.map(em => `
                    <button type="button" class="icon-choice ${draft.icon === em ? 'selected' : ''}" data-icon="${em}" aria-label="Select icon ${em}">${em}</button>
                  `).join('')}
                </div>
              </div>
            </div>

            <div class="form-actions">
              <button type="button" class="btn btn-secondary" data-go="${editingId ? 'habits' : 'home'}">Cancel</button>
              <button type="submit" class="btn btn-primary">${icon('check')} ${editingId ? 'Save Changes' : 'Create Habit'}</button>
            </div>
          </form>

          <!-- Live Preview Column -->
          <aside class="preview-sticky" aria-label="Live habit preview">
            <div class="card">
              <div class="card-header" style="margin-bottom:12px">
                <span class="card-title">Dashboard Preview</span>
              </div>
              <div class="habit-row" id="preview-row" style="--habit-color:${escapeHtml(draft.color)}">
                <div class="habit-check-btn checked" style="background:${escapeHtml(draft.color)};border-color:${escapeHtml(draft.color)}">${icon('check')}</div>
                <div class="habit-emoji-badge" id="pv-icon" style="background:${hexToRgba(draft.color, 0.12)}">${escapeHtml(draft.icon)}</div>
                <div class="habit-row-info">
                  <div class="habit-row-top">
                    <span class="habit-row-name" id="pv-name">${escapeHtml(draft.name.trim() || 'Your Habit Name')}</span>
                    <span class="streak-pill">🔥 1d</span>
                  </div>
                  <div class="habit-row-meta">
                    <span id="pv-meta">${draft.type === 'count' ? `0 / ${draft.target || 1} ${escapeHtml(draft.unit || 'times')}` : escapeHtml(freqLabel)}</span>
                    <span>· ${escapeHtml(diff.label)}</span>
                    ${draft.reminderTime ? `<span>· ⏰ ${escapeHtml(draft.reminderTime)}</span>` : ''}
                  </div>
                </div>
              </div>
            </div>

            <div class="card habit-card" style="--habit-color:${escapeHtml(draft.color)}">
              <div class="card-header" style="margin-bottom:0">
                <span class="card-title">Library Card Preview</span>
              </div>
              <div class="habit-card-head">
                <div class="habit-emoji-badge" style="width:42px;height:42px;font-size:20px;background:${hexToRgba(draft.color, 0.12)}">${escapeHtml(draft.icon)}</div>
                <div class="habit-card-title-wrap">
                  <h3 class="habit-card-name" id="pv-card-name">${escapeHtml(draft.name.trim() || 'Your Habit Name')}</h3>
                  <p class="habit-card-desc" id="pv-card-desc">${escapeHtml(draft.description || 'A small daily step builds lasting momentum.')}</p>
                </div>
              </div>
              <div class="habit-card-pills">
                <span class="cat-pill" style="background:${hexToRgba(cat.color, 0.12)};color:${cat.color}">${cat.emoji} ${escapeHtml(cat.label)}</span>
                <span class="meta-pill">${escapeHtml(freqLabel)}</span>
                <span class="meta-pill">${tod.icon} ${tod.label}</span>
                <span class="cat-pill" style="background:${hexToRgba(diff.color, 0.12)};color:${diff.color}">${escapeHtml(diff.label)}</span>
              </div>
            </div>

            <div class="card">
              <div class="card-header" style="margin-bottom:10px">
                <span class="card-title">Configuration Summary</span>
              </div>
              <div class="preview-summary-list">
                <div class="preview-summary-item">
                  <div class="preview-summary-lbl">Category</div>
                  <div class="preview-summary-val">${cat.emoji} ${escapeHtml(cat.label)}</div>
                </div>
                <div class="preview-summary-item">
                  <div class="preview-summary-lbl">Frequency</div>
                  <div class="preview-summary-val">${escapeHtml(freqLabel)}</div>
                </div>
                <div class="preview-summary-item">
                  <div class="preview-summary-lbl">Preferred Time</div>
                  <div class="preview-summary-val">${tod.icon} ${tod.label}</div>
                </div>
                <div class="preview-summary-item">
                  <div class="preview-summary-lbl">Difficulty</div>
                  <div class="preview-summary-val">${escapeHtml(diff.label)}</div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    `;

    bindEvents(container, app);
  }

  function clearFieldError(container, key, inputEl) {
    if (fieldErrors[key]) {
      delete fieldErrors[key];
      if (inputEl) {
        inputEl.classList.remove('is-invalid');
        inputEl.setAttribute('aria-invalid', 'false');
      }
      const errNode = container.querySelector(`#err-${key}`);
      if (errNode) errNode.remove();
    }
  }

  function bindEvents(container, app) {
    container.querySelectorAll('[data-go]').forEach(btn => {
      btn.addEventListener('click', () => {
        editingId = null;
        draft = null;
        fieldErrors = {};
        submitAttempted = false;
        app.navigate(btn.getAttribute('data-go'));
      });
    });

    container.querySelectorAll('[data-open-guide]').forEach(btn => {
      btn.addEventListener('click', () => app.openGuideModal(btn.getAttribute('data-open-guide')));
    });

    // Quick Templates
    container.querySelectorAll('[data-template-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = Store.TEMPLATES[Number(btn.getAttribute('data-template-idx'))];
        if (!t) return;
        draft = {
          ...defaultDraft(),
          ...t,
          customDays: [1, 2, 3, 4, 5]
        };
        fieldErrors = {};
        submitAttempted = false;
        render(container, app);
      });
    });

    const nameIn = container.querySelector('#hf-name');
    if (nameIn) {
      nameIn.addEventListener('input', () => {
        draft.name = nameIn.value;
        clearFieldError(container, 'name', nameIn);
        const pv1 = container.querySelector('#pv-name');
        const pv2 = container.querySelector('#pv-card-name');
        const cnt = container.querySelector('#hf-name-count');
        const display = draft.name.trim() || 'Your Habit Name';
        if (pv1) pv1.textContent = display;
        if (pv2) pv2.textContent = display;
        if (cnt) cnt.textContent = `${draft.name.trim().length}/60`;
      });
      nameIn.addEventListener('blur', () => {
        if (submitAttempted) {
          const errs = validateDraft(draft);
          if (errs.name) {
            fieldErrors.name = errs.name;
            render(container, app);
          }
        }
      });
    }

    const descIn = container.querySelector('#hf-desc');
    if (descIn) {
      descIn.addEventListener('input', () => {
        draft.description = descIn.value;
        const pv = container.querySelector('#pv-card-desc');
        const cnt = container.querySelector('#hf-desc-count');
        if (pv) pv.textContent = draft.description || 'A small daily step builds lasting momentum.';
        if (cnt) cnt.textContent = `${draft.description.length}/180`;
      });
    }

    const catSel = container.querySelector('#hf-category');
    if (catSel) {
      catSel.addEventListener('change', () => {
        draft.category = catSel.value;
        delete fieldErrors.category;
        render(container, app);
      });
    }

    const todSel = container.querySelector('#hf-tod');
    if (todSel) {
      todSel.addEventListener('change', () => {
        draft.timeOfDay = todSel.value;
        delete fieldErrors.timeOfDay;
        render(container, app);
      });
    }

    container.querySelectorAll('[data-difficulty]').forEach(btn => {
      btn.addEventListener('click', () => {
        draft.difficulty = btn.getAttribute('data-difficulty');
        delete fieldErrors.difficulty;
        render(container, app);
      });
    });

    const freqSel = container.querySelector('#hf-freq');
    if (freqSel) {
      freqSel.addEventListener('change', () => {
        draft.frequency = freqSel.value;
        delete fieldErrors.frequency;
        delete fieldErrors.customDays;
        render(container, app);
      });
    }

    const remIn = container.querySelector('#hf-reminder');
    if (remIn) {
      remIn.addEventListener('change', () => {
        draft.reminderTime = remIn.value;
        render(container, app);
      });
    }

    const targetIn = container.querySelector('#hf-target');
    if (targetIn) {
      targetIn.addEventListener('input', () => {
        draft.target = targetIn.value === '' ? '' : Number(targetIn.value);
        clearFieldError(container, 'target', targetIn);
        clearFieldError(container, 'step', container.querySelector('#hf-step'));
        const pv = container.querySelector('#pv-meta');
        if (pv) pv.textContent = `0 / ${draft.target || 1} ${draft.unit || 'times'}`;
      });
    }

    const unitIn = container.querySelector('#hf-unit');
    if (unitIn) {
      unitIn.addEventListener('input', () => {
        draft.unit = unitIn.value;
        clearFieldError(container, 'unit', unitIn);
        const pv = container.querySelector('#pv-meta');
        if (pv) pv.textContent = `0 / ${draft.target || 1} ${draft.unit || 'times'}`;
      });
    }

    const stepIn = container.querySelector('#hf-step');
    if (stepIn) {
      stepIn.addEventListener('input', () => {
        draft.step = stepIn.value === '' ? '' : Number(stepIn.value);
        clearFieldError(container, 'step', stepIn);
      });
    }

    container.querySelectorAll('[data-color]').forEach(btn => {
      btn.addEventListener('click', () => {
        draft.color = btn.getAttribute('data-color');
        render(container, app);
      });
    });

    container.querySelectorAll('[data-icon]').forEach(btn => {
      btn.addEventListener('click', () => {
        draft.icon = btn.getAttribute('data-icon');
        render(container, app);
      });
    });

    container.querySelectorAll('[data-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        draft.type = btn.getAttribute('data-type');
        delete fieldErrors.target;
        delete fieldErrors.unit;
        delete fieldErrors.step;
        render(container, app);
      });
    });

    container.querySelectorAll('[data-dow]').forEach(btn => {
      btn.addEventListener('click', () => {
        const dow = Number(btn.getAttribute('data-dow'));
        if (draft.customDays.includes(dow)) {
          draft.customDays = draft.customDays.filter(d => d !== dow);
        } else {
          draft.customDays = [...draft.customDays, dow];
        }
        delete fieldErrors.customDays;
        render(container, app);
      });
    });

    const form = container.querySelector('#habit-form');
    if (form) {
      form.addEventListener('submit', e => {
        e.preventDefault();
        submitAttempted = true;
        fieldErrors = validateDraft(draft);
        if (Object.keys(fieldErrors).length > 0) {
          render(container, app);
          const firstInvalid = container.querySelector('.is-invalid');
          if (firstInvalid && typeof firstInvalid.focus === 'function') {
            firstInvalid.focus();
          }
          return;
        }
        if (editingId) {
          const updated = Store.updateHabit(editingId, draft);
          editingId = null;
          draft = null;
          fieldErrors = {};
          submitAttempted = false;
          app.toast(`Updated "${updated.name}"`);
          app.navigate('habits');
        } else {
          const created = Store.addHabit(draft);
          draft = null;
          fieldErrors = {};
          submitAttempted = false;
          app.toast(`Added ${created.icon} "${created.name}"!`);
          app.navigate('home');
        }
      });
    }
  }

  function resetDraftForEdit(id) {
    loadForEdit(id || null);
  }

  window.TabbyPages = window.TabbyPages || {};
  window.TabbyPages['add-habit'] = { render, resetDraftForEdit };
})();
