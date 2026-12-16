/**
 * Sonu Shivhare Portfolio — Stage 4.0 Client Controller
 * Handles 3D Vanta wave lifecycle, Hero-to-Panel routing, accessible tabs,
 * mobile drawer focus management, case study <dialog>, and clipboard copy.
 */

const VALID_SECTIONS = new Set(['about', 'resume', 'projects', 'contact']);
const EMAIL_ADDRESS = 'sonushivhare89@gmail.com';

const dataNode = document.getElementById('portfolio-data');
let PORTFOLIO_DATA = { pipeline: {}, projects: {} };
if (dataNode) {
  try {
    PORTFOLIO_DATA = JSON.parse(dataNode.textContent);
  } catch {
    PORTFOLIO_DATA = { pipeline: {}, projects: {} };
  }
}

const body = document.body;
const skipLinkEl = document.querySelector('.skip-link');
const headerEl = document.getElementById('header');
const mainEl = document.getElementById('main');
const wavesEl = document.getElementById('vantawaves');
const motionToggleBtn = document.getElementById('motion-toggle');
const motionToggleLabel = document.getElementById('motion-toggle-label');
const mobileMotionToggleBtn = document.getElementById('mobile-motion-toggle');
const mobileMotionToggleLabel = document.getElementById('mobile-motion-toggle-label');
const mobileToggleBtn = document.getElementById('mobile-nav-toggle');
const mobileCloseBtn = document.getElementById('mobile-nav-close');
const mobileDrawer = document.getElementById('mobile-drawer');
const dialogEl = document.getElementById('project-dialog');
const dialogCloseBtn = document.getElementById('dialog-close');

let vantaInstance = null;
let userPausedWaves = false;
let lastTriggerEl = null;

/* ==========================================================================
   3D Vanta Waves Lifecycle (Reduced-Motion & Pause-Aware)
   ========================================================================== */
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

function updateMotionButton(paused) {
  const label = paused ? 'Resume Waves' : 'Pause Waves';
  const aria = paused ? 'Resume Waves 3D background animation' : 'Pause Waves 3D background animation';
  [
    [motionToggleBtn, motionToggleLabel],
    [mobileMotionToggleBtn, mobileMotionToggleLabel]
  ].forEach(([btn, span]) => {
    if (!btn || !span) return;
    btn.setAttribute('aria-pressed', String(paused));
    btn.setAttribute('aria-label', aria);
    span.textContent = label;
  });
}

function destroyWaves() {
  if (vantaInstance && typeof vantaInstance.destroy === 'function') {
    vantaInstance.destroy();
    vantaInstance = null;
  }
}

function initWaves() {
  if (!wavesEl || userPausedWaves || reducedMotionQuery.matches) {
    destroyWaves();
    updateMotionButton(true);
    return;
  }

  if (vantaInstance) {
    updateMotionButton(false);
    return;
  }

  if (typeof window.VANTA === 'undefined' || typeof window.VANTA.WAVES !== 'function') {
    updateMotionButton(true);
    return;
  }

  try {
    vantaInstance = window.VANTA.WAVES({
      el: wavesEl,
      mouseControls: true,
      touchControls: true,
      gyroControls: false,
      minHeight: 200.0,
      minWidth: 200.0,
      scale: 1.0,
      scaleMobile: 1.0,
      color: 0x04120c,
      shininess: 30.0,
      waveHeight: 20.0,
      waveSpeed: 0.42,
      zoom: 0.80
    });
    updateMotionButton(false);
  } catch {
    // Graceful fallback when WebGL context is unavailable
    destroyWaves();
    updateMotionButton(true);
  }
}

function handleMotionToggle() {
  userPausedWaves = !userPausedWaves;
  if (userPausedWaves) {
    destroyWaves();
    updateMotionButton(true);
  } else {
    initWaves();
  }
}

if (motionToggleBtn) motionToggleBtn.addEventListener('click', handleMotionToggle);
if (mobileMotionToggleBtn) mobileMotionToggleBtn.addEventListener('click', handleMotionToggle);

reducedMotionQuery.addEventListener('change', () => {
  if (reducedMotionQuery.matches) {
    destroyWaves();
    updateMotionButton(true);
  } else if (!userPausedWaves) {
    initWaves();
  }
});

