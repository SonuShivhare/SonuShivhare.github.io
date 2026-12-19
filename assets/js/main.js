/**
 * Sonu Shivhare Portfolio — Stage 4.0 Client Controller
 * Implements GPU-composited FLIP floating Hero <-> Header transitions,
 * Vanta 3D waves (reduced-motion aware), accessible tabs, mobile drawer,
 * App Store / Google Play case study <dialog>, and clipboard copy.
 */

const VALID_SECTIONS = new Set(['about', 'resume', 'projects', 'contact']);
const EMAIL_ADDRESS = 'sonushivhare89@gmail.com';
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const EASE_IN = 'cubic-bezier(0.4, 0, 1, 1)';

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
const titleEl = document.querySelector('.site-title');
const navbarEl = document.getElementById('navbar');
const socialEl = document.querySelector('.social-links');
const heroOnlyEls = [...document.querySelectorAll('.hero-only')];
const mobileToggleBtn = document.getElementById('mobile-nav-toggle');
const mobileCloseBtn = document.getElementById('mobile-nav-close');
const mobileDrawer = document.getElementById('mobile-drawer');
const dialogEl = document.getElementById('project-dialog');
const dialogCloseBtn = document.getElementById('dialog-close');

let vantaInstance = null;
let lastTriggerEl = null;
let currentSection = 'header';
let pendingSection = null;
let transitionToken = 0;
let activeAnims = [];

/* ==========================================================================
   3D Vanta Waves Lifecycle (Silent Reduced-Motion Support)
   ========================================================================== */
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

function destroyWaves() {
  if (vantaInstance && typeof vantaInstance.destroy === 'function') {
    vantaInstance.destroy();
    vantaInstance = null;
  }
}

function initWaves() {
  if (!wavesEl || reducedMotionQuery.matches) {
    destroyWaves();
    return;
  }

  if (vantaInstance) return;
  if (typeof window.VANTA === 'undefined' || typeof window.VANTA.WAVES !== 'function') return;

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
  } catch {
    destroyWaves();
  }
}

reducedMotionQuery.addEventListener('change', () => {
  if (reducedMotionQuery.matches) destroyWaves();
  else initWaves();
});

/* ==========================================================================
   60fps FLIP Floating Hero <-> Docked Header & Panel Choreography
   ========================================================================== */
function cancelRunningAnimations() {
  while (activeAnims.length) {
    const anim = activeAnims.pop();
    try {
      anim.cancel();
    } catch {}
  }
}

function playAnim(el, keyframes, options) {
  if (!el || typeof el.animate !== 'function') return null;
  const anim = el.animate(keyframes, options);
  activeAnims.push(anim);
  anim.finished
    .then(() => {
      const idx = activeAnims.indexOf(anim);
      if (idx !== -1) activeAnims.splice(idx, 1);
    })
    .catch(() => {});
  return anim;
}

function waitAnim(anim) {
  if (!anim) return Promise.resolve();
  return anim.finished.catch(() => {});
}

function captureRects() {
  return {
    title: titleEl ? titleEl.getBoundingClientRect() : null,
    nav: navbarEl ? navbarEl.getBoundingClientRect() : null,
    social: socialEl ? socialEl.getBoundingClientRect() : null
  };
}

function playFlipFrom(firstRects, lastRects) {
  if (titleEl && firstRects.title && lastRects.title && firstRects.title.width > 0 && lastRects.title.width > 0) {
    const dx = firstRects.title.left - lastRects.title.left;
    const dy = firstRects.title.top - lastRects.title.top;
    const scale = firstRects.title.height / lastRects.title.height;
    titleEl.style.transformOrigin = 'top left';
    const anim = playAnim(
      titleEl,
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
        { transform: 'translate(0, 0) scale(1)' }
      ],
      { duration: 500, easing: EASE_OUT, fill: 'backwards' }
    );
    if (anim) {
      anim.finished.then(() => { titleEl.style.transformOrigin = ''; }).catch(() => {});
    }
  }

  [
    [navbarEl, firstRects.nav, lastRects.nav, 500],
    [socialEl, firstRects.social, lastRects.social, 460]
  ].forEach(([el, first, last, duration]) => {
    if (!el || !first || !last || first.width <= 0 || last.width <= 0) return;
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    playAnim(
      el,
      [
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: 'translate(0, 0)' }
      ],
      { duration, easing: EASE_OUT, fill: 'backwards' }
    );
  });
}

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

