const TERM_BY_ID = Object.fromEntries(STUDY_DATA.terms.map(t => [t.id, t]));
const AUTHOR_BY_ID = Object.fromEntries(STUDY_DATA.authors.map(a => [a.id, a]));

const UNIT_COLORS = {
  1: '#e6b16a',
  2: '#7eb29e',
  3: '#c88c5d',
  4: '#d98a7c',
  5: '#b592b8',
  6: '#6ba89b',
  7: '#9c96c4',
  8: '#d4735c',
  9: '#d8be68',
  10: '#de8e56',
  11: '#78b087',
};

function loadSaved(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch (e) {
    return fallback;
  }
}
function saveState(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {}
}

const state = {
  view: 'terms',
  tier: 'core',
  search: '',
  termSection: 'all',
  termFilter: 'all',
  selectedTermId: STUDY_DATA.terms[0].id,
  termDetailMode: 'deep',
  authorUnit: 'all',
  authorFilter: 'all',
  selectedAuthorId: STUDY_DATA.authors[0].id,
  compareA: 'a1',
  compareB: 'a3',
  mapUnit: 'all',
  mapSelectedId: 'a1',
  studySubMode: 'flashcards',
  fcDeckType: 'terms',
  fcScope: 'all',
  fcOrder: [],
  fcIndex: 0,
  fcRevealed: false,
  examDrawnIds: [],
  examSelectedIds: [],
  examRevealed: {},
  examNotes: {},
  quizScope: 'all',
  quizPromptType: 'remember',
  quizQuestion: null,
  quizSelectedId: null,
  quizStreak: 0,
  matchDeckType: 'terms',
  matchScope: 'all',
  matchPairs: [],
  matchLeftOrder: [],
  matchRightOrder: [],
  matchMatchedIds: [],
  matchSelectedLeft: null,
  matchSelectedRight: null,
  matchWrongPair: null,
  // Default false => rich Warm Cinnamon Café (matching attached reference); true => Dark Espresso Roast
  darkMode: loadSaved('gp_cafe_dark_roast', false),
  motionPaused: loadSaved('gp_cafe_motion_paused', window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches),
  noticeDismissed: false,
};

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatRichText(text) {
  let safe = esc(text);
  safe = safe.replace(/\(((?:[A-Z][a-z]+\s+)?pp?\.\s*[A-Z]?\d+(?:-[A-Z]?\d+)?(?:,\s*[A-Z]?\d+)*)\)/g, '<span class="page-cite">($1)</span>');
  safe = safe.replace(/\(from the midterm guide[^)]*\)/gi, m => `<span class="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#e6b16a]/20 text-[#f3d2a2] border border-[#e6b16a]/35">${m}</span>`);
  safe = safe.replace(/&quot;([^&]{4,}?)&quot;/g, '<span class="quote-text">&ldquo;$1&rdquo;</span>');
  return safe;
}

function applyTheme() {
  const html = document.documentElement;
  const lbl = document.getElementById('themeLabel');
  if (state.darkMode) {
    html.classList.add('dark');
    if (lbl) lbl.textContent = 'Warm Café';
  } else {
    html.classList.remove('dark');
    if (lbl) lbl.textContent = 'Dark Roast';
  }
  saveState('gp_cafe_dark_roast', state.darkMode);
}

function applyMotion() {
  const vid = document.getElementById('heroBgVideo');
  const lbl = document.getElementById('motionLabel');
  const btn = document.getElementById('motionToggleBtn');
  if (vid) {
    vid.playbackRate = 0.85;
    if (state.motionPaused) {
      vid.pause();
    } else {
      const p = vid.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }
  if (lbl) lbl.textContent = state.motionPaused ? 'Play Motion' : 'Pause Motion';
  if (btn) {
    const icon = btn.querySelector('svg, i');
    if (icon) {
      icon.outerHTML = `<i id="motionIcon" data-lucide="${state.motionPaused ? 'play' : 'pause'}" class="w-3.5 h-3.5"></i>`;
      lucide.createIcons();
    }
  }
  saveState('gp_cafe_motion_paused', state.motionPaused);
}



function getTermAuthors(term) {
  return state.tier === 'core' ? term.coreAuthors : term.widerAuthors;
}

function getAuthorTerms(author) {
  return state.tier === 'core' ? author.coreTerms : author.widerTerms;
}

function updateTierUI() {
  const coreBtn = document.getElementById('tierCoreBtn');
  const widerBtn = document.getElementById('tierWiderBtn');
  const ind = document.getElementById('tierIndicator');
  const indTxt = document.getElementById('tierIndicatorText');

  if (state.tier === 'core') {
    coreBtn.className = 'px-3 py-1 rounded-full text-[11px] font-semibold bg-[#fffaf2] text-[#382214] shadow-sm transition';
    widerBtn.className = 'px-3 py-1 rounded-full text-[11px] font-semibold text-[#eedcc7] hover:text-white transition';
    indTxt.textContent = 'Core Tier (Strict)';
    ind.innerHTML = `<span class="w-2 h-2 rounded-full bg-[#fffaf2]"></span><span>Showing <strong>Core Tier (Strict)</strong>: terms appearing directly in each author's Deep Dive Core Argument.</span>`;
  } else {
    widerBtn.className = 'px-3 py-1 rounded-full text-[11px] font-semibold bg-[#5d978a] text-white shadow-sm transition';
    coreBtn.className = 'px-3 py-1 rounded-full text-[11px] font-semibold text-[#eedcc7] hover:text-white transition';
    indTxt.textContent = 'Wider Tier';
    ind.innerHTML = `<span class="w-2 h-2 rounded-full bg-[#8ad0c0]"></span><span>Showing <strong>Wider Tier</strong>: Core Argument + Author Deep Dive, ID Term Deep Dive &amp; Quick Gist mentions.</span>`;
  }
}

function updateNavUI() {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    const active = btn.dataset.view === state.view;
    btn.className = active
      ? 'nav-btn px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition whitespace-nowrap bg-[#fffaf2] text-[#382214] shadow-sm'
      : 'nav-btn px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium flex items-center gap-1.5 transition whitespace-nowrap text-[#fff5e6]/90 hover:bg-[#fffaf2]/15';
  });
  document.querySelectorAll('.view-section').forEach(sec => {
    sec.classList.toggle('hidden', sec.id !== `view-${state.view}`);
  });
}

function termMatchesSearch(t, q) {
  if (!q) return true;
  const dd = t.deepDive || {};
  const hay = [
    t.name,
    t.officialExamName,
    t.sectionName,
    ...t.bullets,
    dd.whatItIs || '',
    dd.whyCreated || '',
    ...(dd.whyCreatedItems || []),
    dd.howAuthorsUseItIntro || '',
    ...(dd.howAuthorsUseIt || []),
    dd.evidence || '',
    dd.howChanged || '',
    dd.whyItMatters || '',
    dd.remember || '',
    ...t.widerAuthors.map(aid => AUTHOR_BY_ID[aid]?.authorName || '')
  ].join(' ').toLowerCase();
  return hay.includes(q);
}

function authorMatchesSearch(a, q) {
  if (!q) return true;
  const secText = a.sections.map(s => s.heading + ' ' + s.intro + ' ' + s.items.map(i => i.text).join(' ')).join(' ');
  const hay = [
    a.rawTitle,
    a.unitName,
    secText,
    ...a.widerTerms.map(tid => TERM_BY_ID[tid]?.name || '')
  ].join(' ').toLowerCase();
  return hay.includes(q);
}

// ==================== VIEW 1: ID TERMS ====================
function renderTermsView() {
  const q = state.search.trim().toLowerCase();
  const filtered = STUDY_DATA.terms.filter(t => {
    if (state.termSection !== 'all' && String(t.sectionNumber) !== state.termSection) return false;
    if (state.termFilter === 'institutions' && !t.isInstitution) return false;
    if (state.termFilter === 'noreading' && !t.noReading) return false;
    if (state.termFilter === 'core' && t.coreAuthors.length === 0) return false;
    return termMatchesSearch(t, q);
  });

  document.getElementById('termCountLabel').textContent = `Showing ${filtered.length} of 62 terms`;

  document.querySelectorAll('.tf-btn').forEach(btn => {
    const active = btn.dataset.tfilter === state.termFilter;
    btn.className = active
      ? 'tf-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-[#fffaf2] text-[#382214] shadow-sm transition'
      : 'tf-btn px-3 py-1.5 rounded-full text-xs font-medium bg-[#2c231e]/45 text-[#fff5e6] hover:bg-[#2c231e]/70 transition';
  });

  if (filtered.length && !filtered.some(t => t.id === state.selectedTermId)) {
    state.selectedTermId = filtered[0].id;
  }

  const listEl = document.getElementById('termsList');
  if (!filtered.length) {
    listEl.innerHTML = `<div class="p-6 text-center text-sm text-[#eedcc7] cafe-espresso rounded-2xl">No ID terms match your current search and filters.</div>`;
    document.getElementById('termDetailPanel').innerHTML = `<div class="p-8 text-center text-sm text-[#eedcc7]">Select a term to inspect its Quick Gist and linked authors.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map(t => {
    const selected = t.id === state.selectedTermId;
    const linkedCount = getTermAuthors(t).length;
    const tierBadge = t.noReading
      ? `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#b85a46] text-white">No reading</span>`
      : (state.tier === 'core'
          ? `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${linkedCount ? 'bg-[#fffaf2] text-[#382214]' : 'bg-[#2c231e]/50 text-[#eedcc7]/80'}">${linkedCount} core</span>`
          : `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${linkedCount ? 'bg-[#5d978a] text-white' : 'bg-[#2c231e]/50 text-[#eedcc7]/80'}">${linkedCount} wider</span>`);

    return `
      <div data-term-id="${t.id}" class="term-row cursor-pointer rounded-2xl p-4 transition ${selected ? 'cafe-espresso ring-2 ring-[#f3d2a2]' : 'cafe-card hover:brightness-105'}">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="serif-display font-bold text-base text-[#fffaf2]">${esc(t.name)}</span>
              ${t.isInstitution ? '<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#5d978a]/85 text-white">Institution</span>' : ''}
            </div>
            <div class="text-[11px] text-[#fff5e6]/80 mt-0.5">§${t.sectionNumber} ${esc(t.sectionName)}</div>
          </div>
          <div class="shrink-0">${tierBadge}</div>
        </div>
        <p class="text-xs text-[#fff5e6]/90 mt-2 line-clamp-1">${esc(t.bullets[0])}</p>
      </div>
    `;
  }).join('');

  renderTermDetail(TERM_BY_ID[state.selectedTermId]);
  lucide.createIcons();
}

function renderTermDeepDiveSections(t, compact = false) {
  const dd = t.deepDive || {};
  const pClass = compact ? 'text-xs sm:text-sm leading-relaxed text-[#f5eadc]' : 'text-sm sm:text-[15px] leading-relaxed text-[#f5eadc]';
  const liClass = compact ? 'text-xs sm:text-sm leading-relaxed text-[#f5eadc]' : 'text-sm leading-relaxed text-[#f5eadc]';
  let html = '';

  if (dd.whatItIs) {
    html += `
      <div class="cafe-espresso-soft rounded-2xl p-4 sm:p-5 space-y-1.5">
        <div class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2]">What It Is</div>
        <p class="${pClass}">${formatRichText(dd.whatItIs)}</p>
      </div>
    `;
  }

  if (dd.whyCreated || (dd.whyCreatedItems && dd.whyCreatedItems.length)) {
    html += `
      <div class="cafe-espresso-soft rounded-2xl p-4 sm:p-5 space-y-2">
        <div class="text-xs font-bold uppercase tracking-widest text-[#8ad0c0]">Why It Was Created</div>
        ${dd.whyCreated ? `<p class="${pClass}">${formatRichText(dd.whyCreated)}</p>` : ''}
        ${(dd.whyCreatedItems && dd.whyCreatedItems.length) ? `
          <ul class="space-y-2 pl-0.5">
            ${dd.whyCreatedItems.map(item => `
              <li class="flex items-start gap-2.5 ${liClass}">
                <span class="w-1.5 h-1.5 rounded-full bg-[#8ad0c0] mt-2 shrink-0"></span>
                <span>${formatRichText(item)}</span>
              </li>
            `).join('')}
          </ul>
        ` : ''}
      </div>
    `;
  }

  if (dd.howChanged) {
    html += `
      <div class="cafe-teal-card rounded-2xl p-4 sm:p-5 space-y-1.5">
        <div class="text-xs font-bold uppercase tracking-widest text-[#fffaf2]">How It Has Changed (21st-Century Great Powers)</div>
        <p class="${compact ? 'text-xs sm:text-sm' : 'text-sm'} leading-relaxed text-[#fffaf2]">${formatRichText(dd.howChanged)}</p>
      </div>
    `;
  }

  if (dd.howAuthorsUseItIntro || (dd.howAuthorsUseIt && dd.howAuthorsUseIt.length)) {
    html += `
      <div class="space-y-2.5">
        <div class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2]">${t.noReading ? 'Closest Reading Links (No Reading Names This Term)' : 'How Authors Use It'}</div>
        ${dd.howAuthorsUseItIntro ? `<p class="text-xs sm:text-sm leading-relaxed text-[#f3d2a2] bg-[#b85a46]/20 border border-[#d98a7c]/30 rounded-xl px-3.5 py-2.5">${formatRichText(dd.howAuthorsUseItIntro)}</p>` : ''}
        ${(dd.howAuthorsUseIt && dd.howAuthorsUseIt.length) ? `
          <ul class="space-y-2">
            ${dd.howAuthorsUseIt.map(item => `
              <li class="flex items-start gap-2.5 ${liClass} cafe-espresso-soft p-3.5 rounded-2xl">
                <span class="w-1.5 h-1.5 rounded-full bg-[#e6b16a] mt-2 shrink-0"></span>
                <span>${formatRichText(item)}</span>
              </li>
            `).join('')}
          </ul>
        ` : ''}
      </div>
    `;
  }

  if (dd.evidence) {
    html += `
      <div class="cafe-espresso-soft rounded-2xl p-4 sm:p-5 space-y-1.5">
        <div class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2]">Evidence</div>
        <p class="${pClass}">${formatRichText(dd.evidence)}</p>
      </div>
    `;
  }

  if (dd.whyItMatters) {
    html += `
      <div class="cafe-espresso-soft rounded-2xl p-4 sm:p-5 space-y-1.5 border-l-4 border-[#e6b16a]">
        <div class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2]">Why It Matters</div>
        <p class="${pClass}">${formatRichText(dd.whyItMatters)}</p>
      </div>
    `;
  }

  return html;
}