/* ==========================================================================
   Section Panel Navigation & Hash History
   ========================================================================== */
function syncNavActive(targetId) {
  document.querySelectorAll('[data-nav]').forEach((link) => {
    const isActive = link.dataset.nav === targetId;
    link.classList.toggle('active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function showSection(sectionId, { pushHistory = true, scrollTop = true, moveFocus = false } = {}) {
  const normalized = VALID_SECTIONS.has(sectionId) ? sectionId : 'header';
  const sections = document.querySelectorAll('.panel-section');

  if (normalized === 'header') {
    body.classList.remove('has-panel');
    sections.forEach((sec) => sec.classList.remove('is-active'));
    syncNavActive('header');
    if (pushHistory && window.location.hash !== '') {
      history.pushState({ section: 'header' }, '', window.location.pathname + window.location.search);
    }
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: reducedMotionQuery.matches ? 'auto' : 'smooth' });
    }
    if (moveFocus) {
      document.querySelector('.site-title a')?.focus({ preventScroll: true });
    }
    return;
  }

  body.classList.add('has-panel');
  sections.forEach((sec) => {
    sec.classList.toggle('is-active', sec.id === normalized);
  });
  syncNavActive(normalized);

  if (pushHistory && window.location.hash !== `#${normalized}`) {
    history.pushState({ section: normalized }, '', `#${normalized}`);
  }
  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  if (moveFocus) {
    const heading = document.getElementById(`${normalized}-heading`);
    heading?.focus({ preventScroll: true });
  }
}

document.addEventListener('click', (e) => {
  const navLink = e.target.closest('[data-nav]');
  if (!navLink) return;
  e.preventDefault();
  const target = navLink.dataset.nav;
  const fromMobileDrawer = Boolean(mobileDrawer && !mobileDrawer.hidden);
  const isKeyboard = e.detail === 0;
  if (fromMobileDrawer) {
    closeMobileDrawer({ restoreFocus: false });
  }
  showSection(target, { pushHistory: true, scrollTop: true, moveFocus: isKeyboard || fromMobileDrawer });
});

if (skipLinkEl) {
  skipLinkEl.addEventListener('click', (e) => {
    e.preventDefault();
    const activePanel = document.querySelector('.panel-section.is-active');
    if (activePanel) {
      const heading = document.getElementById(`${activePanel.id}-heading`);
      heading?.focus({ preventScroll: true });
      return;
    }
    showSection('about', { pushHistory: true, scrollTop: true, moveFocus: true });
  });
}

/* ==========================================================================
   Accessible Mobile Drawer
   ========================================================================== */
function setBackgroundInert(isInert) {
  [skipLinkEl, headerEl, mainEl].forEach((node) => {
    if (node) node.inert = isInert;
  });
}

function openMobileDrawer() {
  if (!mobileDrawer || !mobileToggleBtn) return;
  mobileDrawer.hidden = false;
  body.classList.add('drawer-open');
  mobileToggleBtn.setAttribute('aria-expanded', 'true');
  setBackgroundInert(true);
  if (mobileCloseBtn) mobileCloseBtn.focus();
}

function closeMobileDrawer({ restoreFocus = true } = {}) {
  if (!mobileDrawer || !mobileToggleBtn) return;
  mobileDrawer.hidden = true;
  body.classList.remove('drawer-open');
  mobileToggleBtn.setAttribute('aria-expanded', 'false');
  setBackgroundInert(false);
  if (restoreFocus) mobileToggleBtn.focus();
}

if (mobileToggleBtn) {
  mobileToggleBtn.addEventListener('click', openMobileDrawer);
}
if (mobileCloseBtn) {
  mobileCloseBtn.addEventListener('click', () => closeMobileDrawer({ restoreFocus: true }));
}
if (mobileDrawer) {
  mobileDrawer.addEventListener('click', (e) => {
    if (e.target === mobileDrawer) closeMobileDrawer({ restoreFocus: true });
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && mobileDrawer && !mobileDrawer.hidden) {
    closeMobileDrawer({ restoreFocus: true });
  }
});

/* ==========================================================================
   Interactive Workflow Pipeline Tabs (#about)
   ========================================================================== */
const pipelineSteps = [...document.querySelectorAll('.pipeline-step')];
const pipelineDetail = document.getElementById('pipeline-detail');