function applySectionDom(normalized) {
  const sections = document.querySelectorAll('.panel-section');
  currentSection = normalized;

  if (normalized === 'header') {
    body.classList.remove('has-panel');
    sections.forEach((sec) => sec.classList.remove('is-active'));
    syncNavActive('header');
    return null;
  }

  body.classList.add('has-panel');
  let activeEl = null;
  sections.forEach((sec) => {
    const match = sec.id === normalized;
    sec.classList.toggle('is-active', match);
    if (match) activeEl = sec;
  });
  syncNavActive(normalized);
  return activeEl;
}

async function showSection(sectionId, { pushHistory = true, animate = true, moveFocus = false } = {}) {
  const normalized = VALID_SECTIONS.has(sectionId) ? sectionId : 'header';
  const prevSection = currentSection;

  // Coalesce duplicate popstate + hashchange history dispatches targeting the same in-flight section
  if (!pushHistory && pendingSection === normalized && prevSection !== normalized) {
    return;
  }

  const shouldAnimate = animate && !reducedMotionQuery.matches && prevSection !== normalized;

  if (pushHistory) {
    if (normalized === 'header' && window.location.hash !== '') {
      history.pushState({ section: 'header' }, '', window.location.pathname + window.location.search);
    } else if (normalized !== 'header' && window.location.hash !== `#${normalized}`) {
      history.pushState({ section: normalized }, '', `#${normalized}`);
    }
  }

  if (!shouldAnimate) {
    ++transitionToken;
    pendingSection = null;
    cancelRunningAnimations();
    applySectionDom(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (moveFocus) {
      const target = normalized === 'header'
        ? document.querySelector('.site-title a')
        : document.getElementById(`${normalized}-heading`);
      target?.focus({ preventScroll: true });
    }
    return;
  }

  const token = ++transitionToken;
  pendingSection = normalized;
  cancelRunningAnimations();

  const wasHero = prevSection === 'header';
  const willBeHero = normalized === 'header';

  // Case 1: Hero -> Panel (lift hero copy, float header elements up via FLIP, float panel in)
  if (wasHero && !willBeHero) {
    const exitAnims = heroOnlyEls.map((el) =>
      playAnim(
        el,
        [
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(-18px)' }
        ],
        { duration: 150, easing: EASE_IN, fill: 'forwards' }
      )
    );
    await Promise.all(exitAnims.map(waitAnim));
    if (token !== transitionToken) return;

    const firstRects = captureRects();
    window.scrollTo({ top: 0, behavior: 'auto' });
    const nextSection = applySectionDom(normalized);
    heroOnlyEls.forEach((el) => {
      el.getAnimations().forEach((a) => a.cancel());
    });
    const lastRects = captureRects();

    playFlipFrom(firstRects, lastRects);

    const card = nextSection?.querySelector('.panel-card');
    if (card) {
      playAnim(
        card,
        [
          { opacity: 0, transform: 'translateY(32px) scale(0.985)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' }
        ],
        { duration: 440, delay: 110, easing: EASE_OUT, fill: 'backwards' }
      );
    }
  }
  // Case 2: Panel -> Hero (float panel down/out, float header back to center via FLIP, stagger hero copy in)
  else if (!wasHero && willBeHero) {
    const outgoingCard = document.getElementById(prevSection)?.querySelector('.panel-card');
    if (outgoingCard) {
      await waitAnim(
        playAnim(
          outgoingCard,
          [
            { opacity: 1, transform: 'translateY(0) scale(1)' },
            { opacity: 0, transform: 'translateY(26px) scale(0.985)' }
          ],
          { duration: 200, easing: EASE_IN, fill: 'forwards' }
        )
      );
      if (token !== transitionToken) return;
      outgoingCard.getAnimations().forEach((a) => a.cancel());
    }

    const firstRects = captureRects();
    window.scrollTo({ top: 0, behavior: 'auto' });
    applySectionDom('header');
    const lastRects = captureRects();

    playFlipFrom(firstRects, lastRects);

    heroOnlyEls.forEach((el, idx) => {
      playAnim(
        el,
        [
          { opacity: 0, transform: 'translateY(16px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: 380, delay: 140 + idx * 45, easing: EASE_OUT, fill: 'backwards' }
      );
    });
  }
  // Case 3: Panel A -> Panel B (smooth cross-float)
  else if (!wasHero && !willBeHero) {
    const outgoingCard = document.getElementById(prevSection)?.querySelector('.panel-card');
    if (outgoingCard) {
      await waitAnim(
        playAnim(
          outgoingCard,
          [
            { opacity: 1, transform: 'translateY(0)' },
            { opacity: 0, transform: 'translateY(-14px)' }
          ],
          { duration: 150, easing: EASE_IN, fill: 'forwards' }
        )
      );
      if (token !== transitionToken) return;
      outgoingCard.getAnimations().forEach((a) => a.cancel());
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
    const nextSection = applySectionDom(normalized);
    const incomingCard = nextSection?.querySelector('.panel-card');
    if (incomingCard) {
      playAnim(
        incomingCard,
        [
          { opacity: 0, transform: 'translateY(22px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: 340, easing: EASE_OUT, fill: 'backwards' }
      );
    }
  }

  if (token === transitionToken) {
    pendingSection = null;
  }

  if (moveFocus && token === transitionToken) {
    const target = normalized === 'header'
      ? document.querySelector('.site-title a')
      : document.getElementById(`${normalized}-heading`);
    target?.focus({ preventScroll: true });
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
  showSection(target, { pushHistory: true, animate: true, moveFocus: isKeyboard || fromMobileDrawer });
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
    showSection('about', { pushHistory: true, animate: true, moveFocus: true });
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

if (mobileToggleBtn) mobileToggleBtn.addEventListener('click', openMobileDrawer);
if (mobileCloseBtn) mobileCloseBtn.addEventListener('click', () => closeMobileDrawer({ restoreFocus: true }));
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

  if (currentSection !== 'projects') {
    showSection('projects', { pushHistory: false, animate: false });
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
    ['Store Ratings / Installs', project.metrics],
    ['Release & Updates', project.dates],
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
    if (project.storeUrl || project.iosUrl) {
      const storeLinks = document.createElement('div');
      storeLinks.className = 'dialog-store-links';

      const createStoreLink = (url, label, variantClass) => {
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = `btn ${variantClass} btn-sm`;
        link.append(document.createTextNode(`${label} `));

        const arrow = document.createElement('span');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '↗';

        const sr = document.createElement('span');
        sr.className = 'sr-only';
        sr.textContent = ' (opens in new tab)';

        link.append(arrow, sr);
        return link;
      };

      if (project.storeUrl) {
        storeLinks.appendChild(createStoreLink(project.storeUrl, 'View on Google Play', 'btn-primary'));
      }

      if (project.iosUrl) {
        storeLinks.appendChild(createStoreLink(project.iosUrl, 'View on App Store', 'btn-secondary'));
      }

      footerEl.appendChild(storeLinks);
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
    const closedFromModalUi = window.location.hash.startsWith('#project=');
    body.classList.remove('dialog-open');
    const thumb = document.getElementById('dialog-thumb');
    if (thumb) {
      thumb.removeAttribute('src');
      thumb.alt = '';
      thumb.hidden = true;
    }
    if (closedFromModalUi) {
      history.replaceState({ section: 'projects' }, '', '#projects');
      if (lastTriggerEl && !lastTriggerEl.closest('[hidden]') && typeof lastTriggerEl.focus === 'function') {
        lastTriggerEl.focus();
      } else if (currentSection === 'projects') {
        const fallback = document.querySelector('#projects .filter-tab.is-active') || document.getElementById('projects-heading');
        fallback?.focus({ preventScroll: true });
      }
    }
    lastTriggerEl = null;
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
function syncFromHash({ animate = true } = {}) {
  const hash = window.location.hash || '';
  if (hash === '#main') return;
  if (hash.startsWith('#project=')) {
    const slug = hash.slice('#project='.length);
    if (PORTFOLIO_DATA.projects?.[slug]) {
      openProjectDialog(slug, { pushHistory: false });
      return;
    }
  }
  if (dialogEl?.open) {
    lastTriggerEl = null;
    dialogEl.close();
  }
  const target = hash.replace(/^#/, '');
  showSection(VALID_SECTIONS.has(target) ? target : 'header', {
    pushHistory: false,
    animate,
    moveFocus: false
  });
}

window.addEventListener('popstate', () => syncFromHash({ animate: true }));
window.addEventListener('hashchange', () => syncFromHash({ animate: true }));

syncFromHash({ animate: false });

if (document.readyState !== 'loading') {
  initWaves();
} else {
  document.addEventListener('DOMContentLoaded', initWaves, { once: true });
}