function renderTermDetail(t) {
  const panel = document.getElementById('termDetailPanel');
  if (!t) return;

  const coreIds = t.coreAuthors;
  const widerOnlyIds = t.widerAuthors.filter(id => !coreIds.includes(id));
  const dd = t.deepDive || {};
  const mode = state.termDetailMode;

  const renderAuthorChip = (aid, isCore) => {
    const a = AUTHOR_BY_ID[aid];
    if (!a) return '';
    return `
      <button type="button" data-jump-author="${a.id}" class="jump-author-btn text-left p-3.5 rounded-2xl transition group ${isCore ? 'bg-[#b48a5d]/25 hover:bg-[#b48a5d]/40 border border-[#e6b16a]/35' : 'bg-[#5d978a]/20 hover:bg-[#5d978a]/35 border border-[#7eb8aa]/35'}">
        <div class="flex items-center justify-between gap-2">
          <span class="serif-display text-sm font-bold text-[#fffaf2] group-hover:underline">${esc(a.authorName)}</span>
          <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full ${isCore ? 'bg-[#fffaf2] text-[#382214]' : 'bg-[#5d978a] text-white'}">${isCore ? 'Core' : 'Wider'}</span>
        </div>
        <div class="text-[11px] italic text-[#eedcc7] truncate mt-0.5">${esc(a.workTitle)}</div>
        <div class="text-xs text-[#d7bfa4] mt-1.5 line-clamp-2">${esc(a.remember)}</div>
      </button>
    `;
  };

  const quickGistBlock = `
    <div>
      <div class="flex items-center justify-between mb-2.5">
        <h3 class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2]">Quick Gist (3 Bullets)</h3>
        ${t.checkLectureNotes ? '<span class="text-[11px] text-[#f3d2a2] font-medium">Check lecture notes</span>' : ''}
      </div>
      <ul class="space-y-2.5">
        ${t.bullets.map(b => `
          <li class="flex items-start gap-3 text-sm leading-relaxed text-[#fffaf2] cafe-espresso-soft p-3.5 rounded-2xl">
            <span class="w-2 h-2 rounded-full bg-[#e6b16a] mt-2 shrink-0"></span>
            <span>${formatRichText(b)}</span>
          </li>
        `).join('')}
      </ul>
    </div>
  `;

  panel.innerHTML = `
    <div class="space-y-5">
      <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#fffaf2]/12">
        <div>
          <div class="flex items-center gap-2 flex-wrap mb-1.5">
            <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#fffaf2]/12 text-[#eedcc7]">Section ${t.sectionNumber}: ${esc(t.sectionName)}</span>
            ${t.isInstitution ? '<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#5d978a] text-white">Institution · 3-Part Exam Rule</span>' : ''}
            ${t.noReading ? '<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#b85a46] text-white">Named by no reading</span>' : ''}
          </div>
          <h2 class="serif-display text-2xl sm:text-3xl font-bold text-[#fffaf2]">${esc(t.name)}</h2>
          ${t.officialExamName !== t.name ? `<div class="text-xs text-[#d7bfa4] mt-1">Exam list title: <span class="font-medium text-[#fffaf2]">${esc(t.officialExamName)}</span></div>` : ''}
        </div>

      </div>

      ${dd.remember ? `
        <div class="cafe-card rounded-2xl p-4">
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#fff5e6]/85 mb-1">Remember</div>
          <p class="serif-display text-base font-bold text-[#fffaf2]">${formatRichText(dd.remember)}</p>
        </div>
      ` : ''}

      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="inline-flex items-center bg-[#1c1410]/80 p-1 rounded-full border border-[#fffaf2]/15">
          <button type="button" data-term-mode="deep" class="term-mode-btn px-3.5 py-1 rounded-full text-xs font-semibold transition ${mode === 'deep' ? 'bg-[#fffaf2] text-[#382214] shadow-sm' : 'text-[#eedcc7] hover:text-white'}">ID Term Deep Dive</button>
          <button type="button" data-term-mode="quick" class="term-mode-btn px-3.5 py-1 rounded-full text-xs font-semibold transition ${mode === 'quick' ? 'bg-[#fffaf2] text-[#382214] shadow-sm' : 'text-[#eedcc7] hover:text-white'}">Quick Gist (3 Bullets)</button>
          <button type="button" data-term-mode="both" class="term-mode-btn px-3.5 py-1 rounded-full text-xs font-semibold transition ${mode === 'both' ? 'bg-[#fffaf2] text-[#382214] shadow-sm' : 'text-[#eedcc7] hover:text-white'}">Show Both</button>
        </div>
        <span class="text-[11px] text-[#d7bfa4]">Quotes &amp; page numbers verbatim</span>
      </div>

      ${mode === 'quick' ? quickGistBlock : ''}
      ${mode === 'deep' ? `<div class="space-y-4">${renderTermDeepDiveSections(t)}</div>` : ''}
      ${mode === 'both' ? `${quickGistBlock}<div class="space-y-4 pt-2 border-t border-[#fffaf2]/10">${renderTermDeepDiveSections(t)}</div>` : ''}

      <div class="rounded-2xl p-4 text-xs leading-relaxed ${t.isInstitution ? 'cafe-teal-card text-[#fffaf2]' : 'cafe-espresso-soft text-[#eedcc7]'}">
        <div class="serif-display font-bold text-sm mb-1 text-[#fffaf2]">${t.isInstitution ? 'Institution Exam Prompt (3 Parts)' : 'Standard Exam Prompt (2 Parts)'}</div>
        <p>${t.isInstitution ? esc(STUDY_DATA.examInfo.institutionRubric) : esc(STUDY_DATA.examInfo.standardRubric.join(' '))}</p>
      </div>

      <div class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2]">Linked Authors &amp; Readings</h3>
          <div class="flex items-center gap-1.5">
            <button type="button" class="inline-tier-btn px-3 py-1 rounded-full text-[11px] font-semibold ${state.tier === 'core' ? 'bg-[#fffaf2] text-[#382214]' : 'bg-[#fffaf2]/10 text-[#eedcc7]'}" data-set-tier="core">Core (${coreIds.length})</button>
            <button type="button" class="inline-tier-btn px-3 py-1 rounded-full text-[11px] font-semibold ${state.tier === 'wider' ? 'bg-[#5d978a] text-white' : 'bg-[#fffaf2]/10 text-[#eedcc7]'}" data-set-tier="wider">Wider (${t.widerAuthors.length})</button>
          </div>
        </div>

        ${t.noReading ? `
          <div class="rounded-2xl bg-[#b85a46]/25 border border-[#d98a7c]/35 p-4 text-xs text-[#fff5e6] leading-relaxed">
            <strong>Named by no course reading.</strong> ${esc(t.name)} does not appear in any reading in <em>Author Deep Dive</em> or <em>ID Term Deep Dive</em>. Rely on your lecture notes and the closest links above.
          </div>
        ` : `
          ${coreIds.length ? `
            <div>
              <div class="text-[11px] font-semibold text-[#f3d2a2] mb-2">Core Tier — appears directly in Core Argument (${coreIds.length})</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${coreIds.map(id => renderAuthorChip(id, true)).join('')}</div>
            </div>
          ` : `
            <div class="text-xs text-[#eedcc7] cafe-espresso-soft rounded-2xl p-3.5">
              No author names <strong>${esc(t.name)}</strong> directly in their Deep Dive <em>Core argument</em>.
              ${t.widerAuthors.length ? `<button type="button" data-set-tier="wider" class="inline-tier-btn ml-1 text-[#8ad0c0] font-semibold hover:underline">Show ${t.widerAuthors.length} Wider Tier reading(s) →</button>` : ''}
            </div>
          `}

          ${state.tier === 'wider' && widerOnlyIds.length ? `
            <div class="pt-1">
              <div class="text-[11px] font-semibold text-[#8ad0c0] mb-2">Wider Tier — Deep Dive &amp; Quick Gist mentions (+${widerOnlyIds.length})</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${widerOnlyIds.map(id => renderAuthorChip(id, false)).join('')}</div>
            </div>
          ` : ''}
        `}
      </div>
    </div>
  `;
}

// ==================== VIEW 2: AUTHORS ====================
function renderAuthorsView() {
  const q = state.search.trim().toLowerCase();
  const filtered = STUDY_DATA.authors.filter(a => {
    if (state.authorUnit !== 'all' && String(a.unitNumber) !== state.authorUnit) return false;
    if (state.authorFilter === 'midterm' && !a.isMidtermGuide) return false;
    if (state.authorFilter === 'pages' && !a.hasPageCitations) return false;
    return authorMatchesSearch(a, q);
  });

  document.getElementById('authorCountLabel').textContent = `Showing ${filtered.length} of 50 authors`;

  document.querySelectorAll('.af-btn').forEach(btn => {
    const active = btn.dataset.afilter === state.authorFilter;
    btn.className = active
      ? 'af-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-[#fffaf2] text-[#382214] shadow-sm transition'
      : 'af-btn px-3 py-1.5 rounded-full text-xs font-medium bg-[#2c231e]/45 text-[#fff5e6] hover:bg-[#2c231e]/70 transition';
  });

  if (filtered.length && !filtered.some(a => a.id === state.selectedAuthorId)) {
    state.selectedAuthorId = filtered[0].id;
  }

  const listEl = document.getElementById('authorsList');
  if (!filtered.length) {
    listEl.innerHTML = `<div class="p-6 text-center text-sm text-[#eedcc7] cafe-espresso rounded-2xl">No authors match your current search and filters.</div>`;
    document.getElementById('authorDetailPanel').innerHTML = `<div class="p-8 text-center text-sm text-[#eedcc7]">Select an author to read their full Deep Dive.</div>`;
    return;
  }

  listEl.innerHTML = filtered.map(a => {
    const selected = a.id === state.selectedAuthorId;
    const termCount = getAuthorTerms(a).length;
    const unitColor = UNIT_COLORS[a.unitNumber] || '#e6b16a';
    return `
      <div data-author-id="${a.id}" class="author-row cursor-pointer rounded-2xl p-4 transition ${selected ? 'cafe-espresso ring-2 ring-[#f3d2a2]' : 'cafe-card hover:brightness-105'}">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${unitColor}"></span>
              <span class="serif-display font-bold text-base text-[#fffaf2]">${esc(a.authorName)}</span>
            </div>
            <div class="text-xs italic text-[#fff5e6]/85 truncate mt-0.5">${esc(a.workTitle)}</div>
          </div>
          <div class="shrink-0 flex flex-col items-end gap-1">
            ${a.isMidtermGuide
              ? '<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#fffaf2] text-[#382214]">Midterm · no pp.</span>'
              : (a.hasPageCitations
                  ? `<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#2c231e]/60 text-[#f3d2a2]">${a.pageCitations.length} cites</span>`
                  : '<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#2c231e]/50 text-[#eedcc7]">Primary doc</span>')}
            <span class="text-[10px] text-[#fff5e6]/80">${termCount} ${state.tier} IDs</span>
          </div>
        </div>
        <p class="text-[11px] text-[#fff5e6]/85 mt-2 line-clamp-1">${esc(a.remember)}</p>
      </div>
    `;
  }).join('');

  renderAuthorDetail(AUTHOR_BY_ID[state.selectedAuthorId]);
  lucide.createIcons();
}

function renderAuthorDetail(a) {
  const panel = document.getElementById('authorDetailPanel');
  if (!a) return;
  const unitColor = UNIT_COLORS[a.unitNumber] || '#e6b16a';
  const coreTermIds = a.coreTerms;
  const widerOnlyTermIds = a.widerTerms.filter(id => !coreTermIds.includes(id));

  const renderTermPill = (tid, isCore) => {
    const t = TERM_BY_ID[tid];
    if (!t) return '';
    return `<button type="button" data-jump-term="${t.id}" class="jump-term-id-btn px-3 py-1 rounded-full text-xs font-semibold transition ${isCore ? 'bg-[#fffaf2] text-[#382214] hover:bg-[#f3e3cd]' : 'bg-[#5d978a]/85 text-white hover:bg-[#5d978a]'}">${esc(t.name)} <span class="opacity-70 text-[10px]">${isCore ? 'Core' : 'Wider'}</span></button>`;
  };

  const bodySections = a.sections.filter(s => {
    const h = s.heading.toLowerCase();
    return h !== 'core argument' && h !== 'remember';
  });

  panel.innerHTML = `
    <div class="space-y-6">
      <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#fffaf2]/12">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 flex-wrap mb-2">
            <span class="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#fffaf2]/12 text-[#eedcc7]">
              <span class="w-2 h-2 rounded-full" style="background:${unitColor}"></span>
              Unit ${a.unitNumber}: ${esc(a.unitName)}
            </span>
            ${a.isMidtermGuide
              ? '<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#e6b16a]/20 text-[#f3d2a2] border border-[#e6b16a]/35">From the midterm guide — no page numbers</span>'
              : (a.hasPageCitations
                  ? `<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#5d978a]/30 text-[#b7e2d8] border border-[#5d978a]/40">${a.pageCitations.length} exact page citations</span>`
                  : '<span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#fffaf2]/12 text-[#eedcc7]">Primary document (articles/points)</span>')}
          </div>
          <h2 class="serif-display text-2xl sm:text-3xl font-bold text-[#fffaf2]">${esc(a.authorName)}</h2>
          ${a.workTitle && a.workTitle !== 'Primary Document' ? `<div class="text-sm italic text-[#eedcc7] mt-1">${esc(a.workTitle)}</div>` : ''}
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" data-compare-author="${a.id}" class="compare-from-detail-btn btn-ghost-cafe px-3.5 py-1.5 rounded-full text-xs font-semibold">Compare</button>

        </div>
      </div>

      ${a.remember ? `
        <div class="cafe-card rounded-2xl p-4">
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#fff5e6]/85 mb-1">Remember</div>
          <p class="serif-display text-base font-bold text-[#fffaf2]">${formatRichText(a.remember)}</p>
        </div>
      ` : ''}

      <div class="cafe-espresso-soft rounded-2xl p-5">
        <div class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2] mb-2">Core Argument</div>
        <p class="text-sm sm:text-[15px] leading-relaxed text-[#fffaf2]">${formatRichText(a.coreArgument)}</p>
      </div>

      <div class="space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2]">Linked ID Terms</h3>
          <div class="flex items-center gap-1.5">
            <button type="button" class="inline-tier-btn px-3 py-1 rounded-full text-[11px] font-semibold ${state.tier === 'core' ? 'bg-[#fffaf2] text-[#382214]' : 'bg-[#fffaf2]/10 text-[#eedcc7]'}" data-set-tier="core">Core (${coreTermIds.length})</button>
            <button type="button" class="inline-tier-btn px-3 py-1 rounded-full text-[11px] font-semibold ${state.tier === 'wider' ? 'bg-[#5d978a] text-white' : 'bg-[#fffaf2]/10 text-[#eedcc7]'}" data-set-tier="wider">Wider (${a.widerTerms.length})</button>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          ${coreTermIds.map(tid => renderTermPill(tid, true)).join('')}
          ${state.tier === 'wider' ? widerOnlyTermIds.map(tid => renderTermPill(tid, false)).join('') : ''}
          ${(state.tier === 'core' && !coreTermIds.length) ? `<span class="text-xs text-[#d7bfa4]">No exact ID term in Core Argument. ${a.widerTerms.length ? `<button type="button" data-set-tier="wider" class="inline-tier-btn text-[#8ad0c0] font-semibold hover:underline">Show ${a.widerTerms.length} Wider Tier term(s) →</button>` : ''}</span>` : ''}
        </div>
      </div>

      ${a.connectedAuthors.length ? `
        <div class="space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2]">Debates &amp; Connections in Course</h3>
          <div class="flex flex-wrap gap-1.5">
            ${a.connectedAuthors.map(cid => {
              const ca = AUTHOR_BY_ID[cid];
              return ca ? `<button type="button" data-jump-author="${ca.id}" class="jump-author-btn btn-ghost-cafe px-3 py-1 rounded-full text-xs font-medium">${esc(ca.authorName)} <span class="text-[10px] opacity-70">U${ca.unitNumber}</span></button>` : '';
            }).join('')}
          </div>
        </div>
      ` : ''}

      <div class="space-y-5 pt-3 border-t border-[#fffaf2]/12">
        ${bodySections.map(sec => `
          <div class="space-y-2">
            <h3 class="serif-display text-base font-bold text-[#f3d2a2]">${esc(sec.heading)}</h3>
            ${sec.intro ? `<p class="text-sm leading-relaxed text-[#f5eadc]">${formatRichText(sec.intro)}</p>` : ''}
            ${sec.items.length ? `
              <ul class="space-y-2 pl-1">
                ${sec.items.map(it => `
                  <li class="flex items-start gap-2.5 text-sm leading-relaxed text-[#f5eadc] ${it.level === 2 ? 'ml-5' : ''}">
                    ${it.is_numbered
                      ? `<span class="text-[#f3d2a2] font-semibold shrink-0"></span>`
                      : `<span class="w-1.5 h-1.5 rounded-full bg-[#e6b16a] mt-2 shrink-0"></span>`}
                    <span>${formatRichText(it.text)}</span>
                  </li>
                `).join('')}
              </ul>
            ` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ==================== VIEW 3: COMPARE ====================
function renderCompareView() {
  const a = AUTHOR_BY_ID[state.compareA];
  const b = AUTHOR_BY_ID[state.compareB];
  if (!a || !b) return;

  document.getElementById('compareSelectA').value = state.compareA;
  document.getElementById('compareSelectB').value = state.compareB;

  const termsA = new Set(getAuthorTerms(a));
  const termsB = new Set(getAuthorTerms(b));
  const shared = [...termsA].filter(id => termsB.has(id));
  const directlyDebate = a.connectedAuthors.includes(b.id) || b.connectedAuthors.includes(a.id);

  document.getElementById('compareSharedBar').innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2 flex-wrap">
        <span class="text-xs font-bold uppercase tracking-wider text-[#fffaf2]">Shared ${state.tier === 'core' ? 'Core' : 'Wider'} ID Terms (${shared.length}):</span>
        ${shared.length
          ? shared.map(tid => `<button type="button" data-jump-term="${tid}" class="jump-term-id-btn btn-cream px-3 py-1 rounded-full text-xs">${esc(TERM_BY_ID[tid].name)}</button>`).join('')
          : '<span class="text-xs text-[#fff5e6]/90">None in this tier (try toggling Wider Tier).</span>'}
      </div>
      ${directlyDebate ? '<span class="text-xs font-semibold px-3 py-1 rounded-full bg-[#2c231e]/60 text-[#f3d2a2]">Directly linked in Deep Dive debates</span>' : ''}
    </div>
  `;

  const renderCol = (auth, otherSet) => {
    const myTerms = getAuthorTerms(auth);
    return `
      <div class="cafe-espresso rounded-3xl p-6 space-y-4">
        <div class="flex items-start justify-between gap-2 pb-3 border-b border-[#fffaf2]/12">
          <div>
            <div class="text-[11px] font-semibold text-[#d7bfa4]">Unit ${auth.unitNumber}: ${esc(auth.unitName)}</div>
            <h3 class="serif-display text-xl font-bold text-[#fffaf2]">${esc(auth.authorName)}</h3>
            <div class="text-xs italic text-[#eedcc7]">${esc(auth.workTitle)}</div>
          </div>
          <button type="button" data-jump-author="${auth.id}" class="jump-author-btn text-xs font-semibold text-[#f3d2a2] hover:underline shrink-0">Full Deep Dive →</button>
        </div>
        <div class="cafe-card rounded-2xl p-3.5">
          <div class="text-[10px] font-bold uppercase tracking-widest text-[#fff5e6]/85 mb-0.5">Remember</div>
          <div class="serif-display text-sm font-bold text-[#fffaf2]">${formatRichText(auth.remember)}</div>
        </div>
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2] mb-1.5">Core Argument</div>
          <p class="text-xs sm:text-sm leading-relaxed text-[#f5eadc]">${formatRichText(auth.coreArgument)}</p>
        </div>
        ${auth.whoArguesWith ? `
          <div>
            <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2] mb-1">Who They Argue With</div>
            <p class="text-xs leading-relaxed text-[#eedcc7]">${formatRichText(auth.whoArguesWith)}</p>
          </div>
        ` : ''}
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2] mb-1.5">Citations</div>
          ${auth.isMidtermGuide
            ? '<span class="text-xs font-semibold text-[#f3d2a2]">From the midterm guide — no page numbers</span>'
            : (auth.hasPageCitations
                ? `<div class="flex flex-wrap gap-1">${auth.pageCitations.slice(0, 12).map(p => `<span class="page-cite">${esc(p)}</span>`).join('')}${auth.pageCitations.length > 12 ? `<span class="text-[11px] text-[#d7bfa4]">+${auth.pageCitations.length - 12} more</span>` : ''}</div>`
                : '<span class="text-xs text-[#d7bfa4]">Primary document (articles/points)</span>')}
        </div>
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2] mb-1.5">${state.tier === 'core' ? 'Core' : 'Wider'} ID Terms (${myTerms.length})</div>
          <div class="flex flex-wrap gap-1.5">
            ${myTerms.length ? myTerms.map(tid => {
              const isShared = otherSet.has(tid);
              return `<button type="button" data-jump-term="${tid}" class="jump-term-id-btn px-2.5 py-1 rounded-full text-[11px] font-semibold ${isShared ? 'bg-[#fffaf2] text-[#382214]' : 'bg-[#fffaf2]/12 text-[#eedcc7] hover:bg-[#fffaf2]/20'}">${esc(TERM_BY_ID[tid].name)}</button>`;
            }).join('') : '<span class="text-xs text-[#d7bfa4]">None in this tier.</span>'}
          </div>
        </div>
      </div>
    `;
  };

  document.getElementById('compareGrid').innerHTML = renderCol(a, termsB) + renderCol(b, termsA);
}