function selectPipelineStep(stepId) {
  const info = PORTFOLIO_DATA.pipeline?.[stepId];
  if (!info || !pipelineDetail) return;

  let activeTabId = '';
  pipelineSteps.forEach((btn) => {
    const active = btn.dataset.pipe === stepId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
    btn.tabIndex = active ? 0 : -1;
    if (active) activeTabId = btn.id;
  });
  if (activeTabId) {
    pipelineDetail.setAttribute('aria-labelledby', activeTabId);
  }

  const heading = document.createElement('p');
  heading.className = 'pipeline-detail-title';
  heading.textContent = info.title;
  const copy = document.createElement('p');
  copy.textContent = info.text;
  pipelineDetail.replaceChildren(heading, copy);
}

pipelineSteps.forEach((btn, idx) => {
  btn.addEventListener('click', () => selectPipelineStep(btn.dataset.pipe));
  btn.addEventListener('keydown', (e) => {
    let next = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (idx + 1) % pipelineSteps.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (idx - 1 + pipelineSteps.length) % pipelineSteps.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = pipelineSteps.length - 1;
    if (next !== null) {
      e.preventDefault();
      pipelineSteps[next].focus();
      selectPipelineStep(pipelineSteps[next].dataset.pipe);
    }
  });
});

/* ==========================================================================
   Accessible Category Filter Tabs (#projects)
   ========================================================================== */
const filterTabs = [...document.querySelectorAll('.filter-tab')];
const projectsPanel = document.getElementById('projects-panel');
const projectCards = [...document.querySelectorAll('.project-card')];

function applyFilter(tabBtn) {
  const category = tabBtn.dataset.filter;
  filterTabs.forEach((btn) => {
    const active = btn === tabBtn;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
    btn.tabIndex = active ? 0 : -1;
  });

  if (projectsPanel) {
    projectsPanel.setAttribute('aria-labelledby', tabBtn.id);
  }

  projectCards.forEach((card) => {
    const show = category === 'all' || card.dataset.category === category;
    card.hidden = !show;
  });
}

filterTabs.forEach((btn, idx) => {
  btn.addEventListener('click', () => applyFilter(btn));
  btn.addEventListener('keydown', (e) => {
    let targetIdx = null;
    if (e.key === 'ArrowRight') targetIdx = (idx + 1) % filterTabs.length;
    else if (e.key === 'ArrowLeft') targetIdx = (idx - 1 + filterTabs.length) % filterTabs.length;
    else if (e.key === 'Home') targetIdx = 0;
    else if (e.key === 'End') targetIdx = filterTabs.length - 1;

    if (targetIdx !== null) {
      e.preventDefault();
      filterTabs[targetIdx].focus();
      applyFilter(filterTabs[targetIdx]);
    }
  });
});

/* ==========================================================================
   Accessible Case Study Modal (<dialog>) + #project=<slug> Deep Link
   ========================================================================== */
function renderDialogMeta(metaPairs) {
  const metaList = document.getElementById('dialog-meta');
  if (!metaList) return;
  const rows = metaPairs.map(([label, value]) => {
    const row = document.createElement('div');
    row.className = 'dialog-meta-row';
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    row.append(dt, dd);
    return row;
  });
  metaList.replaceChildren(...rows);
}