// ==================== VIEW 4: DEBATE MAP (D3) ====================
let mapSimulation = null;
function renderDebateMap() {
  const container = document.getElementById('debateGraphContainer');
  const rect = container.getBoundingClientRect();
  const width = Math.max(rect.width || 700, 320);
  const height = 560;

  document.getElementById('mapLegend').innerHTML = STUDY_DATA.units.map(u => `
    <button type="button" data-map-unit="${u.number}" class="map-legend-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full transition ${state.mapUnit === String(u.number) ? 'bg-[#fffaf2] text-[#382214] font-bold shadow-sm' : 'bg-[#2c231e]/55 text-[#fff5e6] hover:bg-[#2c231e]/80'}">
      <span class="w-2 h-2 rounded-full" style="background:${UNIT_COLORS[u.number]}"></span>
      <span>U${u.number}: ${esc(u.name)}</span>
    </button>
  `).join('');

  container.innerHTML = '';
  if (mapSimulation) mapSimulation.stop();

  const nodes = STUDY_DATA.authors.map(a => ({
    id: a.id,
    label: a.authorName.length > 18 ? a.authorName.split(',')[0].split(' and ')[0] : a.authorName,
    fullName: a.authorName,
    unit: a.unitNumber,
    degree: a.connectedAuthors.length
  }));
  const links = STUDY_DATA.debateEdges.map(e => ({ source: e.source, target: e.target }));

  const svg = d3.select(container).append('svg')
    .attr('viewBox', [0, 0, width, height]);

  const g = svg.append('g');
  svg.call(d3.zoom().scaleExtent([0.45, 3]).on('zoom', e => g.attr('transform', e.transform)));

  const link = g.append('g')
    .selectAll('line')
    .data(links)
    .join('line')
    .attr('stroke', '#8c6f58')
    .attr('stroke-opacity', 0.55)
    .attr('stroke-width', 1.3);

  const node = g.append('g')
    .selectAll('g')
    .data(nodes)
    .join('g')
    .style('cursor', 'pointer')
    .call(d3.drag()
      .on('start', (event, d) => {
        if (!event.active) mapSimulation.alphaTarget(0.3).restart();
        d.fx = d.x; d.fy = d.y;
      })
      .on('drag', (event, d) => { d.fx = event.x; d.fy = event.y; })
      .on('end', (event, d) => {
        if (!event.active) mapSimulation.alphaTarget(0);
        d.fx = null; d.fy = null;
      }));

  node.append('circle')
    .attr('r', d => 6.5 + Math.min(d.degree * 1.4, 9))
    .attr('fill', d => UNIT_COLORS[d.unit] || '#e6b16a')
    .attr('stroke', d => d.id === state.mapSelectedId ? '#fffaf2' : '#2c231e')
    .attr('stroke-width', d => d.id === state.mapSelectedId ? 3 : 1.5);

  node.append('text')
    .text(d => d.label)
    .attr('x', d => 10 + Math.min(d.degree * 1.2, 8))
    .attr('y', 3.5)
    .attr('font-size', '10.5px')
    .attr('font-weight', '600')
    .attr('fill', '#fff5e6')
    .style('pointer-events', 'none');

  function applyMapHighlights(focusId) {
    const activeUnit = state.mapUnit;
    const neighbors = new Set();
    if (focusId) {
      neighbors.add(focusId);
      (AUTHOR_BY_ID[focusId]?.connectedAuthors || []).forEach(cid => neighbors.add(cid));
    }
    node.attr('opacity', d => {
      if (focusId) return neighbors.has(d.id) ? 1 : 0.18;
      if (activeUnit !== 'all') return String(d.unit) === activeUnit ? 1 : 0.18;
      return 1;
    });
    link.attr('stroke-opacity', l => {
      const sId = typeof l.source === 'object' ? l.source.id : l.source;
      const tId = typeof l.target === 'object' ? l.target.id : l.target;
      if (focusId) return (sId === focusId || tId === focusId) ? 0.95 : 0.08;
      if (activeUnit !== 'all') {
        return (String(AUTHOR_BY_ID[sId].unitNumber) === activeUnit || String(AUTHOR_BY_ID[tId].unitNumber) === activeUnit) ? 0.8 : 0.08;
      }
      return 0.5;
    }).attr('stroke', l => {
      const sId = typeof l.source === 'object' ? l.source.id : l.source;
      const tId = typeof l.target === 'object' ? l.target.id : l.target;
      if (focusId && (sId === focusId || tId === focusId)) return '#f3d2a2';
      return '#8c6f58';
    });
  }

  node.on('mouseenter', (_, d) => applyMapHighlights(d.id))
      .on('mouseleave', () => applyMapHighlights(null))
      .on('click', (_, d) => {
        state.mapSelectedId = d.id;
        node.select('circle')
          .attr('stroke', n => n.id === state.mapSelectedId ? '#fffaf2' : '#2c231e')
          .attr('stroke-width', n => n.id === state.mapSelectedId ? 3 : 1.5);
        renderMapInspector(AUTHOR_BY_ID[d.id]);
      });

  mapSimulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(d => d.id).distance(68))
    .force('charge', d3.forceManyBody().strength(-170))
    .force('center', d3.forceCenter(width / 2, height / 2))
    .force('collision', d3.forceCollide().radius(24))
    .on('tick', () => {
      link
        .attr('x1', d => d.source.x).attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x).attr('y2', d => d.target.y);
      node.attr('transform', d => `translate(${d.x},${d.y})`);
    });

  applyMapHighlights(null);
  renderMapInspector(AUTHOR_BY_ID[state.mapSelectedId]);
}

function renderMapInspector(a) {
  const el = document.getElementById('mapInspector');
  if (!a) return;
  el.innerHTML = `
    <div class="space-y-4">
      <div>
        <div class="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#fffaf2]/12 text-[#eedcc7] mb-1.5">
          <span class="w-2 h-2 rounded-full" style="background:${UNIT_COLORS[a.unitNumber]}"></span>
          Unit ${a.unitNumber}: ${esc(a.unitName)}
        </div>
        <h3 class="serif-display text-xl font-bold text-[#fffaf2]">${esc(a.authorName)}</h3>
        <div class="text-xs italic text-[#eedcc7]">${esc(a.workTitle)}</div>
      </div>
      <div class="cafe-card rounded-2xl p-3.5">
        <div class="text-[10px] font-bold uppercase tracking-widest text-[#fff5e6]/85 mb-0.5">Remember</div>
        <div class="serif-display text-sm font-bold text-[#fffaf2]">${formatRichText(a.remember)}</div>
      </div>
      <div>
        <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2] mb-1">Core Argument</div>
        <p class="text-xs leading-relaxed text-[#f5eadc]">${formatRichText(a.coreArgument)}</p>
      </div>
      ${a.whoArguesWith ? `
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2] mb-1">Who They Argue With</div>
          <p class="text-xs leading-relaxed text-[#eedcc7]">${formatRichText(a.whoArguesWith)}</p>
        </div>
      ` : ''}
      <div>
        <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2] mb-1.5">Connected Authors (${a.connectedAuthors.length})</div>
        <div class="flex flex-wrap gap-1.5">
          ${a.connectedAuthors.map(cid => {
            const ca = AUTHOR_BY_ID[cid];
            return ca ? `<button type="button" data-map-focus="${ca.id}" class="map-focus-btn btn-ghost-cafe px-2.5 py-1 rounded-full text-xs font-medium">${esc(ca.authorName)}</button>` : '';
          }).join('')}
        </div>
      </div>
      <div class="pt-2 flex gap-2">
        <button type="button" data-jump-author="${a.id}" class="jump-author-btn btn-cream flex-1 px-4 py-2 rounded-full text-xs">Open Full Deep Dive</button>
        <button type="button" data-compare-author="${a.id}" class="compare-from-detail-btn btn-ghost-cafe px-4 py-2 rounded-full text-xs font-semibold">Compare</button>
      </div>
    </div>
  `;
}

// ==================== VIEW 5: STUDY MODE ====================
function buildFlashcardDeck() {
  let pool = [];
  if (state.fcDeckType === 'terms') {
    pool = STUDY_DATA.terms.filter(t => {

      if (state.fcScope === 'institutions') return t.isInstitution;
      if (state.fcScope.startsWith('sec:')) return String(t.sectionNumber) === state.fcScope.slice(4);
      return true;
    }).map(t => t.id);
  } else {
    pool = STUDY_DATA.authors.filter(a => {

      if (state.fcScope === 'midterm') return a.isMidtermGuide;
      if (state.fcScope.startsWith('unit:')) return String(a.unitNumber) === state.fcScope.slice(5);
      return true;
    }).map(a => a.id);
  }
  state.fcOrder = pool;
  state.fcIndex = 0;
  state.fcRevealed = false;
}

function renderStudyView() {
  if (state.studySubMode !== 'barista') stopBlitzTimer();

  document.querySelectorAll('.study-mode-btn').forEach(btn => {
    const active = btn.dataset.studyMode === state.studySubMode;
    btn.className = active
      ? 'study-mode-btn px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#fffaf2] text-[#382214] shadow-sm transition'
      : 'study-mode-btn px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#2c231e]/55 text-[#eedcc7] hover:text-white hover:bg-[#2c231e]/80 transition';
  });

  const extraModes = new Set(['escalator', 'instblitz', 'connections', 'jeopardy', 'sixdegrees', 'hangman', 'barista']);
  const isExtra = extraModes.has(state.studySubMode);

  document.getElementById('studyFlashcardsPane').classList.toggle('hidden', state.studySubMode !== 'flashcards');
  document.getElementById('studyExamPane').classList.toggle('hidden', state.studySubMode !== 'exam');
  document.getElementById('studyQuizPane').classList.toggle('hidden', state.studySubMode !== 'quiz');
  document.getElementById('studyMatchPane').classList.toggle('hidden', state.studySubMode !== 'match');
  document.getElementById('studyExtraGameHost').classList.toggle('hidden', !isExtra);

  const subControls = document.getElementById('studySubControls');
  if (state.studySubMode === 'flashcards') {
    const scopeOpts = state.fcDeckType === 'terms'
      ? [
          ['all', 'All 62 Terms'],
          ['institutions', 'Institutions Only (12)'],
          ...STUDY_DATA.termSections.map(s => [`sec:${s.number}`, `§${s.number} ${s.name}`])
        ]
      : [
          ['all', 'All 50 Authors'],
          ['midterm', 'Midterm Guide Only (13)'],
          ...STUDY_DATA.units.map(u => [`unit:${u.number}`, `Unit ${u.number}: ${u.name}`])
        ];

    subControls.innerHTML = `
      <select id="fcDeckTypeSelect" class="cafe-select text-xs font-semibold rounded-full px-3.5 py-1.5">
        <option value="terms" ${state.fcDeckType === 'terms' ? 'selected' : ''}>Deck: ID Terms (62)</option>
        <option value="authors" ${state.fcDeckType === 'authors' ? 'selected' : ''}>Deck: Authors (50)</option>
      </select>
      <select id="fcScopeSelect" class="cafe-select text-xs font-medium rounded-full px-3.5 py-1.5">
        ${scopeOpts.map(([val, lbl]) => `<option value="${val}" ${state.fcScope === val ? 'selected' : ''}>${esc(lbl)}</option>`).join('')}
      </select>
    `;
    renderFlashcard();
  } else if (state.studySubMode === 'exam') {
    subControls.innerHTML = `<span class="text-xs text-[#fff5e6]/90 font-medium">Official 12-choose-8 exam format</span>`;
    if (!state.examDrawnIds.length) drawExamTerms();
    renderExamSimulator();
  } else if (state.studySubMode === 'quiz') {
    const unitOpts = [
      ['all', 'All 11 Units (50 Authors)'],
      ...STUDY_DATA.units.map(u => [`unit:${u.number}`, `Unit ${u.number}: ${u.name}`])
    ];
    subControls.innerHTML = `
      <select id="quizPromptTypeSelect" class="cafe-select text-xs font-semibold rounded-full px-3.5 py-1.5">
        <option value="remember" ${state.quizPromptType === 'remember' ? 'selected' : ''}>Clue: Remember Line</option>
        <option value="core" ${state.quizPromptType === 'core' ? 'selected' : ''}>Clue: Core Argument</option>
      </select>
      <select id="quizScopeSelect" class="cafe-select text-xs font-medium rounded-full px-3.5 py-1.5">
        ${unitOpts.map(([val, lbl]) => `<option value="${val}" ${state.quizScope === val ? 'selected' : ''}>${esc(lbl)}</option>`).join('')}
      </select>
    `;
    if (!state.quizQuestion) buildQuizQuestion();
    renderQuizGame();
  } else if (state.studySubMode === 'match') {
    const scopeOpts = state.matchDeckType === 'terms'
      ? [
          ['all', 'All 62 Terms'],
          ['institutions', 'Institutions (12)'],
          ...STUDY_DATA.termSections.map(s => [`sec:${s.number}`, `§${s.number} ${s.name}`])
        ]
      : [
          ['all', 'All 50 Authors'],
          ...STUDY_DATA.units.map(u => [`unit:${u.number}`, `Unit ${u.number}: ${u.name}`])
        ];
    subControls.innerHTML = `
      <select id="matchDeckTypeSelect" class="cafe-select text-xs font-semibold rounded-full px-3.5 py-1.5">
        <option value="terms" ${state.matchDeckType === 'terms' ? 'selected' : ''}>ID Terms ↔ Remember</option>
        <option value="authors" ${state.matchDeckType === 'authors' ? 'selected' : ''}>Authors ↔ Remember</option>
      </select>
      <select id="matchScopeSelect" class="cafe-select text-xs font-medium rounded-full px-3.5 py-1.5">
        ${scopeOpts.map(([val, lbl]) => `<option value="${val}" ${state.matchScope === val ? 'selected' : ''}>${esc(lbl)}</option>`).join('')}
      </select>
    `;
    if (!state.matchPairs.length) dealMatchBoard();
    renderMatchGame();
  } else if (state.studySubMode === 'escalator') {
    const scopeOpts = [
      ['all', 'All 62 Terms'],
      ['institutions', 'Institutions (12)'],
      ...STUDY_DATA.termSections.map(s => [`sec:${s.number}`, `§${s.number} ${s.name}`])
    ];
    subControls.innerHTML = `
      <select id="escScopeSelect" class="cafe-select text-xs font-medium rounded-full px-3.5 py-1.5">
        ${scopeOpts.map(([val, lbl]) => `<option value="${val}" ${extraGames.esc.scope === val ? 'selected' : ''}>${esc(lbl)}</option>`).join('')}
      </select>
    `;
    renderEscalatorGame();
  } else if (state.studySubMode === 'instblitz') {
    subControls.innerHTML = `
      <select id="instModeSelect" class="cafe-select text-xs font-semibold rounded-full px-3.5 py-1.5">
        <option value="mixed" ${extraGames.inst.mode === 'mixed' ? 'selected' : ''}>Mixed: Creation &amp; 21st-C Change</option>
        <option value="created" ${extraGames.inst.mode === 'created' ? 'selected' : ''}>Focus: Why Created (Part 2)</option>
        <option value="changed" ${extraGames.inst.mode === 'changed' ? 'selected' : ''}>Focus: 21st-C Change (Part 3)</option>
      </select>
    `;
    renderInstBlitzGame();
  } else if (state.studySubMode === 'connections') {
    subControls.innerHTML = `
      <select id="connDeckSelect" class="cafe-select text-xs font-semibold rounded-full px-3.5 py-1.5">
        <option value="terms" ${extraGames.conn.deck === 'terms' ? 'selected' : ''}>Deck: ID Terms (by Section)</option>
        <option value="authors" ${extraGames.conn.deck === 'authors' ? 'selected' : ''}>Deck: Authors (by Unit)</option>
      </select>
    `;
    renderConnectionsGame();
  } else if (state.studySubMode === 'jeopardy') {
    subControls.innerHTML = `<span class="text-xs text-[#fff5e6]/90 font-medium">5 sections × 4 tiers + 1 Daily Double</span>`;
    renderJeopardyGame();
  } else if (state.studySubMode === 'sixdegrees') {
    subControls.innerHTML = `<span class="text-xs text-[#fff5e6]/90 font-medium">Real 71-edge Author Debate Graph</span>`;
    renderSixDegreesGame();
  } else if (state.studySubMode === 'hangman') {
    subControls.innerHTML = `<span class="text-xs text-[#fff5e6]/90 font-medium">Click letters or type on your keyboard</span>`;
    renderHangmanGame();
  } else if (state.studySubMode === 'barista') {
    subControls.innerHTML = `<span class="text-xs text-[#fff5e6]/90 font-medium">60-second true/false counter rush</span>`;
    renderBaristaBlitzGame();
  }
  lucide.createIcons();
}