function openProjectDialog(slug, { pushHistory = true, triggerEl = null } = {}) {
  const project = PORTFOLIO_DATA.projects?.[slug];
  if (!project || !dialogEl) return;

  if (!document.getElementById('projects')?.classList.contains('is-active')) {
    showSection('projects', { pushHistory: false, scrollTop: false });
  }

  lastTriggerEl = triggerEl || document.querySelector(`[data-open-project="${slug}"]`) || document.getElementById('projects-heading');

  const thumb = document.getElementById('dialog-thumb');
  const eyebrow = document.getElementById('dialog-eyebrow');
  const title = document.getElementById('dialog-title');
  const overview = document.getElementById('dialog-overview');
  const context = document.getElementById('dialog-context');
  const tagsEl = document.getElementById('dialog-tags');
  const footerEl = document.getElementById('dialog-footer');

  if (thumb) {
    thumb.src = project.image;
    thumb.alt = `${project.title} artwork`;
    thumb.hidden = false;
  }
  if (eyebrow) eyebrow.textContent = project.category;
  if (title) title.textContent = project.title;
  if (overview) overview.textContent = project.overview;
  if (context) context.textContent = project.context;

  renderDialogMeta([
    ['Publisher', project.publisher],
    ['Status', project.status],
    ['Metrics', project.metrics],
    ['Timeline / Release', project.dates],
    ['Platforms', project.platform]
  ]);

  if (tagsEl) {
    const tagNodes = project.tags.map((tag) => {
      const li = document.createElement('li');
      li.textContent = tag;
      return li;
    });
    tagsEl.replaceChildren(...tagNodes);
  }

  if (footerEl) {
    footerEl.replaceChildren();
    if (project.storeUrl) {
      const link = document.createElement('a');
      link.href = project.storeUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'btn btn-primary btn-sm';
      link.textContent = 'View on Google Play ↗';
      footerEl.appendChild(link);
    } else {
      const note = document.createElement('span');
      note.className = 'dialog-archive-note';
      note.textContent = 'Studio archive title (original external link is offline).';
      footerEl.appendChild(note);
    }

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'btn btn-secondary btn-sm';
    doneBtn.textContent = 'Close';
    doneBtn.addEventListener('click', () => dialogEl.close());
    footerEl.appendChild(doneBtn);
  }

  if (pushHistory && window.location.hash !== `#project=${slug}`) {
    history.pushState({ section: 'projects', project: slug }, '', `#project=${slug}`);
  }

  body.classList.add('dialog-open');
  if (!dialogEl.open) {
    dialogEl.showModal();
  }
}

document.querySelectorAll('[data-open-project]').forEach((btn) => {
  btn.addEventListener('click', () => {
    openProjectDialog(btn.dataset.openProject, { pushHistory: true, triggerEl: btn });
  });
});

if (dialogCloseBtn && dialogEl) {
  dialogCloseBtn.addEventListener('click', () => dialogEl.close());
}

if (dialogEl) {
  dialogEl.addEventListener('click', (e) => {
    if (e.target === dialogEl) dialogEl.close();
  });

  dialogEl.addEventListener('close', () => {
    body.classList.remove('dialog-open');
    const thumb = document.getElementById('dialog-thumb');
    if (thumb) {
      thumb.removeAttribute('src');
      thumb.alt = '';
      thumb.hidden = true;
    }
    if (window.location.hash.startsWith('#project=')) {
      history.replaceState({ section: 'projects' }, '', '#projects');
    }
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      lastTriggerEl.focus();
    }
  });
}

/* ==========================================================================
   Copy Email with Live Status Announcement
   ========================================================================== */
const copyEmailBtn = document.getElementById('copy-email-btn');
const copyEmailStatus = document.getElementById('copy-email-status');

if (copyEmailBtn && copyEmailStatus) {
  copyEmailBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(EMAIL_ADDRESS);
      copyEmailStatus.textContent = `Copied ${EMAIL_ADDRESS}`;
    } catch {
      const helper = document.createElement('textarea');
      helper.value = EMAIL_ADDRESS;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(helper);
      copyEmailStatus.textContent = copied ? `Copied ${EMAIL_ADDRESS}` : `Email: ${EMAIL_ADDRESS}`;
    }
  });
}

/* ==========================================================================
   Initial Route Sync & Deferred 3D Waves Boot
   ========================================================================== */
function syncFromHash() {
  const hash = window.location.hash || '';
  if (hash === '#main') return;
  if (hash.startsWith('#project=')) {
    const slug = hash.slice('#project='.length);
    if (PORTFOLIO_DATA.projects?.[slug]) {
      openProjectDialog(slug, { pushHistory: false });
      return;
    }
  }
  if (dialogEl?.open) dialogEl.close();
  const target = hash.replace(/^#/, '');
  showSection(VALID_SECTIONS.has(target) ? target : 'header', { pushHistory: false, scrollTop: false });
}

window.addEventListener('popstate', syncFromHash);
window.addEventListener('hashchange', syncFromHash);

syncFromHash();

if (document.readyState !== 'loading') {
  initWaves();
} else {
  document.addEventListener('DOMContentLoaded', initWaves, { once: true });
}