function renderFlashcard() {
  const stage = document.getElementById('flashcardStage');
  if (!state.fcOrder.length) {
    stage.innerHTML = `<div class="my-auto text-center space-y-2"><p class="serif-display text-xl font-bold text-[#fffaf2]">No cards in this filter</p><p class="text-xs text-[#eedcc7]">Switch the deck filter above to review cards.</p></div>`;
    return;
  }
  const id = state.fcOrder[state.fcIndex];
  const posText = `Card ${state.fcIndex + 1} of ${state.fcOrder.length}`;

  if (state.fcDeckType === 'terms') {
    const t = TERM_BY_ID[id];
    const linked = getTermAuthors(t).map(aid => AUTHOR_BY_ID[aid]).filter(Boolean);
    stage.innerHTML = `
      <div class="flex items-center justify-between gap-2 text-xs text-[#d7bfa4]">
        <span>${posText} · §${t.sectionNumber} ${esc(t.sectionName)}</span>
        <div class="flex items-center gap-1.5">
          ${t.isInstitution ? '<span class="px-2.5 py-0.5 rounded-full bg-[#5d978a] text-white font-semibold">Institution (3-part)</span>' : ''}
          ${t.noReading ? '<span class="px-2.5 py-0.5 rounded-full bg-[#b85a46] text-white font-semibold">No reading</span>' : ''}
        </div>
      </div>

      <div class="my-7 text-center space-y-2.5">
        <div class="text-xs uppercase tracking-widest text-[#f3d2a2] font-bold">ID Term</div>
        <h3 class="serif-display text-2xl sm:text-4xl font-bold text-[#fffaf2]">${esc(t.officialExamName)}</h3>
        <p class="text-xs text-[#d7bfa4] max-w-lg mx-auto">${t.isInstitution ? 'Recall: 1) What it is, 2) Factors behind creation, 3) 21st-century evolution' : 'Recall: 1) Definition, 2) How it fits Global Politics + key authors'}</p>
      </div>

      ${!state.fcRevealed ? `
        <div class="text-center pt-2">
          <button type="button" id="fcRevealBtn" class="btn-cream px-7 py-3 rounded-full text-sm">Tap or Press Space to Reveal Answer</button>
        </div>
      ` : `
        <div class="space-y-4 pt-5 border-t border-[#fffaf2]/12 text-left">
          ${(t.deepDive && t.deepDive.remember) ? `
            <div class="cafe-card rounded-2xl p-3.5">
              <div class="text-[10px] font-bold uppercase tracking-widest text-[#fff5e6]/85">Remember</div>
              <div class="serif-display text-sm font-bold text-[#fffaf2]">${formatRichText(t.deepDive.remember)}</div>
            </div>
          ` : ''}
          <ul class="space-y-2.5">
            ${t.bullets.map(b => `<li class="text-sm leading-relaxed text-[#fffaf2] flex items-start gap-2.5"><span class="w-2 h-2 rounded-full bg-[#e6b16a] mt-2 shrink-0"></span><span>${formatRichText(b)}</span></li>`).join('')}
          </ul>
          <details class="rounded-2xl bg-[#1f1612]/70 border border-[#fffaf2]/12 p-3.5">
            <summary class="cursor-pointer text-xs font-bold uppercase tracking-wider text-[#f3d2a2] select-none">Expand Full ID Term Deep Dive (Quotes &amp; Page Citations)</summary>
            <div class="mt-3 space-y-3">${renderTermDeepDiveSections(t, true)}</div>
          </details>
          <div class="flex flex-wrap items-center gap-1.5 pt-1">
            <span class="text-[11px] font-bold uppercase text-[#f3d2a2]">${state.tier === 'core' ? 'Core' : 'Wider'} Authors:</span>
            ${t.noReading
              ? '<span class="text-xs text-[#e29e8c] font-semibold">None (check lecture notes)</span>'
              : (linked.length
                  ? linked.map(a => `<button type="button" data-jump-author="${a.id}" class="jump-author-btn px-3 py-1 rounded-full text-xs font-semibold bg-[#fffaf2]/12 text-[#fffaf2] hover:bg-[#fffaf2]/20">${esc(a.authorName)}</button>`).join('')
                  : '<span class="text-xs text-[#d7bfa4]">None in Core tier (toggle Wider Tier to see more)</span>')}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#fffaf2]/12">
            <button type="button" data-jump-term="${t.id}" class="jump-term-id-btn btn-ghost-cafe px-4 py-2 rounded-full text-xs font-semibold">Open Term Page</button>
            <button type="button" id="fcStillLearningBtn" class="btn-cream px-5 py-2 rounded-full text-xs font-bold">Next Card →</button>
          </div>
        </div>
      `}
    `;
  } else {
    const a = AUTHOR_BY_ID[id];
    const linked = getAuthorTerms(a).map(tid => TERM_BY_ID[tid]).filter(Boolean);
    stage.innerHTML = `
      <div class="flex items-center justify-between gap-2 text-xs text-[#d7bfa4]">
        <span>${posText} · Unit ${a.unitNumber}: ${esc(a.unitName)}</span>
        ${a.isMidtermGuide ? '<span class="px-2.5 py-0.5 rounded-full bg-[#e6b16a]/20 text-[#f3d2a2] font-semibold">Midterm · no pp.</span>' : ''}
      </div>

      <div class="my-7 text-center space-y-2">
        <div class="text-xs uppercase tracking-widest text-[#8ad0c0] font-bold">Author &amp; Reading</div>
        <h3 class="serif-display text-2xl sm:text-4xl font-bold text-[#fffaf2]">${esc(a.authorName)}</h3>
        <p class="text-sm italic text-[#eedcc7]">${esc(a.workTitle)}</p>
      </div>

      ${!state.fcRevealed ? `
        <div class="text-center pt-2">
          <button type="button" id="fcRevealBtn" class="btn-cream px-7 py-3 rounded-full text-sm">Tap or Press Space to Reveal Core Argument</button>
        </div>
      ` : `
        <div class="space-y-4 pt-5 border-t border-[#fffaf2]/12 text-left">
          <div class="cafe-card rounded-2xl p-3.5">
            <div class="text-[10px] font-bold uppercase tracking-widest text-[#fff5e6]/85">Remember</div>
            <div class="serif-display text-sm font-bold text-[#fffaf2]">${formatRichText(a.remember)}</div>
          </div>
          <p class="text-sm leading-relaxed text-[#fffaf2]">${formatRichText(a.coreArgument)}</p>
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[11px] font-bold uppercase text-[#f3d2a2]">${state.tier === 'core' ? 'Core' : 'Wider'} IDs:</span>
            ${linked.length
              ? linked.map(t => `<button type="button" data-jump-term="${t.id}" class="jump-term-id-btn px-3 py-1 rounded-full text-xs font-semibold bg-[#fffaf2]/12 text-[#fffaf2] hover:bg-[#fffaf2]/20">${esc(t.name)}</button>`).join('')
              : '<span class="text-xs text-[#d7bfa4]">None in Core tier</span>'}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-[#fffaf2]/12">
            <button type="button" data-jump-author="${a.id}" class="jump-author-btn btn-ghost-cafe px-4 py-2 rounded-full text-xs font-semibold">Full Deep Dive</button>
            <button type="button" id="fcStillLearningBtn" class="btn-cream px-5 py-2 rounded-full text-xs font-bold">Next Card →</button>
          </div>
        </div>
      `}
    `;
  }
}

function drawExamTerms() {
  const ids = STUDY_DATA.terms.map(t => t.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  state.examDrawnIds = ids.slice(0, 12);
  state.examSelectedIds = [];
  state.examRevealed = {};
  state.examNotes = {};
}

function renderExamSimulator() {
  const count = state.examSelectedIds.length;
  document.getElementById('examSelectionCounter').textContent = `Selected ${count} of 8 terms to write on (tap any card below to select/deselect):`;

  document.getElementById('examDrawnGrid').innerHTML = state.examDrawnIds.map((tid, idx) => {
    const t = TERM_BY_ID[tid];
    const picked = state.examSelectedIds.includes(tid);
    return `
      <button type="button" data-exam-pick="${tid}" class="exam-pick-btn text-left p-3.5 rounded-2xl transition ${picked ? 'cafe-card ring-2 ring-[#fffaf2]' : 'cafe-espresso-soft hover:bg-[#3f312a]'}">
        <div class="flex items-start justify-between gap-2">
          <span class="serif-display text-sm font-bold text-[#fffaf2]">${idx + 1}. ${esc(t.officialExamName)}</span>
          ${picked ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fffaf2] text-[#382214] shrink-0">Picked</span>' : ''}
        </div>
        <div class="flex items-center gap-1.5 mt-1.5 flex-wrap">
          <span class="text-[10px] text-[#eedcc7]">§${t.sectionNumber} ${esc(t.sectionName)}</span>
          ${t.isInstitution ? '<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#5d978a] text-white">Institution</span>' : ''}
          ${t.noReading ? '<span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#b85a46] text-white">No reading</span>' : ''}
        </div>
      </button>
    `;
  }).join('');

  const area = document.getElementById('examPracticeArea');
  if (!state.examSelectedIds.length) {
    area.innerHTML = `<div class="p-6 text-center text-xs text-[#eedcc7] cafe-espresso rounded-2xl">Pick up to 8 terms above to open your practice answer sheets.</div>`;
    return;
  }

  area.innerHTML = state.examSelectedIds.map((tid, i) => {
    const t = TERM_BY_ID[tid];
    const revealed = !!state.examRevealed[tid];
    const linked = getTermAuthors(t).map(aid => AUTHOR_BY_ID[aid]).filter(Boolean);
    return `
      <div class="cafe-espresso rounded-3xl p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="text-xs font-bold text-[#f3d2a2]">Answer ${i + 1} of ${state.examSelectedIds.length}</span>
            <h4 class="serif-display text-lg font-bold text-[#fffaf2]">${esc(t.officialExamName)}</h4>
          </div>
          <button type="button" data-exam-reveal="${tid}" class="exam-reveal-btn px-4 py-1.5 rounded-full text-xs font-semibold ${revealed ? 'btn-ghost-cafe' : 'btn-cream'}">
            ${revealed ? 'Hide Study Notes' : 'Reveal Study Notes'}
          </button>
        </div>
        <textarea data-exam-note="${tid}" rows="3" placeholder="${t.isInstitution ? 'Write from memory: 1) What it is, 2) Dominant factors behind creation, 3) 21st-century evolution...' : 'Write from memory: 1) Definition, 2) Fit in Global Politics + key authors/arguments...'}" class="exam-note-input w-full text-xs sm:text-sm rounded-2xl bg-[#fffaf2] text-[#382214] placeholder-[#8b6d55] p-3.5 focus:outline-none focus:ring-2 focus:ring-[#f3d2a2]">${esc(state.examNotes[tid] || '')}</textarea>
        ${revealed ? `
          <div class="cafe-espresso-soft rounded-2xl p-4 space-y-3">
            ${(t.deepDive && t.deepDive.remember) ? `
              <div class="cafe-card rounded-xl p-3">
                <div class="text-[10px] font-bold uppercase tracking-widest text-[#fff5e6]/85">Remember</div>
                <div class="serif-display text-sm font-bold text-[#fffaf2]">${formatRichText(t.deepDive.remember)}</div>
              </div>
            ` : ''}
            <div>
              <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2] mb-1.5">Quick Gist Check</div>
              <ul class="space-y-1.5">
                ${t.bullets.map(b => `<li class="text-xs sm:text-sm text-[#fffaf2] flex items-start gap-2"><span class="w-1.5 h-1.5 rounded-full bg-[#e6b16a] mt-1.5 shrink-0"></span><span>${formatRichText(b)}</span></li>`).join('')}
              </ul>
            </div>
            <details class="rounded-xl bg-[#1f1612]/70 border border-[#fffaf2]/12 p-3">
              <summary class="cursor-pointer text-[11px] font-bold uppercase tracking-wider text-[#f3d2a2] select-none">Expand Full ID Term Deep Dive (Quotes &amp; Citations)</summary>
              <div class="mt-3 space-y-3">${renderTermDeepDiveSections(t, true)}</div>
            </details>
            <div class="flex flex-wrap items-center gap-1.5 pt-1">
              <span class="text-[11px] font-bold text-[#d7bfa4]">${state.tier === 'core' ? 'Core' : 'Wider'} Authors:</span>
              ${t.noReading ? '<span class="text-xs text-[#e29e8c] font-semibold">Named by no reading</span>' : (linked.length ? linked.map(a => `<button type="button" data-jump-author="${a.id}" class="jump-author-btn px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#fffaf2]/15 text-[#fffaf2]">${esc(a.authorName)}</button>`).join('') : '<span class="text-xs text-[#d7bfa4]">None in Core tier</span>')}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

// ==================== STUDY GAME 1: WHO SAID IT? ====================
function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function maskAuthorName(text, authorName) {
  if (!text) return '';
  let out = text;
  const tokens = authorName.split(/[\s,&/()-]+/).filter(w => w.length >= 4 && !['with', 'from', 'that', 'this', 'guide'].includes(w.toLowerCase()));
  tokens.forEach(tok => {
    const re = new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    out = out.replace(re, '___');
  });
  return out;
}

function buildQuizQuestion() {
  const pool = STUDY_DATA.authors.filter(a => {
    if (state.quizScope.startsWith('unit:')) return String(a.unitNumber) === state.quizScope.slice(5);
    return true;
  });
  const validPool = pool.length ? pool : STUDY_DATA.authors;
  const target = validPool[Math.floor(Math.random() * validPool.length)];
  const others = shuffleArray(STUDY_DATA.authors.filter(a => a.id !== target.id)).slice(0, 3);
  const choices = shuffleArray([target, ...others]).map(a => a.id);

  const rawClue = state.quizPromptType === 'core'
    ? (target.coreArgument || target.remember)
    : (target.remember || target.coreArgument);

  state.quizQuestion = {
    targetId: target.id,
    clue: maskAuthorName(rawClue, target.authorName),
    choices,
  };
  state.quizSelectedId = null;
}

function renderQuizGame() {
  const stage = document.getElementById('quizStage');
  if (!state.quizQuestion) buildQuizQuestion();
  const q = state.quizQuestion;
  const target = AUTHOR_BY_ID[q.targetId];
  const answered = state.quizSelectedId !== null;
  const isCorrect = state.quizSelectedId === q.targetId;

  stage.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#fffaf2]/12">
      <div>
        <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2]">Café Trivia · Who Said It?</div>
        <p class="text-xs text-[#eedcc7] mt-0.5">Match the verbatim ${state.quizPromptType === 'core' ? 'Core Argument' : 'Remember takeaway'} to the right course author.</p>
      </div>
      <div class="flex items-center gap-2">
        ${state.quizStreak > 0 ? `<span class="px-3 py-1 rounded-full text-xs font-bold bg-[#6d9e74] text-white">Streak: ${state.quizStreak}</span>` : ''}
        <button type="button" id="quizSkipBtn" class="btn-ghost-cafe px-3.5 py-1.5 rounded-full text-xs font-semibold">New Clue</button>
      </div>
    </div>

    <div class="cafe-card rounded-2xl p-5 sm:p-6">
      <div class="text-[10px] font-bold uppercase tracking-widest text-[#fff5e6]/85 mb-2">${state.quizPromptType === 'core' ? 'Core Argument Clue' : 'Remember Takeaway Clue'}</div>
      <p class="${state.quizPromptType === 'core' ? 'text-sm sm:text-base leading-relaxed' : 'serif-display text-lg sm:text-xl font-bold leading-snug'} text-[#fffaf2]">${formatRichText(q.clue)}</p>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      ${q.choices.map(aid => {
        const a = AUTHOR_BY_ID[aid];
        let cls = 'cafe-espresso-soft hover:bg-[#43342c] border border-[#fffaf2]/12';
        if (answered) {
          if (aid === q.targetId) cls = 'bg-[#4f7a56] border-2 border-[#a7dba9]';
          else if (aid === state.quizSelectedId) cls = 'bg-[#8f3f30] border-2 border-[#e39686]';
          else cls = 'cafe-espresso-soft opacity-55';
        }
        return `
          <button type="button" data-quiz-choice="${aid}" ${answered ? 'disabled' : ''} class="quiz-choice-btn text-left p-4 rounded-2xl transition ${cls}">
            <div class="serif-display text-base font-bold text-[#fffaf2]">${esc(a.authorName)}</div>
            <div class="text-xs italic text-[#eedcc7] truncate mt-0.5">${esc(a.workTitle)}</div>
            <div class="text-[11px] text-[#d7bfa4] mt-1">Unit ${a.unitNumber}: ${esc(a.unitName)}</div>
          </button>
        `;
      }).join('')}
    </div>

    ${answered ? `
      <div class="rounded-2xl p-4 sm:p-5 space-y-3 ${isCorrect ? 'bg-[#4f7a56]/30 border border-[#a7dba9]/40' : 'bg-[#8f3f30]/30 border border-[#e39686]/40'}">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="serif-display text-base font-bold text-[#fffaf2]">
            ${isCorrect ? 'Spot on!' : `Not quite — that's ${esc(target.authorName)}.`}
          </div>
          <div class="flex items-center gap-2">
            <button type="button" data-jump-author="${target.id}" class="jump-author-btn btn-ghost-cafe px-3.5 py-1.5 rounded-full text-xs font-semibold">Open Deep Dive</button>
            <button type="button" id="quizNextBtn" class="btn-cream px-4 py-1.5 rounded-full text-xs font-bold">Next Question →</button>
          </div>
        </div>
        <p class="text-xs sm:text-sm leading-relaxed text-[#f5eadc]">${formatRichText(target.coreArgument)}</p>
      </div>
    ` : ''}
  `;
}

// ==================== STUDY GAME 2: MATCH PAIRS ====================
function dealMatchBoard() {
  let pool = [];
  if (state.matchDeckType === 'terms') {
    pool = STUDY_DATA.terms.filter(t => {
      if (state.matchScope === 'institutions') return t.isInstitution;
      if (state.matchScope.startsWith('sec:')) return String(t.sectionNumber) === state.matchScope.slice(4);
      return true;
    }).map(t => ({
      id: t.id,
      label: t.name,
      sub: `§${t.sectionNumber} ${t.sectionName}`,
      clue: (t.deepDive && t.deepDive.remember) ? t.deepDive.remember : t.bullets[0],
      kind: 'term',
    }));
  } else {
    pool = STUDY_DATA.authors.filter(a => {
      if (state.matchScope.startsWith('unit:')) return String(a.unitNumber) === state.matchScope.slice(5);
      return true;
    }).map(a => ({
      id: a.id,
      label: a.authorName,
      sub: `Unit ${a.unitNumber} · ${a.workTitle}`,
      clue: a.remember || a.coreArgument,
      kind: 'author',
    }));
  }

  const chosen = shuffleArray(pool).slice(0, Math.min(6, pool.length));
  state.matchPairs = chosen;
  state.matchLeftOrder = shuffleArray(chosen.map(p => p.id));
  state.matchRightOrder = shuffleArray(chosen.map(p => p.id));
  state.matchMatchedIds = [];
  state.matchSelectedLeft = null;
  state.matchSelectedRight = null;
  state.matchWrongPair = null;
}

function renderMatchGame() {
  const stage = document.getElementById('matchStage');
  if (!state.matchPairs.length) dealMatchBoard();
  const pairById = Object.fromEntries(state.matchPairs.map(p => [p.id, p]));
  const allDone = state.matchPairs.length > 0 && state.matchMatchedIds.length === state.matchPairs.length;

  stage.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#fffaf2]/12">
      <div>
        <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2]">Café Matching Board</div>
        <p class="text-xs text-[#eedcc7] mt-0.5">Tap one ${state.matchDeckType === 'terms' ? 'ID Term' : 'Author'} on the left and its matching verbatim <em>Remember</em> takeaway on the right.</p>
      </div>
      <button type="button" id="dealMatchBtn" class="btn-cream px-4 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5">
        <i data-lucide="shuffle" class="w-3.5 h-3.5"></i> Deal New Set
      </button>
    </div>

    ${allDone ? `
      <div class="cafe-teal-card rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div>
          <div class="serif-display text-xl font-bold text-[#fffaf2]">Board cleared!</div>
          <p class="text-xs text-[#fff5e6]/90 mt-0.5">Every pair matched cleanly. Ready for another round?</p>
        </div>
        <button type="button" id="dealMatchDoneBtn" class="btn-cream px-5 py-2 rounded-full text-xs font-bold shrink-0">Deal 6 New Pairs</button>
      </div>
    ` : ''}

    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div class="space-y-2.5">
        <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2] px-1">${state.matchDeckType === 'terms' ? 'ID Terms' : 'Authors'}</div>
        ${state.matchLeftOrder.map(id => {
          const p = pairById[id];
          const isMatched = state.matchMatchedIds.includes(id);
          const isSelected = state.matchSelectedLeft === id;
          const isWrong = state.matchWrongPair && state.matchWrongPair[0] === id;
          let cls = 'cafe-card hover:brightness-105 text-[#fffaf2]';
          if (isMatched) cls = 'bg-[#4f7a56]/45 border border-[#a7dba9]/45 text-[#fffaf2] opacity-75';
          else if (isWrong) cls = 'bg-[#8f3f30] ring-2 ring-[#e39686] text-white';
          else if (isSelected) cls = 'bg-[#fffaf2] text-[#382214] ring-2 ring-[#f3d2a2]';
          return `
            <button type="button" data-match-left="${id}" ${isMatched ? 'disabled' : ''} class="match-left-btn w-full text-left p-3.5 rounded-2xl transition ${cls}">
              <div class="flex items-center justify-between gap-2">
                <span class="serif-display text-sm sm:text-base font-bold">${esc(p.label)}</span>
                ${isMatched ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6d9e74] text-white">Matched</span>' : ''}
              </div>
              <div class="text-[11px] truncate mt-0.5 ${isSelected ? 'text-[#6a4427]' : 'opacity-80'}">${esc(p.sub)}</div>
            </button>
          `;
        }).join('')}
      </div>

      <div class="space-y-2.5">
        <div class="text-[11px] font-bold uppercase tracking-widest text-[#8ad0c0] px-1">Remember Takeaways</div>
        ${state.matchRightOrder.map(id => {
          const p = pairById[id];
          const isMatched = state.matchMatchedIds.includes(id);
          const isSelected = state.matchSelectedRight === id;
          const isWrong = state.matchWrongPair && state.matchWrongPair[1] === id;
          let cls = 'cafe-espresso-soft hover:bg-[#43342c] border border-[#fffaf2]/12 text-[#f5eadc]';
          if (isMatched) cls = 'bg-[#4f7a56]/45 border border-[#a7dba9]/45 text-[#fffaf2] opacity-75';
          else if (isWrong) cls = 'bg-[#8f3f30] ring-2 ring-[#e39686] text-white';
          else if (isSelected) cls = 'bg-[#fffaf2] text-[#382214] ring-2 ring-[#f3d2a2]';
          return `
            <button type="button" data-match-right="${id}" ${isMatched ? 'disabled' : ''} class="match-right-btn w-full text-left p-3.5 rounded-2xl transition ${cls}">
              <p class="text-xs sm:text-sm leading-relaxed font-medium">${esc(p.clue)}</p>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
  lucide.createIcons();
}

function evaluateMatchSelection() {
  if (!state.matchSelectedLeft || !state.matchSelectedRight) return;
  if (state.matchSelectedLeft === state.matchSelectedRight) {
    state.matchMatchedIds.push(state.matchSelectedLeft);
    state.matchSelectedLeft = null;
    state.matchSelectedRight = null;
    state.matchWrongPair = null;
    renderMatchGame();
  } else {
    state.matchWrongPair = [state.matchSelectedLeft, state.matchSelectedRight];
    renderMatchGame();
    setTimeout(() => {
      state.matchSelectedLeft = null;
      state.matchSelectedRight = null;
      state.matchWrongPair = null;
      if (state.view === 'study' && state.studySubMode === 'match') renderMatchGame();
    }, 550);
  }
}

// ==================== 7 EXTRA STUDY GAMES (MEMORY -> ARCADE) ====================
const extraGames = {
  // 1. Name That Term (3-Clue Escalator)
  esc: { score: 0, round: 0, q: null, cluesShown: 1, picked: null, scope: 'all' },
  // 2. Institution 3-Part Blitz
  inst: { score: 0, streak: 0, q: null, picked: null, mode: 'mixed' },
  // 3. Connections 4x4
  conn: { deck: 'terms', groups: [], tiles: [], selected: [], solved: [], mistakes: 4, msg: '', over: false },
  // 4. Cafe Jeopardy 5x4
  jeop: { cols: [], score: 0, active: null, answered: {}, picked: null, ddKey: null },
  // 5. Six Degrees of Waltz
  deg: { adj: null, startId: null, targetId: null, path: [], shortest: [], won: false, gaveUp: false },
  // 6. Don't Spill the Espresso (Hangman)
  hang: { term: null, guessed: [], wrong: 0, maxWrong: 6, won: false, lost: false },
  // 7. Barista Blitz (60s Combo)
  blitz: { running: false, done: false, timeLeft: 60, timerId: null, score: 0, combo: 0, bestCombo: 0, right: 0, total: 0, card: null, feedback: '' },
};

function maskTermName(text, term) {
  if (!text || !term) return text || '';
  let out = text;
  const parts = [term.name, term.officialExamName].filter(Boolean);
  parts.forEach(p => {
    const clean = p.replace(/\([^)]*\)/g, '').trim();
    if (clean.length >= 3) {
      const re = new RegExp(clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      out = out.replace(re, '_____');
    }
  });
  return out;
}

function stopBlitzTimer() {
  if (extraGames.blitz.timerId) {
    clearInterval(extraGames.blitz.timerId);
    extraGames.blitz.timerId = null;
  }
  extraGames.blitz.running = false;
}

// ---------- GAME 1: NAME THAT TERM (3-CLUE ESCALATOR) ----------
function buildEscalatorQ() {
  const pool = STUDY_DATA.terms.filter(t => {
    if (extraGames.esc.scope === 'institutions') return t.isInstitution;
    if (extraGames.esc.scope.startsWith('sec:')) return String(t.sectionNumber) === extraGames.esc.scope.slice(4);
    return true;
  });
  const valid = pool.length ? pool : STUDY_DATA.terms;
  const target = valid[Math.floor(Math.random() * valid.length)];
  const others = shuffleArray(STUDY_DATA.terms.filter(t => t.id !== target.id)).slice(0, 3);
  extraGames.esc.q = {
    targetId: target.id,
    choices: shuffleArray([target, ...others]).map(t => t.id),
    clues: target.bullets.map(b => maskTermName(b, target)),
  };
  extraGames.esc.cluesShown = 1;
  extraGames.esc.picked = null;
}

function renderEscalatorGame() {
  const host = document.getElementById('studyExtraGameHost');
  if (!extraGames.esc.q) buildEscalatorQ();
  const st = extraGames.esc;
  const q = st.q;
  const target = TERM_BY_ID[q.targetId];
  const ptsAvailable = Math.max(1, 4 - st.cluesShown);
  const answered = st.picked !== null;
  const isRight = st.picked === q.targetId;

  host.innerHTML = `
    <div class="max-w-3xl mx-auto cafe-espresso rounded-3xl p-6 sm:p-8 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#fffaf2]/12">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2]">Name That Term · 3-Clue Escalator</div>
          <p class="text-xs text-[#eedcc7] mt-0.5">Guess from Bullet 1 for <strong>3 pts</strong>, or reveal more Quick Gist clues for fewer points.</p>
        </div>
        <div class="flex items-center gap-2">
          <span class="px-3 py-1 rounded-full text-xs font-bold bg-[#fffaf2] text-[#382214]">Score: ${st.score}</span>
          <span class="px-3 py-1 rounded-full text-xs font-semibold bg-[#5d978a] text-white">Worth ${ptsAvailable} pt${ptsAvailable > 1 ? 's' : ''}</span>
        </div>
      </div>

      <div class="space-y-2.5">
        ${q.clues.slice(0, answered ? 3 : st.cluesShown).map((c, idx) => `
          <div class="cafe-card rounded-2xl p-4 flex items-start gap-3">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#2c231e] text-[#f3d2a2] shrink-0">Clue ${idx + 1}</span>
            <p class="text-sm leading-relaxed text-[#fffaf2]">${formatRichText(c)}</p>
          </div>
        `).join('')}
        ${(!answered && st.cluesShown < 3) ? `
          <button type="button" data-eg-act="esc-clue" class="btn-ghost-cafe w-full py-2.5 rounded-2xl text-xs font-semibold">
            Reveal Clue ${st.cluesShown + 1} (drops value to ${ptsAvailable - 1} pt${ptsAvailable - 1 > 1 ? 's' : ''})
          </button>
        ` : ''}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${q.choices.map(tid => {
          const t = TERM_BY_ID[tid];
          let cls = 'cafe-espresso-soft hover:bg-[#43342c] border border-[#fffaf2]/12';
          if (answered) {
            if (tid === q.targetId) cls = 'bg-[#4f7a56] border-2 border-[#a7dba9]';
            else if (tid === st.picked) cls = 'bg-[#8f3f30] border-2 border-[#e39686]';
            else cls = 'cafe-espresso-soft opacity-50';
          }
          return `
            <button type="button" data-eg-act="esc-pick" data-val="${tid}" ${answered ? 'disabled' : ''} class="text-left p-4 rounded-2xl transition ${cls}">
              <div class="serif-display text-base font-bold text-[#fffaf2]">${esc(t.name)}</div>
              <div class="text-[11px] text-[#d7bfa4] mt-0.5">§${t.sectionNumber} ${esc(t.sectionName)}</div>
            </button>
          `;
        }).join('')}
      </div>

      ${answered ? `
        <div class="rounded-2xl p-4 sm:p-5 space-y-3 ${isRight ? 'bg-[#4f7a56]/30 border border-[#a7dba9]/40' : 'bg-[#8f3f30]/30 border border-[#e39686]/40'}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="serif-display text-base font-bold text-[#fffaf2]">
              ${isRight ? `Correct! +${ptsAvailable} pt${ptsAvailable > 1 ? 's' : ''}` : `Answer: ${esc(target.name)}`}
            </div>
            <div class="flex items-center gap-2">
              <button type="button" data-jump-term="${target.id}" class="jump-term-id-btn btn-ghost-cafe px-3.5 py-1.5 rounded-full text-xs font-semibold">Open Term Page</button>
              <button type="button" data-eg-act="esc-next" class="btn-cream px-4 py-1.5 rounded-full text-xs font-bold">Next Term →</button>
            </div>
          </div>
          ${(target.deepDive && target.deepDive.remember) ? `<p class="text-xs sm:text-sm text-[#fff5e6]"><strong>Remember:</strong> ${formatRichText(target.deepDive.remember)}</p>` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

// ---------- GAME 2: INSTITUTION 3-PART BLITZ ----------
function buildInstBlitzQ() {
  const insts = STUDY_DATA.terms.filter(t => t.isInstitution);
  const target = insts[Math.floor(Math.random() * insts.length)];
  const others = shuffleArray(insts.filter(t => t.id !== target.id)).slice(0, 3);
  const dd = target.deepDive || {};
  let part = extraGames.inst.mode;
  if (part === 'mixed') part = Math.random() < 0.5 ? 'created' : 'changed';

  let clueText = '';
  let clueLabel = '';
  if (part === 'created') {
    clueLabel = 'Part 2 — Why It Was Created';
    clueText = dd.whyCreated || (dd.whyCreatedItems && dd.whyCreatedItems[0]) || dd.whatItIs || target.bullets[0];
  } else {
    clueLabel = 'Part 3 — How It Changed (21st-Century Great Powers)';
    clueText = dd.howChanged || dd.whyItMatters || target.bullets[2];
  }

  extraGames.inst.q = {
    targetId: target.id,
    clueLabel,
    clueText: maskTermName(clueText, target),
    choices: shuffleArray([target, ...others]).map(t => t.id),
  };
  extraGames.inst.picked = null;
}

function renderInstBlitzGame() {
  const host = document.getElementById('studyExtraGameHost');
  if (!extraGames.inst.q) buildInstBlitzQ();
  const st = extraGames.inst;
  const q = st.q;
  const target = TERM_BY_ID[q.targetId];
  const dd = target.deepDive || {};
  const answered = st.picked !== null;
  const isRight = st.picked === q.targetId;

  host.innerHTML = `
    <div class="max-w-3xl mx-auto cafe-espresso rounded-3xl p-6 sm:p-8 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#fffaf2]/12">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#8ad0c0]">Institution 3-Part Blitz (12 Exam Institutions)</div>
          <p class="text-xs text-[#eedcc7] mt-0.5">Match the exact creation or 21st-century evolution clue to its Institution, then review all 3 rubric parts.</p>
        </div>
        <div class="flex items-center gap-2">
          <span class="px-3 py-1 rounded-full text-xs font-bold bg-[#fffaf2] text-[#382214]">Score: ${st.score}</span>
          ${st.streak > 1 ? `<span class="px-3 py-1 rounded-full text-xs font-bold bg-[#6d9e74] text-white">Streak: ${st.streak}</span>` : ''}
        </div>
      </div>

      <div class="cafe-teal-card rounded-2xl p-5 space-y-2">
        <div class="text-[11px] font-bold uppercase tracking-widest text-[#fffaf2]/90">${esc(q.clueLabel)}</div>
        <p class="text-sm sm:text-base leading-relaxed text-[#fffaf2]">${formatRichText(q.clueText)}</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${q.choices.map(tid => {
          const t = TERM_BY_ID[tid];
          let cls = 'cafe-espresso-soft hover:bg-[#43342c] border border-[#fffaf2]/12';
          if (answered) {
            if (tid === q.targetId) cls = 'bg-[#4f7a56] border-2 border-[#a7dba9]';
            else if (tid === st.picked) cls = 'bg-[#8f3f30] border-2 border-[#e39686]';
            else cls = 'cafe-espresso-soft opacity-50';
          }
          return `
            <button type="button" data-eg-act="inst-pick" data-val="${tid}" ${answered ? 'disabled' : ''} class="text-left p-4 rounded-2xl transition ${cls}">
              <div class="serif-display text-base font-bold text-[#fffaf2]">${esc(t.name)}</div>
              <div class="text-[11px] text-[#d7bfa4] mt-0.5">§${t.sectionNumber} ${esc(t.sectionName)}</div>
            </button>
          `;
        }).join('')}
      </div>

      ${answered ? `
        <div class="rounded-2xl p-4 sm:p-5 space-y-3 ${isRight ? 'bg-[#4f7a56]/25 border border-[#a7dba9]/40' : 'bg-[#8f3f30]/25 border border-[#e39686]/40'}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="serif-display text-lg font-bold text-[#fffaf2]">${isRight ? 'Nailed it!' : `That's ${esc(target.name)}`} — Full 3-Part Check</div>
            <button type="button" data-eg-act="inst-next" class="btn-cream px-4 py-1.5 rounded-full text-xs font-bold">Next Institution →</button>
          </div>
          <div class="grid grid-cols-1 gap-2.5 text-xs sm:text-sm text-[#f5eadc]">
            <div class="cafe-espresso-soft rounded-xl p-3"><strong class="text-[#f3d2a2]">1) What It Is:</strong> ${formatRichText(dd.whatItIs || target.bullets[0])}</div>
            <div class="cafe-espresso-soft rounded-xl p-3"><strong class="text-[#8ad0c0]">2) Why Created:</strong> ${formatRichText(dd.whyCreated || (dd.whyCreatedItems ? dd.whyCreatedItems.join(' ') : target.bullets[1]))}</div>
            <div class="cafe-espresso-soft rounded-xl p-3"><strong class="text-[#a7dba9]">3) 21st-Century Change:</strong> ${formatRichText(dd.howChanged || target.bullets[2])}</div>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

// ---------- GAME 3: CONNECTIONS 4x4 ----------
const CONN_BAND_STYLES = [
  'bg-[#c89b62] text-[#2a1a10]',
  'bg-[#6f9d8c] text-white',
  'bg-[#8e7496] text-white',
  'bg-[#b86752] text-white',
];

function dealConnectionsBoard() {
  const st = extraGames.conn;
  let buckets = [];
  if (st.deck === 'terms') {
    buckets = STUDY_DATA.termSections.map(s => ({
      id: `sec-${s.number}`,
      title: `§${s.number}: ${s.name}`,
      items: STUDY_DATA.terms.filter(t => t.sectionNumber === s.number).map(t => ({ id: t.id, label: t.name }))
    })).filter(b => b.items.length >= 4);
  } else {
    buckets = STUDY_DATA.units.map(u => ({
      id: `unit-${u.number}`,
      title: `Unit ${u.number}: ${u.name}`,
      items: STUDY_DATA.authors.filter(a => a.unitNumber === u.number).map(a => ({ id: a.id, label: a.authorName }))
    })).filter(b => b.items.length >= 4);
  }

  const chosenGroups = shuffleArray(buckets).slice(0, 4).map((b, idx) => ({
    id: b.id,
    title: b.title,
    colorIdx: idx,
    items: shuffleArray(b.items).slice(0, 4),
  }));

  st.groups = chosenGroups;
  st.tiles = shuffleArray(chosenGroups.flatMap(g => g.items.map(it => ({ ...it, groupId: g.id }))));
  st.selected = [];
  st.solved = [];
  st.mistakes = 4;
  st.msg = '';
  st.over = false;
}

function renderConnectionsGame() {
  const host = document.getElementById('studyExtraGameHost');
  const st = extraGames.conn;
  if (!st.groups.length) dealConnectionsBoard();
  const solvedIds = new Set(st.solved.map(g => g.id));
  const remaining = st.tiles.filter(t => !solvedIds.has(t.groupId));
  const won = st.solved.length === 4;

  host.innerHTML = `
    <div class="max-w-4xl mx-auto cafe-espresso rounded-3xl p-6 sm:p-7 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#fffaf2]/12">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2]">Connections: Global Politics (4×4)</div>
          <p class="text-xs text-[#eedcc7] mt-0.5">Find the 4 hidden groups of 4 ${st.deck === 'terms' ? 'ID terms (by exam section)' : 'authors (by course unit)'}.</p>
        </div>
        <div class="flex items-center gap-2">
          <div class="flex items-center gap-1 text-xs text-[#eedcc7]">
            <span>Mistakes left:</span>
            ${Array.from({ length: 4 }, (_, i) => `<span class="w-2.5 h-2.5 rounded-full ${i < st.mistakes ? 'bg-[#f3d2a2]' : 'bg-[#fffaf2]/15'}"></span>`).join('')}
          </div>
          <button type="button" data-eg-act="conn-new" class="btn-cream px-3.5 py-1.5 rounded-full text-xs font-bold">New Board</button>
        </div>
      </div>

      ${st.msg ? `<div class="text-center text-xs font-bold px-4 py-2 rounded-full bg-[#fffaf2]/15 text-[#f3d2a2]">${esc(st.msg)}</div>` : ''}

      <div class="space-y-2">
        ${st.solved.map(g => `
          <div class="rounded-2xl p-3.5 text-center ${CONN_BAND_STYLES[g.colorIdx % 4]}">
            <div class="text-xs font-bold uppercase tracking-wider">${esc(g.title)}</div>
            <div class="text-xs sm:text-sm font-medium mt-0.5">${g.items.map(i => esc(i.label)).join(' · ')}</div>
          </div>
        `).join('')}
      </div>

      ${(!st.over && !won) ? `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          ${remaining.map(tile => {
            const isSel = st.selected.includes(tile.id);
            return `
              <button type="button" data-eg-act="conn-tile" data-val="${tile.id}" class="p-3 sm:p-4 min-h-[72px] rounded-2xl text-xs sm:text-sm font-bold leading-snug text-center transition flex items-center justify-center ${isSel ? 'bg-[#fffaf2] text-[#382214] ring-2 ring-[#f3d2a2] scale-[0.98]' : 'cafe-card text-[#fffaf2] hover:brightness-105'}">
                ${esc(tile.label)}
              </button>
            `;
          }).join('')}
        </div>

        <div class="flex flex-wrap items-center justify-center gap-2 pt-2">
          <button type="button" data-eg-act="conn-shuffle" class="btn-ghost-cafe px-4 py-2 rounded-full text-xs font-semibold">Shuffle</button>
          <button type="button" data-eg-act="conn-clear" class="btn-ghost-cafe px-4 py-2 rounded-full text-xs font-semibold">Deselect All</button>
          <button type="button" data-eg-act="conn-submit" ${st.selected.length !== 4 ? 'disabled' : ''} class="px-6 py-2 rounded-full text-xs font-bold transition ${st.selected.length === 4 ? 'btn-cream' : 'bg-[#fffaf2]/15 text-[#eedcc7]/50 cursor-not-allowed'}">Submit (${st.selected.length}/4)</button>
        </div>
      ` : `
        <div class="cafe-teal-card rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            <div class="serif-display text-xl font-bold text-[#fffaf2]">${won ? 'Puzzle solved!' : 'Out of guesses — all 4 groups revealed above.'}</div>
            <p class="text-xs text-[#fff5e6]/90 mt-0.5">Deal another 4×4 board to practice a fresh slice of the syllabus.</p>
          </div>
          <button type="button" data-eg-act="conn-new" class="btn-cream px-5 py-2 rounded-full text-xs font-bold shrink-0">Play Another Board</button>
        </div>
      `}
    </div>
  `;
}

// ---------- GAME 4: CAFE JEOPARDY 5x4 ----------
function dealJeopardyBoard() {
  const st = extraGames.jeop;
  const eligible = STUDY_DATA.termSections
    .map(s => ({ sec: s, terms: STUDY_DATA.terms.filter(t => t.sectionNumber === s.number) }))
    .filter(x => x.terms.length >= 4);
  const chosen = shuffleArray(eligible).slice(0, 5);
  const values = [100, 200, 300, 400];

  st.cols = chosen.map((col, ci) => {
    const pickedTerms = shuffleArray(col.terms).slice(0, 4);
    const cells = pickedTerms.map((t, ri) => {
      const dd = t.deepDive || {};
      let clue = '';
      let clueKind = '';
      if (ri === 0) {
        clueKind = '$100 · Remember Takeaway';
        clue = dd.remember || t.bullets[0];
      } else if (ri === 1) {
        clueKind = '$200 · Quick Gist';
        clue = t.bullets.slice(0, 2).join(' · ');
      } else if (ri === 2) {
        clueKind = '$300 · Why It Matters';
        clue = dd.whyItMatters || dd.howChanged || dd.whatItIs || t.bullets[2];
      } else {
        clueKind = '$400 · Deep Dive Quote / Usage';
        clue = (dd.howAuthorsUseIt && dd.howAuthorsUseIt[0]) || (dd.whyCreatedItems && dd.whyCreatedItems[0]) || dd.whatItIs || t.bullets[0];
      }
      const distractors = shuffleArray(STUDY_DATA.terms.filter(x => x.id !== t.id)).slice(0, 3);
      return {
        key: `${ci}-${ri}`,
        val: values[ri],
        termId: t.id,
        clueKind,
        clue: maskTermName(clue, t),
        choices: shuffleArray([t, ...distractors]).map(x => x.id),
      };
    });
    return { title: col.sec.name, num: col.sec.number, cells };
  });
  st.score = 0;
  st.active = null;
  st.answered = {};
  st.picked = null;
  const rCol = Math.floor(Math.random() * st.cols.length);
  const rRow = 1 + Math.floor(Math.random() * 3);
  st.ddKey = `${rCol}-${rRow}`;
}

function renderJeopardyGame() {
  const host = document.getElementById('studyExtraGameHost');
  const st = extraGames.jeop;
  if (!st.cols.length) dealJeopardyBoard();

  const activeCell = st.active;
  const isDD = activeCell && activeCell.key === st.ddKey;
  const cellVal = activeCell ? (isDD ? activeCell.val * 2 : activeCell.val) : 0;

  host.innerHTML = `
    <div class="cafe-espresso rounded-3xl p-5 sm:p-6 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#fffaf2]/12">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2]">Café Jeopardy! (5 Categories × 4 Tiers)</div>
          <p class="text-xs text-[#eedcc7] mt-0.5">Pick a dollar tile. Clues scale from $100 Remember lines to $400 verbatim Deep Dive usage, with 1 hidden Daily Double!</p>
        </div>
        <div class="flex items-center gap-2">
          <span class="px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#fffaf2] text-[#382214]">Bank: $${st.score}</span>
          <button type="button" data-eg-act="jeop-new" class="btn-ghost-cafe px-3.5 py-1.5 rounded-full text-xs font-semibold">New Board</button>
        </div>
      </div>

      ${activeCell ? (() => {
        const target = TERM_BY_ID[activeCell.termId];
        const answered = st.picked !== null;
        const isRight = st.picked === activeCell.termId;
        return `
          <div class="max-w-3xl mx-auto space-y-4 py-2">
            <div class="${isDD ? 'cafe-teal-card' : 'cafe-card'} rounded-2xl p-5 sm:p-6 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold uppercase tracking-wider text-[#fffaf2]">${isDD ? '★ DAILY DOUBLE (2×) · ' : ''}${esc(activeCell.clueKind)}</span>
                <span class="px-3 py-0.5 rounded-full text-xs font-bold bg-[#2c231e] text-[#f3d2a2]">$${cellVal}</span>
              </div>
              <p class="text-sm sm:text-base leading-relaxed text-[#fffaf2]">${formatRichText(activeCell.clue)}</p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              ${activeCell.choices.map(tid => {
                const t = TERM_BY_ID[tid];
                let cls = 'cafe-espresso-soft hover:bg-[#43342c] border border-[#fffaf2]/12';
                if (answered) {
                  if (tid === activeCell.termId) cls = 'bg-[#4f7a56] border-2 border-[#a7dba9]';
                  else if (tid === st.picked) cls = 'bg-[#8f3f30] border-2 border-[#e39686]';
                  else cls = 'cafe-espresso-soft opacity-50';
                }
                return `
                  <button type="button" data-eg-act="jeop-pick" data-val="${tid}" ${answered ? 'disabled' : ''} class="text-left p-4 rounded-2xl transition ${cls}">
                    <div class="serif-display text-base font-bold text-[#fffaf2]">What is ${esc(t.name)}?</div>
                  </button>
                `;
              }).join('')}
            </div>
            ${answered ? `
              <div class="flex flex-wrap items-center justify-between gap-2 rounded-2xl p-4 ${isRight ? 'bg-[#4f7a56]/30 border border-[#a7dba9]/40' : 'bg-[#8f3f30]/30 border border-[#e39686]/40'}">
                <div class="serif-display text-sm sm:text-base font-bold text-[#fffaf2]">
                  ${isRight ? `Correct! +$${cellVal}` : `Wrong (-$${cellVal}) — Answer: ${esc(target.name)}`}
                </div>
                <button type="button" data-eg-act="jeop-back" class="btn-cream px-5 py-1.5 rounded-full text-xs font-bold">Back to Board</button>
              </div>
            ` : `<div class="text-center"><button type="button" data-eg-act="jeop-back" class="btn-ghost-cafe px-4 py-1.5 rounded-full text-xs font-semibold">Cancel</button></div>`}
          </div>
        `;
      })() : `
        <div class="overflow-x-auto">
          <div class="grid grid-cols-5 gap-2.5 min-w-[640px]">
            ${st.cols.map(col => `
              <div class="space-y-2.5">
                <div class="cafe-card rounded-2xl p-3 text-center min-h-[64px] flex items-center justify-center">
                  <span class="serif-display text-xs font-bold text-[#fffaf2] leading-tight">${esc(col.title)}</span>
                </div>
                ${col.cells.map(cell => {
                  const done = st.answered[cell.key];
                  if (done) {
                    return `<div class="rounded-2xl p-4 text-center text-xs font-semibold ${done === 'right' ? 'bg-[#4f7a56]/30 text-[#a7dba9]' : 'bg-[#2c231e]/50 text-[#d7bfa4]/50'}">${done === 'right' ? '✓' : '✗'}</div>`;
                  }
                  return `
                    <button type="button" data-eg-act="jeop-open" data-val="${cell.key}" class="w-full cafe-espresso-soft hover:bg-[#46362d] border border-[#f3d2a2]/25 rounded-2xl p-4 text-center transition">
                      <span class="serif-display text-lg font-bold text-[#f3d2a2]">$${cell.val}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            `).join('')}
          </div>
        </div>
      `}
    </div>
  `;
}

// ---------- GAME 5: SIX DEGREES OF WALTZ (DEBATE GRAPH HOP) ----------
function initDebateAdj() {
  if (extraGames.deg.adj) return;
  const adj = {};
  STUDY_DATA.authors.forEach(a => { adj[a.id] = new Set(); });
  STUDY_DATA.debateEdges.forEach(e => {
    if (adj[e.source] && adj[e.target]) {
      adj[e.source].add(e.target);
      adj[e.target].add(e.source);
    }
  });
  extraGames.deg.adj = adj;
}

function bfsPath(startId, targetId) {
  initDebateAdj();
  const adj = extraGames.deg.adj;
  const queue = [[startId]];
  const visited = new Set([startId]);
  while (queue.length) {
    const path = queue.shift();
    const curr = path[path.length - 1];
    if (curr === targetId) return path;
    for (const nxt of adj[curr]) {
      if (!visited.has(nxt)) {
        visited.add(nxt);
        queue.push([...path, nxt]);
      }
    }
  }
  return [];
}

function dealSixDegrees() {
  initDebateAdj();
  const adj = extraGames.deg.adj;
  const connectedIds = STUDY_DATA.authors.filter(a => adj[a.id].size >= 2).map(a => a.id);
  let best = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const s = connectedIds[Math.floor(Math.random() * connectedIds.length)];
    const t = connectedIds[Math.floor(Math.random() * connectedIds.length)];
    if (s === t) continue;
    const p = bfsPath(s, t);
    if (p.length >= 3 && p.length <= 5) { best = { s, t, p }; break; }
  }
  if (!best) best = { s: 'a1', t: 'a8', p: bfsPath('a1', 'a8') };
  extraGames.deg.startId = best.s;
  extraGames.deg.targetId = best.t;
  extraGames.deg.path = [best.s];
  extraGames.deg.shortest = best.p;
  extraGames.deg.won = false;
  extraGames.deg.gaveUp = false;
}

function renderSixDegreesGame() {
  const host = document.getElementById('studyExtraGameHost');
  const st = extraGames.deg;
  if (!st.startId) dealSixDegrees();
  const currId = st.path[st.path.length - 1];
  const curr = AUTHOR_BY_ID[currId];
  const target = AUTHOR_BY_ID[st.targetId];
  const neighbors = [...(st.adj[currId] || [])].map(id => AUTHOR_BY_ID[id]).filter(Boolean);
  const optimalHops = Math.max(1, st.shortest.length - 1);
  const yourHops = st.path.length - 1;

  host.innerHTML = `
    <div class="max-w-4xl mx-auto cafe-espresso rounded-3xl p-6 sm:p-7 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#fffaf2]/12">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2]">Six Degrees of Waltz · Real Debate Graph</div>
          <p class="text-xs text-[#eedcc7] mt-0.5">Hop from author to author through your Deep Dive's real <em>Who they argue with</em> links to reach the target.</p>
        </div>
        <div class="flex items-center gap-2">
          <span class="px-3 py-1 rounded-full text-xs font-bold bg-[#fffaf2] text-[#382214]">Hops: ${yourHops} (Par: ${optimalHops})</span>
          <button type="button" data-eg-act="deg-new" class="btn-cream px-3.5 py-1.5 rounded-full text-xs font-bold">New Route</button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="cafe-card rounded-2xl p-4">
          <div class="text-[10px] font-bold uppercase tracking-widest text-[#fff5e6]/80">Currently Standing At</div>
          <div class="serif-display text-lg font-bold text-[#fffaf2] mt-0.5">${esc(curr.authorName)}</div>
          <div class="text-[11px] text-[#fff5e6]/85">Unit ${curr.unitNumber}: ${esc(curr.unitName)}</div>
          <p class="text-xs text-[#fffaf2]/95 mt-1.5">${esc(curr.remember)}</p>
        </div>
        <div class="cafe-teal-card rounded-2xl p-4">
          <div class="text-[10px] font-bold uppercase tracking-widest text-[#fff5e6]/80">Target Author</div>
          <div class="serif-display text-lg font-bold text-[#fffaf2] mt-0.5">${esc(target.authorName)}</div>
          <div class="text-[11px] text-[#fff5e6]/85">Unit ${target.unitNumber}: ${esc(target.unitName)}</div>
          <p class="text-xs text-[#fffaf2]/95 mt-1.5">${esc(target.remember)}</p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 text-xs">
        <span class="font-bold text-[#f3d2a2] mr-1">Your Path:</span>
        ${st.path.map((id, i) => `
          <span class="px-2.5 py-1 rounded-full bg-[#fffaf2]/12 text-[#fffaf2] font-semibold">${esc(AUTHOR_BY_ID[id].authorName)}</span>
          ${i < st.path.length - 1 ? '<span class="text-[#f3d2a2]">→</span>' : ''}
        `).join('')}
      </div>

      ${(st.won || st.gaveUp) ? `
        <div class="rounded-2xl p-5 space-y-3 ${st.won ? 'bg-[#4f7a56]/30 border border-[#a7dba9]/40' : 'cafe-espresso-soft'}">
          <div class="serif-display text-lg font-bold text-[#fffaf2]">
            ${st.won ? `Reached ${esc(target.authorName)} in ${yourHops} hop${yourHops > 1 ? 's' : ''}!` : 'Shortest Debate Path:'}
          </div>
          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            <span class="font-bold text-[#a7dba9] mr-1">Optimal (${optimalHops} hops):</span>
            ${st.shortest.map((id, i) => `
              <button type="button" data-jump-author="${id}" class="jump-author-btn px-2.5 py-1 rounded-full bg-[#fffaf2] text-[#382214] font-bold">${esc(AUTHOR_BY_ID[id].authorName)}</button>
              ${i < st.shortest.length - 1 ? '<span class="text-[#a7dba9]">→</span>' : ''}
            `).join('')}
          </div>
        </div>
      ` : `
        <div class="space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2]">Debates &amp; Links from ${esc(curr.authorName)} (${neighbors.length})</div>
            <div class="flex gap-2">
              ${st.path.length > 1 ? '<button type="button" data-eg-act="deg-undo" class="btn-ghost-cafe px-3 py-1 rounded-full text-xs">Step Back</button>' : ''}
              <button type="button" data-eg-act="deg-reveal" class="btn-ghost-cafe px-3 py-1 rounded-full text-xs">Show Shortest Path</button>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            ${neighbors.map(n => {
              const isTarget = n.id === st.targetId;
              return `
                <button type="button" data-eg-act="deg-hop" data-val="${n.id}" class="text-left p-3.5 rounded-2xl transition ${isTarget ? 'cafe-teal-card ring-2 ring-[#fffaf2]' : 'cafe-espresso-soft hover:bg-[#46362d] border border-[#fffaf2]/12'}">
                  <div class="serif-display text-sm font-bold text-[#fffaf2]">${esc(n.authorName)}</div>
                  <div class="text-[11px] text-[#eedcc7] mt-0.5">Unit ${n.unitNumber}: ${esc(n.unitName)}</div>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      `}
    </div>
  `;
}

// ---------- GAME 6: DON'T SPILL THE ESPRESSO (TERM HANGMAN) ----------
function dealHangman() {
  const t = STUDY_DATA.terms[Math.floor(Math.random() * STUDY_DATA.terms.length)];
  extraGames.hang = { term: t, guessed: [], wrong: 0, maxWrong: 6, won: false, lost: false };
}

function guessHangmanLetter(ch) {
  const st = extraGames.hang;
  if (!st.term || st.won || st.lost) return;
  const letter = ch.toUpperCase();
  if (st.guessed.includes(letter)) return;
  st.guessed.push(letter);
  const upperName = st.term.name.toUpperCase();
  if (!upperName.includes(letter)) {
    st.wrong += 1;
    if (st.wrong >= st.maxWrong) st.lost = true;
  } else {
    const allFound = [...upperName].every(c => !/[A-Z]/.test(c) || st.guessed.includes(c));
    if (allFound) st.won = true;
  }
  renderHangmanGame();
}

function renderHangmanGame() {
  const host = document.getElementById('studyExtraGameHost');
  if (!extraGames.hang.term) dealHangman(); // dealHangman replaces extraGames.hang, so read it after
  const st = extraGames.hang;
  const t = st.term;
  const sipsLeft = Math.max(0, st.maxWrong - st.wrong);
  const fillHeight = Math.round((sipsLeft / st.maxWrong) * 58);
  const fillY = 82 - fillHeight;
  const upperName = t.name.toUpperCase();
  const clue = maskTermName(t.bullets[0], t);

  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  host.innerHTML = `
    <div class="max-w-3xl mx-auto cafe-espresso rounded-3xl p-6 sm:p-8 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#fffaf2]/12">
        <div>
          <div class="text-[11px] font-bold uppercase tracking-widest text-[#f3d2a2]">Don't Spill the Espresso · Term Spelling</div>
          <p class="text-xs text-[#eedcc7] mt-0.5">Spell the exact exam ID term before your 6 sips of espresso run dry. You can click or type letters.</p>
        </div>
        <button type="button" data-eg-act="hang-new" class="btn-cream px-4 py-1.5 rounded-full text-xs font-bold">New Term</button>
      </div>

      <div class="flex flex-col sm:flex-row items-center gap-6">
        <div class="shrink-0 flex flex-col items-center">
          <svg width="110" height="104" viewBox="0 0 110 104" aria-label="Espresso cup level">
            <defs>
              <clipPath id="cupClip"><rect x="20" y="24" width="56" height="58" rx="10" /></clipPath>
            </defs>
            <rect x="20" y="24" width="56" height="58" rx="10" fill="#1b120d" stroke="#fffaf2" stroke-width="3" />
            <rect x="20" y="${fillY}" width="56" height="${fillHeight}" fill="#8f542e" clip-path="url(#cupClip)" />
            ${sipsLeft > 0 ? `<ellipse cx="48" cy="${fillY}" rx="26" ry="3.5" fill="#e6b16a" clip-path="url(#cupClip)" />` : ''}
            <path d="M76 34 C92 34, 92 64, 76 64" fill="none" stroke="#fffaf2" stroke-width="3" stroke-linecap="round" />
            <line x1="12" y1="88" x2="86" y2="88" stroke="#eedcc7" stroke-width="3" stroke-linecap="round" />
          </svg>
          <span class="text-xs font-bold ${sipsLeft <= 2 ? 'text-[#e39686]' : 'text-[#f3d2a2]'}">${sipsLeft} / 6 sips left</span>
        </div>

        <div class="flex-1 space-y-3 w-full">
          <div class="cafe-card rounded-2xl p-4 space-y-1">
            <div class="text-[10px] font-bold uppercase tracking-widest text-[#fff5e6]/85">§${t.sectionNumber} ${esc(t.sectionName)} ${t.isInstitution ? '· Institution' : ''}</div>
            <p class="text-xs sm:text-sm text-[#fffaf2] leading-relaxed">${formatRichText(clue)}</p>
          </div>
          <div class="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 py-2">
            ${[...upperName].map(c => {
              if (c === ' ') return '<span class="w-4"></span>';
              if (!/[A-Z]/.test(c)) return `<span class="serif-display text-lg font-bold text-[#f3d2a2] px-1">${esc(c)}</span>`;
              const show = st.guessed.includes(c) || st.lost;
              return `<span class="w-8 h-10 rounded-xl flex items-center justify-center serif-display text-lg font-bold border-b-2 ${show ? (st.lost && !st.guessed.includes(c) ? 'bg-[#8f3f30]/50 text-[#ffd2c8] border-[#e39686]' : 'bg-[#fffaf2]/15 text-[#fffaf2] border-[#f3d2a2]') : 'bg-[#1f1612] text-transparent border-[#eedcc7]/40'}">${show ? c : '_'}</span>`;
            }).join('')}
          </div>
        </div>
      </div>

      ${(st.won || st.lost) ? `
        <div class="rounded-2xl p-4 sm:p-5 space-y-2.5 ${st.won ? 'bg-[#4f7a56]/30 border border-[#a7dba9]/40' : 'bg-[#8f3f30]/30 border border-[#e39686]/40'}">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="serif-display text-base font-bold text-[#fffaf2]">
              ${st.won ? `Cup saved! It's ${esc(t.name)}.` : `Mug ran dry — the term was ${esc(t.name)}.`}
            </div>
            <div class="flex gap-2">
              <button type="button" data-jump-term="${t.id}" class="jump-term-id-btn btn-ghost-cafe px-3.5 py-1.5 rounded-full text-xs font-semibold">Open Term Page</button>
              <button type="button" data-eg-act="hang-new" class="btn-cream px-4 py-1.5 rounded-full text-xs font-bold">Play Again →</button>
            </div>
          </div>
          ${(t.deepDive && t.deepDive.remember) ? `<p class="text-xs sm:text-sm text-[#fff5e6]"><strong>Remember:</strong> ${formatRichText(t.deepDive.remember)}</p>` : ''}
        </div>
      ` : `
        <div class="flex flex-wrap justify-center gap-1.5 pt-1">
          ${alpha.map(ch => {
            const used = st.guessed.includes(ch);
            const hit = used && upperName.includes(ch);
            let cls = 'cafe-espresso-soft hover:bg-[#4a3930] text-[#fffaf2] border border-[#fffaf2]/15';
            if (used) cls = hit ? 'bg-[#4f7a56] text-white opacity-75' : 'bg-[#8f3f30]/60 text-[#eedcc7]/60 opacity-50';
            return `<button type="button" data-eg-act="hang-key" data-val="${ch}" ${used ? 'disabled' : ''} class="w-9 h-10 rounded-xl text-xs font-bold transition ${cls}">${ch}</button>`;
          }).join('')}
        </div>
      `}
    </div>
  `;
}

// ---------- GAME 7: BARISTA BLITZ (60s SERVE OR SEND BACK) ----------
function nextBlitzCard() {
  const isAuthorCard = Math.random() < 0.55;
  const isTrue = Math.random() < 0.5;
  if (isAuthorCard) {
    const a = STUDY_DATA.authors[Math.floor(Math.random() * STUDY_DATA.authors.length)];
    const claimAuthor = isTrue ? a : STUDY_DATA.authors.filter(x => x.id !== a.id)[Math.floor(Math.random() * (STUDY_DATA.authors.length - 1))];
    extraGames.blitz.card = {
      tag: 'Author ↔ Remember Line',
      title: a.authorName,
      sub: `Unit ${a.unitNumber}: ${a.unitName}`,
      claim: claimAuthor.remember,
      isTrue,
      truthText: `${a.authorName}: ${a.remember}`,
    };
  } else {
    const t = STUDY_DATA.terms[Math.floor(Math.random() * STUDY_DATA.terms.length)];
    const wrongSec = STUDY_DATA.termSections.filter(s => s.number !== t.sectionNumber)[Math.floor(Math.random() * (STUDY_DATA.termSections.length - 1))];
    const shownSec = isTrue ? `§${t.sectionNumber} ${t.sectionName}` : `§${wrongSec.number} ${wrongSec.name}`;
    extraGames.blitz.card = {
      tag: 'ID Term ↔ Exam Section',
      title: t.name,
      sub: 'Does this term belong to this section?',
      claim: shownSec,
      isTrue,
      truthText: `${t.name} is in §${t.sectionNumber} ${t.sectionName}`,
    };
  }
}

function startBaristaBlitz() {
  stopBlitzTimer();
  extraGames.blitz = { running: true, done: false, timeLeft: 60, timerId: null, score: 0, combo: 0, bestCombo: 0, right: 0, total: 0, card: null, feedback: '' };
  nextBlitzCard();
  extraGames.blitz.timerId = setInterval(() => {
    if (state.view !== 'study' || state.studySubMode !== 'barista') {
      stopBlitzTimer();
      return;
    }
    extraGames.blitz.timeLeft -= 1;
    if (extraGames.blitz.timeLeft <= 0) {
      extraGames.blitz.timeLeft = 0;
      extraGames.blitz.done = true;
      stopBlitzTimer();
    }
    renderBaristaBlitzGame();
  }, 1000);
  renderBaristaBlitzGame();
}

function answerBlitz(userSaysTrue) {
  const st = extraGames.blitz;
  if (!st.running || !st.card) return;
  st.total += 1;
  if (userSaysTrue === st.card.isTrue) {
    st.right += 1;
    st.combo += 1;
    if (st.combo > st.bestCombo) st.bestCombo = st.combo;
    const mult = Math.min(4, 1 + Math.floor(st.combo / 3));
    st.score += 10 * mult;
    st.feedback = `✓ Served! +${10 * mult} pts`;
  } else {
    st.combo = 0;
    st.feedback = `✗ Actually: ${st.card.truthText}`;
  }
  nextBlitzCard();
  renderBaristaBlitzGame();
}

function renderBaristaBlitzGame() {
  const host = document.getElementById('studyExtraGameHost');
  const st = extraGames.blitz;
  const mult = Math.min(4, 1 + Math.floor(st.combo / 3));

  if (!st.running && !st.done) {
    host.innerHTML = `
      <div class="max-w-2xl mx-auto cafe-espresso rounded-3xl p-8 text-center space-y-5">
        <div class="text-xs font-bold uppercase tracking-widest text-[#f3d2a2]">Barista Blitz · 60-Second Combo</div>
        <h3 class="serif-display text-3xl font-bold text-[#fffaf2]">Serve or Send Back?</h3>
        <p class="text-sm text-[#eedcc7] max-w-md mx-auto leading-relaxed">Orders fly across the counter pairing an Author with a <em>Remember</em> line, or an ID Term with a Section. Tap <strong>Serve ✓</strong> if it's true or <strong>Send Back ✗</strong> if it's mixed up. Build streaks for up to a 4× combo!</p>
        <button type="button" data-eg-act="blitz-start" class="btn-cream px-8 py-3 rounded-full text-sm font-bold">Start 60-Second Rush</button>
      </div>
    `;
    return;
  }

  if (st.done) {
    host.innerHTML = `
      <div class="max-w-2xl mx-auto cafe-espresso rounded-3xl p-8 text-center space-y-5">
        <div class="text-xs font-bold uppercase tracking-widest text-[#8ad0c0]">Shift Complete!</div>
        <h3 class="serif-display text-3xl font-bold text-[#fffaf2]">Final Score: ${st.score}</h3>
        <div class="flex flex-wrap justify-center gap-3 text-xs">
          <span class="px-4 py-1.5 rounded-full bg-[#fffaf2]/12 text-[#fffaf2] font-semibold">Accuracy: ${st.right} / ${st.total}</span>
          <span class="px-4 py-1.5 rounded-full bg-[#6d9e74] text-white font-semibold">Best Streak: ${st.bestCombo}</span>
        </div>
        <button type="button" data-eg-act="blitz-start" class="btn-cream px-7 py-2.5 rounded-full text-sm font-bold">Run Another Shift</button>
      </div>
    `;
    return;
  }

  const c = st.card;
  host.innerHTML = `
    <div class="max-w-2xl mx-auto cafe-espresso rounded-3xl p-6 sm:p-8 space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#fffaf2]/12">
        <div class="flex items-center gap-2">
          <span class="px-3.5 py-1 rounded-full text-xs font-bold ${st.timeLeft <= 10 ? 'bg-[#b85a46] text-white' : 'bg-[#fffaf2] text-[#382214]'}">${st.timeLeft}s</span>
          <span class="px-3 py-1 rounded-full text-xs font-bold bg-[#fffaf2]/15 text-[#f3d2a2]">Score: ${st.score}</span>
          ${st.combo >= 2 ? `<span class="px-3 py-1 rounded-full text-xs font-bold bg-[#6d9e74] text-white">${st.combo} Streak (${mult}×)</span>` : ''}
        </div>
        <button type="button" data-eg-act="blitz-stop" class="btn-ghost-cafe px-3 py-1 rounded-full text-xs">End Early</button>
      </div>

      <div class="cafe-card rounded-3xl p-6 text-center space-y-3">
        <div class="text-[11px] font-bold uppercase tracking-widest text-[#fff5e6]/80">${esc(c.tag)}</div>
        <h3 class="serif-display text-2xl sm:text-3xl font-bold text-[#fffaf2]">${esc(c.title)}</h3>
        <div class="text-xs text-[#fff5e6]/80">${esc(c.sub)}</div>
        <div class="bg-[#2c231e]/80 rounded-2xl p-4 text-sm sm:text-base font-medium text-[#fffaf2] leading-relaxed">${esc(c.claim)}</div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <button type="button" data-eg-act="blitz-ans" data-val="false" class="py-3.5 rounded-2xl text-sm font-bold bg-[#8f3f30] hover:bg-[#a64b3a] text-white transition">Send Back ✗ (False)</button>
        <button type="button" data-eg-act="blitz-ans" data-val="true" class="py-3.5 rounded-2xl text-sm font-bold bg-[#4f7a56] hover:bg-[#5e8f66] text-white transition">Serve ✓ (True)</button>
      </div>

      ${st.feedback ? `<div class="text-center text-xs text-[#eedcc7] truncate">${esc(st.feedback)}</div>` : ''}
    </div>
  `;
}

function handleExtraGameAction(act, val) {
  if (act === 'esc-clue') {
    if (extraGames.esc.cluesShown < 3) extraGames.esc.cluesShown += 1;
    renderEscalatorGame();
  } else if (act === 'esc-pick' && extraGames.esc.picked === null) {
    extraGames.esc.picked = val;
    if (val === extraGames.esc.q.targetId) extraGames.esc.score += Math.max(1, 4 - extraGames.esc.cluesShown);
    renderEscalatorGame();
  } else if (act === 'esc-next') {
    buildEscalatorQ();
    renderEscalatorGame();
  } else if (act === 'inst-pick' && extraGames.inst.picked === null) {
    extraGames.inst.picked = val;
    if (val === extraGames.inst.q.targetId) { extraGames.inst.score += 1; extraGames.inst.streak += 1; }
    else extraGames.inst.streak = 0;
    renderInstBlitzGame();
  } else if (act === 'inst-next') {
    buildInstBlitzQ();
    renderInstBlitzGame();
  } else if (act === 'conn-new') {
    dealConnectionsBoard();
    renderConnectionsGame();
  } else if (act === 'conn-shuffle') {
    extraGames.conn.tiles = shuffleArray(extraGames.conn.tiles);
    renderConnectionsGame();
  } else if (act === 'conn-clear') {
    extraGames.conn.selected = [];
    extraGames.conn.msg = '';
    renderConnectionsGame();
  } else if (act === 'conn-tile') {
    const sel = extraGames.conn.selected;
    const idx = sel.indexOf(val);
    if (idx >= 0) sel.splice(idx, 1);
    else if (sel.length < 4) sel.push(val);
    extraGames.conn.msg = '';
    renderConnectionsGame();
  } else if (act === 'conn-submit' && extraGames.conn.selected.length === 4) {
    const st = extraGames.conn;
    const pickedTiles = st.selected.map(id => st.tiles.find(t => t.id === id)).filter(Boolean);
    const counts = {};
    pickedTiles.forEach(t => { counts[t.groupId] = (counts[t.groupId] || 0) + 1; });
    const maxCount = Math.max(...Object.values(counts));
    if (maxCount === 4) {
      const gid = pickedTiles[0].groupId;
      const grp = st.groups.find(g => g.id === gid);
      if (grp) st.solved.push(grp);
      st.selected = [];
      st.msg = `Matched: ${grp.title}`;
    } else {
      st.mistakes -= 1;
      st.msg = maxCount === 3 ? 'One away! 3 of those belong together.' : 'Not a group — try again.';
      if (st.mistakes <= 0) {
        st.over = true;
        const doneIds = new Set(st.solved.map(g => g.id));
        st.groups.forEach(g => { if (!doneIds.has(g.id)) st.solved.push(g); });
      }
      st.selected = [];
    }
    renderConnectionsGame();
  } else if (act === 'jeop-new') {
    dealJeopardyBoard();
    renderJeopardyGame();
  } else if (act === 'jeop-open') {
    const cell = extraGames.jeop.cols.flatMap(c => c.cells).find(c => c.key === val);
    if (cell) { extraGames.jeop.active = cell; extraGames.jeop.picked = null; }
    renderJeopardyGame();
  } else if (act === 'jeop-pick' && extraGames.jeop.picked === null && extraGames.jeop.active) {
    const st = extraGames.jeop;
    const cell = st.active;
    const pts = cell.key === st.ddKey ? cell.val * 2 : cell.val;
    st.picked = val;
    if (val === cell.termId) { st.score += pts; st.answered[cell.key] = 'right'; }
    else { st.score -= pts; st.answered[cell.key] = 'wrong'; }
    renderJeopardyGame();
  } else if (act === 'jeop-back') {
    extraGames.jeop.active = null;
    extraGames.jeop.picked = null;
    renderJeopardyGame();
  } else if (act === 'deg-new') {
    dealSixDegrees();
    renderSixDegreesGame();
  } else if (act === 'deg-hop') {
    const st = extraGames.deg;
    st.path.push(val);
    if (val === st.targetId) st.won = true;
    renderSixDegreesGame();
  } else if (act === 'deg-undo') {
    if (extraGames.deg.path.length > 1) extraGames.deg.path.pop();
    renderSixDegreesGame();
  } else if (act === 'deg-reveal') {
    extraGames.deg.gaveUp = true;
    renderSixDegreesGame();
  } else if (act === 'hang-new') {
    dealHangman();
    renderHangmanGame();
  } else if (act === 'hang-key') {
    guessHangmanLetter(val);
  } else if (act === 'blitz-start') {
    startBaristaBlitz();
  } else if (act === 'blitz-stop') {
    stopBlitzTimer();
    extraGames.blitz.done = true;
    renderBaristaBlitzGame();
  } else if (act === 'blitz-ans') {
    answerBlitz(val === 'true');
  }
}


// ==================== NAVIGATION HELPERS ====================
function switchView(v) {
  state.view = v;
  updateNavUI();
  if (v === 'terms') renderTermsView();
  else if (v === 'authors') renderAuthorsView();
  else if (v === 'compare') renderCompareView();
  else if (v === 'map') renderDebateMap();
  else if (v === 'study') renderStudyView();
  lucide.createIcons();
}

function jumpToAuthor(aid) {
  state.selectedAuthorId = aid;
  state.authorUnit = 'all';
  state.authorFilter = 'all';
  document.getElementById('authorUnitFilter').value = 'all';
  switchView('authors');
  const row = document.querySelector(`.author-row[data-author-id="${aid}"]`);
  if (row) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function jumpToTerm(tid) {
  state.selectedTermId = tid;
  state.termSection = 'all';
  state.termFilter = 'all';
  document.getElementById('termSectionFilter').value = 'all';
  switchView('terms');
  const row = document.querySelector(`.term-row[data-term-id="${tid}"]`);
  if (row) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ==================== INIT & EVENT LISTENERS ====================
function initDropdowns() {
  const secSel = document.getElementById('termSectionFilter');
  STUDY_DATA.termSections.forEach(s => {
    const count = STUDY_DATA.terms.filter(t => t.sectionNumber === s.number).length;
    const opt = document.createElement('option');
    opt.value = String(s.number);
    opt.textContent = `§${s.number} ${s.name} (${count})`;
    secSel.appendChild(opt);
  });

  const unitSel = document.getElementById('authorUnitFilter');
  const mapUnitSel = document.getElementById('mapUnitFilter');
  STUDY_DATA.units.forEach(u => {
    const count = STUDY_DATA.authors.filter(a => a.unitNumber === u.number).length;
    const o1 = document.createElement('option');
    o1.value = String(u.number);
    o1.textContent = `Unit ${u.number}: ${u.name} (${count})`;
    unitSel.appendChild(o1);

    const o2 = document.createElement('option');
    o2.value = String(u.number);
    o2.textContent = `Unit ${u.number}: ${u.name}`;
    mapUnitSel.appendChild(o2);
  });

  const cmpA = document.getElementById('compareSelectA');
  const cmpB = document.getElementById('compareSelectB');
  STUDY_DATA.authors.forEach(a => {
    const label = `U${a.unitNumber} · ${a.authorName} — ${a.workTitle.slice(0, 42)}`;
    const oA = document.createElement('option');
    oA.value = a.id; oA.textContent = label;
    cmpA.appendChild(oA);
    const oB = document.createElement('option');
    oB.value = a.id; oB.textContent = label;
    cmpB.appendChild(oB);
  });
}

function bindEvents() {
  document.getElementById('mainNav').addEventListener('click', e => {
    const btn = e.target.closest('.nav-btn');
    if (btn) switchView(btn.dataset.view);
  });

  document.getElementById('tierCoreBtn').addEventListener('click', () => {
    state.tier = 'core'; updateTierUI(); switchView(state.view);
  });
  document.getElementById('tierWiderBtn').addEventListener('click', () => {
    state.tier = 'wider'; updateTierUI(); switchView(state.view);
  });

  document.getElementById('themeToggleBtn').addEventListener('click', () => {
    state.darkMode = !state.darkMode;
    applyTheme();
    applyMotion();
    if (state.view === 'map') renderDebateMap();
  });

  document.getElementById('motionToggleBtn').addEventListener('click', () => {
    state.motionPaused = !state.motionPaused;
    applyMotion();
  });

  document.getElementById('dismissNoticeBtn').addEventListener('click', () => {
    state.noticeDismissed = true;
    document.getElementById('sourceNoticeBar').classList.add('hidden');
  });

  const searchInput = document.getElementById('globalSearch');
  const clearBtn = document.getElementById('clearSearchBtn');
  searchInput.addEventListener('input', () => {
    state.search = searchInput.value;
    clearBtn.classList.toggle('hidden', !state.search);
    if (state.view === 'terms') renderTermsView();
    else if (state.view === 'authors') renderAuthorsView();
  });
  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    state.search = '';
    clearBtn.classList.add('hidden');
    if (state.view === 'terms') renderTermsView();
    else if (state.view === 'authors') renderAuthorsView();
  });

  document.getElementById('termSectionFilter').addEventListener('change', e => {
    state.termSection = e.target.value; renderTermsView();
  });
  document.getElementById('termQuickFilters').addEventListener('click', e => {
    const btn = e.target.closest('.tf-btn');
    if (btn) { state.termFilter = btn.dataset.tfilter; renderTermsView(); }
  });

  document.getElementById('authorUnitFilter').addEventListener('change', e => {
    state.authorUnit = e.target.value; renderAuthorsView();
  });
  document.getElementById('authorQuickFilters').addEventListener('click', e => {
    const btn = e.target.closest('.af-btn');
    if (btn) { state.authorFilter = btn.dataset.afilter; renderAuthorsView(); }
  });

  document.getElementById('compareSelectA').addEventListener('change', e => {
    state.compareA = e.target.value; renderCompareView();
  });
  document.getElementById('compareSelectB').addEventListener('change', e => {
    state.compareB = e.target.value; renderCompareView();
  });
  document.getElementById('comparePresets').addEventListener('click', e => {
    const btn = e.target.closest('.preset-btn');
    if (btn) {
      const [a, b] = btn.dataset.pair.split(',');
      state.compareA = a; state.compareB = b;
      renderCompareView();
    }
  });

  document.getElementById('mapUnitFilter').addEventListener('change', e => {
    state.mapUnit = e.target.value; renderDebateMap();
  });
  document.getElementById('mapResetBtn').addEventListener('click', () => {
    state.mapUnit = 'all';
    document.getElementById('mapUnitFilter').value = 'all';
    renderDebateMap();
  });


  document.getElementById('fcPrevBtn').addEventListener('click', () => {
    if (!state.fcOrder.length) return;
    state.fcIndex = (state.fcIndex - 1 + state.fcOrder.length) % state.fcOrder.length;
    state.fcRevealed = false;
    renderFlashcard();
  });
  document.getElementById('fcNextBtn').addEventListener('click', () => {
    if (!state.fcOrder.length) return;
    state.fcIndex = (state.fcIndex + 1) % state.fcOrder.length;
    state.fcRevealed = false;
    renderFlashcard();
  });
  document.getElementById('fcShuffleBtn').addEventListener('click', () => {
    for (let i = state.fcOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.fcOrder[i], state.fcOrder[j]] = [state.fcOrder[j], state.fcOrder[i]];
    }
    state.fcIndex = 0; state.fcRevealed = false;
    renderFlashcard();
  });
  document.getElementById('drawNewExamBtn').addEventListener('click', () => {
    drawExamTerms(); renderExamSimulator();
  });

  document.querySelector('main').addEventListener('click', e => {
    const tRow = e.target.closest('.term-row');
    if (tRow) {
      state.selectedTermId = tRow.dataset.termId;
      renderTermsView();
      return;
    }
    const tMode = e.target.closest('.term-mode-btn');
    if (tMode) {
      state.termDetailMode = tMode.dataset.termMode;
      renderTermDetail(TERM_BY_ID[state.selectedTermId]);
      lucide.createIcons();
      return;
    }
    const aRow = e.target.closest('.author-row');
    if (aRow) {
      state.selectedAuthorId = aRow.dataset.authorId;
      renderAuthorsView();
      return;
    }
    const jumpByName = e.target.closest('.jump-term-btn');
    if (jumpByName) {
      const found = STUDY_DATA.terms.find(t => t.name === jumpByName.dataset.openTermName);
      if (found) jumpToTerm(found.id);
      return;
    }
    const jumpTid = e.target.closest('.jump-term-id-btn');
    if (jumpTid) {
      jumpToTerm(jumpTid.dataset.jumpTerm);
      return;
    }
    const jumpAid = e.target.closest('.jump-author-btn');
    if (jumpAid) {
      jumpToAuthor(jumpAid.dataset.jumpAuthor);
      return;
    }
    const inlineTier = e.target.closest('.inline-tier-btn');
    if (inlineTier) {
      state.tier = inlineTier.dataset.setTier;
      updateTierUI();
      switchView(state.view);
      return;
    }

    const cmpBtn = e.target.closest('.compare-from-detail-btn');
    if (cmpBtn) {
      const id = cmpBtn.dataset.compareAuthor;
      state.compareA = id;
      const a = AUTHOR_BY_ID[id];
      state.compareB = (a && a.connectedAuthors[0]) ? a.connectedAuthors[0] : (id === 'a1' ? 'a3' : 'a1');
      switchView('compare');
      return;
    }
    const mapLeg = e.target.closest('.map-legend-btn');
    if (mapLeg) {
      const u = mapLeg.dataset.mapUnit;
      state.mapUnit = state.mapUnit === u ? 'all' : u;
      document.getElementById('mapUnitFilter').value = state.mapUnit;
      renderDebateMap();
      return;
    }
    const mapFocus = e.target.closest('.map-focus-btn');
    if (mapFocus) {
      state.mapSelectedId = mapFocus.dataset.mapFocus;
      renderDebateMap();
      return;
    }
    if (e.target.closest('#fcRevealBtn')) {
      state.fcRevealed = true;
      renderFlashcard();
      return;
    }

    if (e.target.closest('#fcStillLearningBtn')) {
      state.fcIndex = (state.fcIndex + 1) % state.fcOrder.length;
      state.fcRevealed = false;
      renderFlashcard();
      return;
    }
    const exPick = e.target.closest('.exam-pick-btn');
    if (exPick) {
      const tid = exPick.dataset.examPick;
      const idx = state.examSelectedIds.indexOf(tid);
      if (idx >= 0) state.examSelectedIds.splice(idx, 1);
      else if (state.examSelectedIds.length < 8) state.examSelectedIds.push(tid);
      renderExamSimulator();
      return;
    }
    const exRev = e.target.closest('.exam-reveal-btn');
    if (exRev) {
      const tid = exRev.dataset.examReveal;
      state.examRevealed[tid] = !state.examRevealed[tid];
      renderExamSimulator();
      return;
    }
    const qChoice = e.target.closest('.quiz-choice-btn');
    if (qChoice && state.quizSelectedId === null) {
      const aid = qChoice.dataset.quizChoice;
      state.quizSelectedId = aid;
      if (aid === state.quizQuestion.targetId) state.quizStreak += 1;
      else state.quizStreak = 0;
      renderQuizGame();
      return;
    }
    if (e.target.closest('#quizNextBtn') || e.target.closest('#quizSkipBtn')) {
      buildQuizQuestion();
      renderQuizGame();
      return;
    }
    if (e.target.closest('#dealMatchBtn') || e.target.closest('#dealMatchDoneBtn')) {
      dealMatchBoard();
      renderMatchGame();
      return;
    }
    const mLeft = e.target.closest('.match-left-btn');
    if (mLeft && !state.matchWrongPair) {
      state.matchSelectedLeft = mLeft.dataset.matchLeft;
      if (state.matchSelectedRight) evaluateMatchSelection();
      else renderMatchGame();
      return;
    }
    const mRight = e.target.closest('.match-right-btn');
    if (mRight && !state.matchWrongPair) {
      state.matchSelectedRight = mRight.dataset.matchRight;
      if (state.matchSelectedLeft) evaluateMatchSelection();
      else renderMatchGame();
      return;
    }
    const smBtn = e.target.closest('.study-mode-btn');
    if (smBtn) {
      state.studySubMode = smBtn.dataset.studyMode;
      renderStudyView();
      return;
    }
    const egBtn = e.target.closest('[data-eg-act]');
    if (egBtn) {
      handleExtraGameAction(egBtn.dataset.egAct, egBtn.dataset.val || '');
      return;
    }
  });

  document.querySelector('main').addEventListener('change', e => {
    if (e.target.id === 'fcDeckTypeSelect') {
      state.fcDeckType = e.target.value;
      state.fcScope = 'all';
      buildFlashcardDeck();
      renderStudyView();
    } else if (e.target.id === 'fcScopeSelect') {
      state.fcScope = e.target.value;
      buildFlashcardDeck();
      renderStudyView();
    } else if (e.target.id === 'quizPromptTypeSelect') {
      state.quizPromptType = e.target.value;
      buildQuizQuestion();
      renderQuizGame();
    } else if (e.target.id === 'quizScopeSelect') {
      state.quizScope = e.target.value;
      buildQuizQuestion();
      renderQuizGame();
    } else if (e.target.id === 'matchDeckTypeSelect') {
      state.matchDeckType = e.target.value;
      state.matchScope = 'all';
      dealMatchBoard();
      renderStudyView();
    } else if (e.target.id === 'matchScopeSelect') {
      state.matchScope = e.target.value;
      dealMatchBoard();
      renderMatchGame();
    } else if (e.target.id === 'escScopeSelect') {
      extraGames.esc.scope = e.target.value;
      buildEscalatorQ();
      renderEscalatorGame();
    } else if (e.target.id === 'instModeSelect') {
      extraGames.inst.mode = e.target.value;
      buildInstBlitzQ();
      renderInstBlitzGame();
    } else if (e.target.id === 'connDeckSelect') {
      extraGames.conn.deck = e.target.value;
      dealConnectionsBoard();
      renderConnectionsGame();
    }
  });
  document.querySelector('main').addEventListener('input', e => {
    if (e.target.classList.contains('exam-note-input')) {
      state.examNotes[e.target.dataset.examNote] = e.target.value;
    }
  });

  document.addEventListener('keydown', e => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    if (state.view === 'study' && state.studySubMode === 'hangman') {
      if (/^[a-zA-Z]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
        guessHangmanLetter(e.key);
      }
      return;
    }
    if (state.view !== 'study' || state.studySubMode !== 'flashcards') return;
    if (e.code === 'Space') {
      e.preventDefault();
      state.fcRevealed = !state.fcRevealed;
      renderFlashcard();
    } else if (e.key === 'ArrowRight') {
      if (!state.fcOrder.length) return;
      state.fcIndex = (state.fcIndex + 1) % state.fcOrder.length;
      state.fcRevealed = false;
      renderFlashcard();
    } else if (e.key === 'ArrowLeft') {
      if (!state.fcOrder.length) return;
      state.fcIndex = (state.fcIndex - 1 + state.fcOrder.length) % state.fcOrder.length;
      state.fcRevealed = false;
      renderFlashcard();
    }
  });
}

applyTheme();
applyMotion(); // honor a saved "Pause Motion" choice or the OS reduced-motion setting on load
initDropdowns();
buildFlashcardDeck();
updateTierUI();
bindEvents();
switchView('terms');
