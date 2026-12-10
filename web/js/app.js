import { UI_ICONS, ROLE_ICONS } from './icons.js';
import {
  ROLES,
  MAFIA_ROLES,
  CIV_ROLES,
  IND_ROLES,
  createInitialGame,
  resetNightActions,
  validateSetup,
  assignPlayersAndStart,
  resolveNight,
  transferMafiaRole,
  applyLovers,
  checkWin,
  computeVoteTally,
  resolveExecutionVotes,
  applyLovers,
  transferMafiaRole
} from './engine.js';

const LS_KEY = 'mafia_v15_settings';
let G = createInitialGame();
let savedNames = [];
let theme = 'dark';
let soundEnabled = true;
let keepScreenOn = false;
let audioCtx = null;
let currentScreen = 's-welcome';
let setupStep = 'players'; // 'players' | 'roles'
let witchMode = 'revive';
let dayAnnouncements = [];
let activeVoterIdx = null;
let dayTieMessage = null;

function applyThemeAndWake() {
  document.documentElement.setAttribute('data-theme', theme);
  if (typeof window !== 'undefined' && window.MafiaAndroid?.setKeepScreenOn) {
    window.MafiaAndroid.setKeepScreenOn(keepScreenOn);
  }
}

function getAudioCtx() {
  if (!soundEnabled || typeof window === 'undefined') return null;
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

function playTone(freq, dur = 0.12, type = 'sine', vol = 0.12) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // ignore
  }
}

const SND = {
  tap: () => playTone(520, 0.06, 'sine', 0.07),
  reveal: () => playTone(660, 0.14, 'triangle', 0.1),
  death: () => playTone(160, 0.28, 'sawtooth', 0.14),
  win: () => {
    playTone(523, 0.14, 'triangle', 0.12);
    setTimeout(() => playTone(659, 0.18, 'triangle', 0.12), 140);
  },
  splashMystery: () => {
    const ctx = getAudioCtx();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const bass = ctx.createOscillator();
      const bGain = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(68, now);
      bass.frequency.exponentialRampToValueAtTime(94, now + 1.5);
      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.linearRampToValueAtTime(0.14, now + 0.35);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
      bass.connect(bGain);
      bGain.connect(ctx.destination);
      bass.start(now);
      bass.stop(now + 1.85);

      // Soft blink pulse synced at ~0.62s and ~1.25s
      [1.06, 1.30].forEach((offset) => {
        const p = ctx.createOscillator();
        const pg = ctx.createGain();
        p.type = 'triangle';
        p.frequency.setValueAtTime(240, now + offset);
        p.frequency.exponentialRampToValueAtTime(110, now + offset + 0.14);
        pg.gain.setValueAtTime(0.07, now + offset);
        pg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
        p.connect(pg);
        pg.connect(ctx.destination);
        p.start(now + offset);
        p.stop(now + offset + 0.16);
      });
    } catch {
      // ignore
    }
  }
};

function roleAnimClass(roleKey) {
  if (roleKey === 'doctor') return 'anim-doctor-plus';
  if (roleKey === 'mafia' || roleKey === 'sniper' || roleKey === 'bossMafia') return 'anim-mafia-aim';
  if (roleKey === 'silencer') return 'anim-silencer-waves';
  if (roleKey === 'guard' || roleKey === 'lawyer') return 'anim-guard-glow';
  if (roleKey === 'witch') return 'anim-witch-bubbles';
  return '';
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function showModal(html) {
  const bd = document.getElementById('modal-backdrop');
  document.getElementById('modal-box').innerHTML = html;
  bd.classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden');
}

function goTo(screenId) {
  currentScreen = screenId;
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  const target = document.getElementById(screenId);
  target.classList.add('active');
  target.scrollTop = 0;
}

function saveSettings() {
  try {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({
        playerCount: savedNames.length,
        names: savedNames,
        roles: G.roles,
        mayorVoteWeight: G.mayorVoteWeight,
        theme,
        soundEnabled,
        keepScreenOn
      })
    );
  } catch {
    // ignore
  }
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (Array.isArray(s.names)) savedNames = s.names;
    if (s.roles) Object.assign(G.roles, s.roles);
    if (s.mayorVoteWeight) G.mayorVoteWeight = Math.max(2, Math.min(5, Number(s.mayorVoteWeight)));
    if (s.theme === 'light' || s.theme === 'dark') theme = s.theme;
    if (typeof s.soundEnabled === 'boolean') soundEnabled = s.soundEnabled;
    if (typeof s.keepScreenOn === 'boolean') keepScreenOn = s.keepScreenOn;
  } catch {
    // ignore
  }
  applyThemeAndWake();
}

function topBarHtml(showHome = true) {
  return `
    <div class="topbar">
      <button class="circle-btn" data-open-settings="1" aria-label="Settings">${UI_ICONS.settings}</button>
      <span></span>
      ${showHome ? `<button class="circle-btn" data-go-home="1" aria-label="Home">${UI_ICONS.home}</button>` : '<span></span>'}
    </div>
  `;
}

function bindTopBar(onHomeAction = null) {
  document.querySelectorAll('[data-open-settings]').forEach((btn) => {
    btn.onclick = () => {
      SND.tap();
      openSettingsModal();
    };
  });
  document.querySelectorAll('[data-go-home]').forEach((btn) => {
    btn.onclick = () => {
      SND.tap();
      if (onHomeAction) onHomeAction();
      else {
        goTo('s-welcome');
        renderWelcome();
      }
    };
  });
}

/* ── SETTINGS MODAL ── */
function openSettingsModal() {
  showModal(`
    <div style="display:flex;justify-content:flex-end;">
      <button class="circle-btn" id="m-set-close" style="width:36px;height:36px;">${UI_ICONS.close}</button>
    </div>
    <h2 style="text-align:center;margin:4px 0 4px;">الإعدادات</h2>
    <div class="screen-sub" style="text-align:center;margin-bottom:18px;">تُطبّق تغييراتك فوراً</div>

    <div class="card" style="background:var(--surface2);margin-bottom:12px;">
      <div style="font-weight:800;margin-bottom:4px;">مظهر التطبيق</div>
      <div class="screen-sub" style="margin-bottom:12px;">اختر الوضع الفاتح أو الداكن.</div>
      <div class="grid-2">
        <div class="theme-choice ${theme === 'dark' ? 'active' : ''}" id="th-dark">
          <div style="color:var(--amber);margin-bottom:6px;">${UI_ICONS.moon}</div>
          <div style="font-weight:800;">داكن</div>
          <div class="screen-sub">إضاءة أقل</div>
        </div>
        <div class="theme-choice ${theme === 'light' ? 'active' : ''}" id="th-light">
          <div style="margin-bottom:6px;">${UI_ICONS.sun}</div>
          <div style="font-weight:800;">فاتح</div>
          <div class="screen-sub">واضح نهاراً</div>
        </div>
      </div>
    </div>

    <div class="setting-row">
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="warn-icon-pill">${UI_ICONS.soundOn}</div>
        <div>
          <div style="font-weight:800;">المؤثرات الصوتية</div>
          <div class="screen-sub">تحكّم بأصوات اللعبة</div>
        </div>
      </div>
      <button class="toggle-pill ${soundEnabled ? 'on' : ''}" id="tog-sound"></button>
    </div>

    <div class="setting-row">
      <div style="display:flex;align-items:center;gap:12px;">
        <div class="warn-icon-pill" style="background:var(--surface);color:var(--text2);">${UI_ICONS.eye}</div>
        <div>
          <div style="font-weight:800;">إبقاء الشاشة مضاءة</div>
          <div class="screen-sub">يمنع قفل الشاشة أثناء الجولة</div>
        </div>
      </div>
      <button class="toggle-pill ${keepScreenOn ? 'on' : ''}" id="tog-wake"></button>
    </div>
  `);

  document.getElementById('m-set-close').onclick = closeModal;
  document.getElementById('th-dark').onclick = () => {
    theme = 'dark';
    applyThemeAndWake();
    saveSettings();
    openSettingsModal();
  };
  document.getElementById('th-light').onclick = () => {
    theme = 'light';
    applyThemeAndWake();
    saveSettings();
    openSettingsModal();
  };
  document.getElementById('tog-sound').onclick = () => {
    soundEnabled = !soundEnabled;
    saveSettings();
    openSettingsModal();
  };
  document.getElementById('tog-wake').onclick = () => {
    keepScreenOn = !keepScreenOn;
    applyThemeAndWake();
    saveSettings();
    openSettingsModal();
  };
}

/* ── WELCOME ── */
function renderWelcome() {
  const el = document.getElementById('s-welcome');
  el.innerHTML = `
    ${topBarHtml(false)}
    <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12px 4px;">
      <div class="hero-emblem-transparent">
        <img class="splash-eyes-underlay" src="./assets/splash-eyes.png" alt="" />
        <img class="hero-fade-overlay" src="./assets/hero-emblem.png" alt="المافيا" />
      </div>
      <div class="welcome-stagger" style="width:100%;display:flex;flex-direction:column;align-items:center;">
        <p class="screen-sub" style="font-size:0.98rem;max-width:320px;margin:0 0 26px;">
          اسأل، استنتج، واكتشف المافيا قبل أن تبتلع المدينة!
        </p>

        <button class="btn btn-amber" id="btn-go-setup" style="margin-bottom:12px;">
          ${UI_ICONS.play} ابدأ اللعب
        </button>

        <div class="grid-2" style="width:100%;">
          <button class="btn btn-secondary" id="btn-show-rules">${UI_ICONS.book} شرح اللعبة</button>
          <button class="btn btn-secondary" id="btn-show-about">${UI_ICONS.info} من نحن</button>
        </div>
      </div>
    </div>
  `;

  bindTopBar();
  document.getElementById('btn-go-setup').onclick = () => {
    SND.tap();
    setupStep = 'players';
    goTo('s-setup');
    renderSetup();
  };
  document.getElementById('btn-show-rules').onclick = () => {
    SND.tap();
    openRulesModal(false);
  };
  document.getElementById('btn-show-about').onclick = () => {
    SND.tap();
    aboutTab = 'dev';
    goTo('s-about');
    renderAbout();
  };
}


let aboutTab = 'dev';
function renderAbout() {
  const el = document.getElementById('s-about');
  let bodyHtml = '';
  if (aboutTab === 'dev') {
    bodyHtml = `
      <div class="card" style="text-align:center;padding:24px 18px;">
        <div class="about-avatar">
          <img src="./assets/app-icon.png" alt="شعار المافيا" />
        </div>
        <h3 style="margin:0 0 4px;font-size:1.35rem;font-weight:900;">محمد ياسين</h3>
        <div style="color:var(--amber);font-weight:800;font-size:0.95rem;margin-bottom:14px;">مطور عربي</div>
        <p class="screen-sub" style="font-size:0.92rem;line-height:1.8;margin:0 0 8px;">
          أطوّر ألعاباً وتطبيقات عربية بتجارب بسيطة وممتعة.
        </p>
        <p class="screen-sub" style="font-size:0.92rem;line-height:1.8;margin:0 0 20px;">
          صمّمت «المافيا» لتجمع الأصدقاء في لعبة ذكاء وخداع جماعية على جوال واحد.
        </p>
        <button class="btn btn-amber" id="btn-about-contact" style="max-width:220px;margin:0 auto;">
          ${UI_ICONS.check} تواصل معي
        </button>
      </div>
    `;
  } else {
    const isBug = aboutTab === 'bug';
    bodyHtml = `
      <div class="card" style="padding:18px;">
        <h3 style="margin:0 0 8px;font-size:1.05rem;">${isBug ? 'أبلغ عن مشكلة' : 'اقترح فكرة جديدة'}</h3>
        <p class="screen-sub" style="margin:0 0 12px;">
          ${isBug ? 'صف المشكلة التي واجهتك وسيتم نسخ رسالتك لإرسالها للمطور.' : 'شاركنا فكرتك أو الدور الذي تتمنى إضافته في التحديث القادم.'}
        </p>
        <textarea class="player-input" id="about-msg" rows="4" style="width:100%;resize:none;margin-bottom:12px;" placeholder="${isBug ? 'اكتب تفاصيل المشكلة هنا...' : 'اكتب اقتراحك هنا...'}"></textarea>
        <button class="btn btn-amber" id="btn-about-send">${UI_ICONS.check} نسخ وإرسال الرسالة</button>
      </div>
    `;
  }

  el.innerHTML = `
    ${topBarHtml(true)}
    <h2 class="screen-title" style="text-align:center;margin-bottom:14px;font-size:1.7rem;">من نحن</h2>

    <div class="about-tabs">
      <button class="about-tab ${aboutTab === 'dev' ? 'active' : ''}" data-atab="dev">
        ${UI_ICONS.user}
        <span>المطور</span>
      </button>
      <button class="about-tab ${aboutTab === 'idea' ? 'active' : ''}" data-atab="idea">
        ${UI_ICONS.info}
        <span>اقترح فكرة</span>
      </button>
      <button class="about-tab ${aboutTab === 'bug' ? 'active' : ''}" data-atab="bug">
        ${UI_ICONS.skull}
        <span>أبلغ عن مشكلة</span>
      </button>
    </div>

    ${bodyHtml}

    <button class="btn btn-secondary" id="btn-about-home" style="margin-top:8px;">
      ${UI_ICONS.home} العودة إلى الصفحة الرئيسية
    </button>
  `;

  bindTopBar();
  el.querySelectorAll('[data-atab]').forEach((b) => {
    b.onclick = () => {
      SND.tap();
      aboutTab = b.dataset.atab;
      renderAbout();
    };
  });
  const cBtn = document.getElementById('btn-about-contact');
  if (cBtn) {
    cBtn.onclick = () => {
      SND.tap();
      aboutTab = 'idea';
      renderAbout();
    };
  }
  const sBtn = document.getElementById('btn-about-send');
  if (sBtn) {
    sBtn.onclick = () => {
      const txt = (document.getElementById('about-msg')?.value || '').trim();
      if (!txt) {
        showToast('اكتب رسالتك أولاً');
        return;
      }
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(txt).catch(() => {});
      }
      SND.win();
      showToast('تم نسخ رسالتك بنجاح! شكراً لتواصلك');
      document.getElementById('about-msg').value = '';
    };
  }
  document.getElementById('btn-about-home').onclick = () => {
    SND.tap();
    goTo('s-welcome');
    renderWelcome();
  };
}

/* ── SETUP: PLAYERS (SMOOTH FLOATING GHOST DRAG-AND-DROP) & ROLES ── */
function renderSetup() {
  const el = document.getElementById('s-setup');
  G.playerCount = savedNames.length;

  if (setupStep === 'players') {
    const canProceed = savedNames.length >= 5 && savedNames.length <= 30;
    el.innerHTML = `
      ${topBarHtml(true)}
      <div style="text-align:center;margin-bottom:14px;">
        <div class="hero-icon-box">${UI_ICONS.users}</div>
        <h2 class="screen-title">إضافة اللاعبين</h2>
        <div class="screen-sub">من 5 إلى 30 لاعباً في المافيا</div>
      </div>

      <div class="card">
        <div style="font-weight:800;margin-bottom:8px;">اسم اللاعب</div>
        <div style="display:flex;gap:8px;margin-bottom:14px;">
          <input class="player-input" id="new-player-name" placeholder="اكتب الاسم واضغط إضافة..." autocomplete="off" style="flex:1;" />
          <button class="btn btn-amber" id="btn-add-player" style="width:auto;padding:12px 18px;">${UI_ICONS.plus} إضافة</button>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-weight:700;font-size:0.86rem;">اللاعبون (اسحب للترتيب)</span>
          <span class="screen-sub" id="players-count-lbl">${savedNames.length} / 30</span>
        </div>

        <div id="players-list-box" style="display:flex;flex-direction:column;gap:8px;max-height:290px;overflow-y:auto;"></div>
      </div>

      <div class="grid-2" style="margin-top:auto;">
        <button class="btn btn-amber" id="btn-to-roles" ${canProceed ? '' : 'disabled'}>التالي</button>
        <button class="btn btn-secondary" id="btn-back-home">رجوع</button>
      </div>
    `;

    bindTopBar();
    const inputEl = document.getElementById('new-player-name');
    const listBox = document.getElementById('players-list-box');
    const countLbl = document.getElementById('players-count-lbl');
    const nextBtn = document.getElementById('btn-to-roles');

    const refreshPlayersList = () => {
      G.playerCount = savedNames.length;
      countLbl.textContent = `${savedNames.length} / 30`;
      nextBtn.disabled = !(savedNames.length >= 5 && savedNames.length <= 30);
      listBox.innerHTML = savedNames.length === 0
        ? '<div class="screen-sub" style="text-align:center;padding:24px 10px;">لا يوجد لاعبون بعد — اكتب الاسم واضغط إضافة</div>'
        : savedNames
        .map(
          (n, idx) => `
          <div class="player-drag-row" data-row-idx="${idx}">
            <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;">
              <span class="drag-grip" data-drag-grip="${idx}" aria-label="Drag">${UI_ICONS.grip}</span>
              <span class="badge" style="background:var(--amber-soft);color:var(--amber);">${idx + 1}</span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(n)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:2px;">
              <button class="flat-icon-btn" data-ed-player="${idx}" aria-label="Edit">${UI_ICONS.edit}</button>
              <button class="flat-icon-btn" data-rm-player="${idx}" style="color:var(--red);" aria-label="Remove">${UI_ICONS.close}</button>
            </div>
          </div>`
        )
        .join('');

      // Clean up any leftover floating ghost from interrupted gestures
      document.querySelectorAll('.player-drag-ghost').forEach((g) => g.remove());

      // Rock-solid Floating Ghost Drag-and-Drop (row stays in DOM as placeholder; window tracks pointer)
      listBox.querySelectorAll('.player-drag-row').forEach((row) => {
        let dragActive = false;
        let holdTimer = null;
        let startY = 0;
        let ghost = null;
        let currentIdx = Number(row.dataset.rowIdx);

        const onWindowMove = (e) => {
          if (!dragActive) {
            if (holdTimer && Math.abs(e.clientY - startY) > 10) {
              clearTimeout(holdTimer);
              holdTimer = null;
              window.removeEventListener('pointermove', onWindowMove);
              window.removeEventListener('pointerup', onWindowEnd);
              window.removeEventListener('pointercancel', onWindowEnd);
            }
            return;
          }
          e.preventDefault();
          const dy = e.clientY - startY;
          if (ghost) ghost.style.transform = `translate3d(0, ${dy}px, 0) scale(1.02)`;

          const lbRect = listBox.getBoundingClientRect();
          if (e.clientY < lbRect.top + 32) listBox.scrollTop -= 8;
          else if (e.clientY > lbRect.bottom - 32) listBox.scrollTop += 8;

          const siblings = [...listBox.children].filter((c) => c !== row);
          let targetIdx = siblings.length;
          for (let i = 0; i < siblings.length; i++) {
            const r = siblings[i].getBoundingClientRect();
            if (e.clientY < r.top + r.height / 2) {
              targetIdx = i;
              break;
            }
          }
          if (targetIdx !== currentIdx) {
            const [moved] = savedNames.splice(currentIdx, 1);
            savedNames.splice(targetIdx, 0, moved);
            currentIdx = targetIdx;
            if (targetIdx >= siblings.length) listBox.appendChild(row);
            else listBox.insertBefore(row, siblings[targetIdx]);
            SND.tap();
          }
        };

        const onWindowEnd = () => {
          clearTimeout(holdTimer);
          holdTimer = null;
          window.removeEventListener('pointermove', onWindowMove);
          window.removeEventListener('pointerup', onWindowEnd);
          window.removeEventListener('pointercancel', onWindowEnd);
          window.removeEventListener('blur', onWindowEnd);
          document.querySelectorAll('.player-drag-ghost').forEach((g) => g.remove());
          row.classList.remove('is-drag-placeholder');
          if (!dragActive) return;
          dragActive = false;
          ghost = null;
          saveSettings();
          refreshPlayersList();
        };

        const beginDrag = (clientY) => {
          document.querySelectorAll('.player-drag-ghost').forEach((g) => g.remove());
          dragActive = true;
          const rect = row.getBoundingClientRect();
          startY = clientY;

          ghost = row.cloneNode(true);
          ghost.className = 'player-drag-row player-drag-ghost';
          ghost.style.width = `${rect.width}px`;
          ghost.style.left = `${rect.left}px`;
          ghost.style.top = `${rect.top}px`;
          document.body.appendChild(ghost);

          row.classList.add('is-drag-placeholder');
          if (navigator.vibrate) navigator.vibrate(14);
        };

        row.addEventListener('pointerdown', (e) => {
          if (e.target.closest('button') || dragActive) return;
          const isGrip = Boolean(e.target.closest('[data-drag-grip]'));
          const y0 = e.clientY;
          startY = y0;
          window.addEventListener('pointermove', onWindowMove, { passive: false });
          window.addEventListener('pointerup', onWindowEnd);
          window.addEventListener('pointercancel', onWindowEnd);
          window.addEventListener('blur', onWindowEnd);
          if (isGrip) {
            e.preventDefault();
            beginDrag(y0);
          } else {
            holdTimer = setTimeout(() => {
              beginDrag(y0);
            }, 150);
          }
        });
      });

      listBox.querySelectorAll('[data-ed-player]').forEach((b) => {
        b.onclick = () => {
          const i = Number(b.dataset.edPlayer);
          showModal(`
            <h3 style="margin-top:0;">تعديل اسم اللاعب</h3>
            <input class="player-input" id="m-edit-pname" value="${esc(savedNames[i])}" style="margin-bottom:14px;" />
            <div class="grid-2">
              <button class="btn btn-amber" id="m-edit-save">حفظ</button>
              <button class="btn btn-secondary" id="m-edit-cancel">إلغاء</button>
            </div>
          `);
          const edIn = document.getElementById('m-edit-pname');
          edIn.focus();
          document.getElementById('m-edit-save').onclick = () => {
            const v = edIn.value.trim();
            if (v.length >= 2) {
              savedNames[i] = v;
              saveSettings();
              closeModal();
              refreshPlayersList();
            } else {
              showToast('اكتب اسماً من حرفين على الأقل');
            }
          };
          document.getElementById('m-edit-cancel').onclick = closeModal;
        };
      });
      listBox.querySelectorAll('[data-rm-player]').forEach((b) => {
        b.onclick = () => {
          savedNames.splice(Number(b.dataset.rmPlayer), 1);
          saveSettings();
          SND.tap();
          refreshPlayersList();
        };
      });
    };

    refreshPlayersList();
    setTimeout(() => inputEl.focus(), 50);

    const addFn = (e) => {
      if (e) e.preventDefault();
      const val = inputEl.value.trim();
      if (val.length < 2) {
        showToast('اكتب اسماً من حرفين على الأقل');
        inputEl.focus();
        return;
      }
      if (savedNames.length >= 30) {
        showToast('الحد الأقصى 30 لاعباً');
        return;
      }
      savedNames.push(val);
      inputEl.value = '';
      saveSettings();
      SND.tap();
      refreshPlayersList();
      listBox.scrollTop = listBox.scrollHeight;
      inputEl.focus();
    };

    const addBtn = document.getElementById('btn-add-player');
    addBtn.onmousedown = (e) => e.preventDefault();
    addBtn.onclick = addFn;
    inputEl.onkeydown = (e) => {
      if (e.key === 'Enter') addFn(e);
    };

    nextBtn.onclick = () => {
      SND.tap();
      setupStep = 'roles';
      renderSetup();
    };
    document.getElementById('btn-back-home').onclick = () => {
      goTo('s-welcome');
      renderWelcome();
    };
    return;
  }

  // Step 2: Role Selection + Mayor Vote Weight
  const val = validateSetup(G.playerCount, G.roles);
  const renderRoleList = (keys, teamCls) =>
    keys
      .map((k) => {
        const r = ROLES[k];
        return `
        <div class="role-row">
          <div class="role-icon-box ${teamCls}">${ROLE_ICONS[k] || UI_ICONS.user}</div>
          <div style="flex:1;min-width:0;">
            <div style="font-weight:800;font-size:0.92rem;">${r.name}</div>
            <div class="screen-sub" style="font-size:0.75rem;">${r.desc}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button class="step-btn" data-role="${k}" data-delta="-1">-</button>
            <strong style="min-width:18px;text-align:center;">${G.roles[k] || 0}</strong>
            <button class="step-btn" data-role="${k}" data-delta="1">+</button>
          </div>
        </div>`;
      })
      .join('');

  el.innerHTML = `
    ${topBarHtml(true)}
    <div style="text-align:center;margin-bottom:14px;">
      <h2 class="screen-title">توزيع الأدوار</h2>
      <div class="screen-sub">${G.playerCount} لاعباً في الجولة</div>
    </div>

    <div class="card">
      <div style="font-weight:800;color:var(--red);margin-bottom:8px;">فريق المافيا</div>
      ${renderRoleList(MAFIA_ROLES, 'team-mafia')}
      <div style="font-weight:800;color:var(--green);margin:14px 0 8px;">فريق المدنيين</div>
      ${renderRoleList(CIV_ROLES, 'team-civ')}
      ${
        (G.roles.mayor || 0) > 0
          ? `<div class="setting-row" style="margin:8px 0;">
               <div>
                 <div style="font-weight:800;font-size:0.88rem;">أصوات العمدة بعد الكشف</div>
                 <div class="screen-sub" style="font-size:0.75rem;">صوته يساوي 1 حتى يكشف نفسه نهاراً</div>
               </div>
               <div style="display:flex;align-items:center;gap:8px;">
                 <button class="step-btn" id="btn-mayor-w-dec">-</button>
                 <strong style="min-width:20px;text-align:center;color:var(--amber);">${G.mayorVoteWeight}</strong>
                 <button class="step-btn" id="btn-mayor-w-inc">+</button>
               </div>
             </div>`
          : ''
      }
      <div style="font-weight:800;color:var(--amber);margin:14px 0 8px;">المستقلون</div>
      ${renderRoleList(IND_ROLES, 'team-ind')}
      <div class="badge ${val.ok ? 'badge-ok' : 'badge-danger'}" style="display:block;text-align:center;padding:9px;margin-top:10px;">
        ${val.ok ? `مدنيون عاديون: ${val.civilians} لاعب` : val.error}
      </div>
    </div>

    <div class="grid-2">
      <button class="btn btn-amber" id="btn-start-game" ${val.ok ? '' : 'disabled'}>ابدأ اللعب</button>
      <button class="btn btn-secondary" id="btn-back-players">رجوع</button>
    </div>
  `;

  bindTopBar();
  el.querySelectorAll('.step-btn[data-role]').forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.role;
      const d = Number(btn.dataset.delta);
      G.roles[k] = Math.max(0, (G.roles[k] || 0) + d);
      SND.tap();
      saveSettings();
      renderSetup();
    };
  });
  document.getElementById('btn-mayor-w-dec')?.addEventListener('click', () => {
    G.mayorVoteWeight = Math.max(2, (G.mayorVoteWeight || 2) - 1);
    saveSettings();
    renderSetup();
  });
  document.getElementById('btn-mayor-w-inc')?.addEventListener('click', () => {
    G.mayorVoteWeight = Math.min(5, (G.mayorVoteWeight || 2) + 1);
    saveSettings();
    renderSetup();
  });
  document.getElementById('btn-back-players').onclick = () => {
    setupStep = 'players';
    renderSetup();
  };
  document.getElementById('btn-start-game').onclick = () => {
    saveSettings();
    const res = assignPlayersAndStart(G, savedNames);
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    SND.reveal();
    goTo('s-reveal');
    renderReveal();
  };
}

/* ── REVEAL (with silent SVG eye blink & role animations) ── */
function renderReveal() {
  const el = document.getElementById('s-reveal');
  const p = G.players[G.revealIndex];
  const r = ROLES[p.role];
  const nextPlayer = G.players[G.revealIndex + 1];
  const pct = Math.round(((G.revealIndex + (G.cardShown ? 1 : 0)) / G.players.length) * 100);
  const showGmNote = r.gmOnly && p.role !== 'fakeDetective';

  el.innerHTML = `
    ${topBarHtml(true)}
    <div class="top-progress-track"><div class="top-progress-fill" style="width:${pct}%"></div></div>

    <div class="card" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:28px 20px;">
      ${
        !G.cardShown
          ? `<div class="role-anim-stage anim-eye-idle"><div class="hero-icon-box" style="margin:0;">${UI_ICONS.eye}</div></div>
             <div style="font-size:1.35rem;font-weight:800;margin-bottom:4px;">أعطِ الهاتف إلى</div>
             <div style="font-size:2.1rem;font-weight:900;color:var(--amber);margin-bottom:10px;">${esc(p.name)}</div>
             <div class="warn-box" style="width:100%;">
               <div class="warn-icon-pill">${UI_ICONS.shield}</div>
               <div style="text-align:start;">لا تكشف بطاقتك للآخرين. لا يمكنك الرجوع بعد الكشف.</div>
             </div>
             <button class="btn btn-amber" id="btn-i-am" style="width:auto;min-width:200px;margin-top:8px;">
               ${UI_ICONS.user} أنا ${esc(p.name)}
             </button>`
          : `<span class="badge" style="margin-bottom:12px;">المافيا • ${r.team}</span>
             <div class="role-anim-stage ${roleAnimClass(p.role)}"><div class="hero-icon-box" style="margin:0;">${ROLE_ICONS[p.role] || UI_ICONS.user}</div></div>
             <div class="screen-sub">دورك في هذه الجولة</div>
             <div style="font-size:2rem;font-weight:900;color:var(--amber);margin:6px 0 12px;">${r.pCard.n}</div>
             <div class="card" style="background:var(--surface2);width:100%;margin-bottom:14px;">
               <div style="font-size:0.92rem;color:var(--text2);">${r.pCard.d}</div>
               ${showGmNote ? `<div class="warn-box" style="margin:12px 0 0;"><div class="warn-icon-pill">${UI_ICONS.alert}</div><div style="text-align:start;">${r.gmOnly}</div></div>` : ''}
             </div>
             <button class="btn btn-secondary" id="btn-hide-pass">
               ${nextPlayer ? `أخفِ البطاقة ومرّر الهاتف إلى ${esc(nextPlayer.name)}` : 'الانتقال إلى صفحة التعارف'}
             </button>`
      }
    </div>
  `;

  bindTopBar(() => confirmEndGame());
  document.getElementById('btn-i-am')?.addEventListener('click', () => {
    G.cardShown = true;
    SND.reveal();
    renderReveal();
  });
  document.getElementById('btn-hide-pass')?.addEventListener('click', () => {
    SND.tap();
    G.revealIndex++;
    G.cardShown = false;
    if (G.revealIndex >= G.players.length) {
      G.activeVoterIdx = null;
      G.votesByVoter = {};
      goTo('s-intro');
      renderIntro();
    } else {
      renderReveal();
    }
  });
}

/* ── INTRO / TAARUF SCREEN (BEFORE NIGHT 1) ── */
function renderIntro() {
  const el = document.getElementById('s-intro');
  const aliveIndices = G.players.map((p, i) => (p.alive ? i : -1)).filter((i) => i >= 0);
  const mayorAlive = aliveIndices.some((i) => G.players[i].role === 'mayor');
  const { counts, votersFor } = computeVoteTally(G);
  const maxVoteCount = Math.max(0, ...aliveIndices.map((i) => counts[i] || 0));

  if (G.activeVoterIdx === null || !G.players[G.activeVoterIdx]?.alive) {
    G.activeVoterIdx = aliveIndices.find((i) => G.votesByVoter[i] === undefined) ?? aliveIndices[0] ?? null;
  }
  const activeVoter = G.activeVoterIdx !== null ? G.players[G.activeVoterIdx] : null;
  const hasAnyVotes = Object.keys(G.votesByVoter || {}).length > 0;

  el.innerHTML = `
    ${topBarHtml(true)}
    <div style="text-align:center;margin-bottom:14px;">
      <div class="hero-icon-box">${UI_ICONS.users}</div>
      <h2 class="screen-title">صفحة التعارف</h2>
      <div class="screen-sub">المرحلة التمهيدية قبل بدء الليلة الأولى</div>
    </div>

    <div class="announcement neutral" style="margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:8px;font-weight:800;margin-bottom:4px;">
        ${UI_ICONS.info}
        <span>تعارف وتبرير أمام الجميع</span>
      </div>
      <div class="announcement-body">
        الآن كل شخص يعرّف عن نفسه ويبرّر موقفه. يمكنكم إجراء تصويت تمهيدي اختياري قبل الليل أو تخطيه مباشرة.
      </div>
    </div>

    ${
      mayorAlive && !G.mayorRevealed
        ? `<div class="card" style="border-color:var(--amber-border);background:var(--amber-soft);display:flex;align-items:center;justify-content:space-between;gap:10px;">
             <div>
               <div style="font-weight:800;font-size:0.9rem;color:var(--amber);">صلاحية العمدة (سري)</div>
               <div class="screen-sub">صوته حالياً = 1 حتى يكشف نفسه</div>
             </div>
             <button class="btn btn-amber" id="btn-intro-reveal-mayor" style="width:auto;padding:10px 14px;font-size:0.84rem;">كشف العمدة (+${G.mayorVoteWeight})</button>
           </div>`
        : ''
    }

    <div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
        <div style="font-weight:800;">جولة التصويت التمهيدية <span class="badge">اختياري</span></div>
      </div>
      <div style="font-weight:700;font-size:0.86rem;color:var(--text2);margin-bottom:8px;">1. اختر المصوّت:</div>
      <div class="voter-bar">
        ${aliveIndices
          .map((i) => {
            const p = G.players[i];
            const isAct = G.activeVoterIdx === i;
            const voted = G.votesByVoter[i] !== undefined;
            return `
              <button class="voter-chip ${isAct ? 'active-voter' : ''} ${voted ? 'has-voted' : ''}" data-intro-voter="${i}">
                ${voted ? `<span style="color:var(--green);display:inline-flex;">${UI_ICONS.check}</span>` : ''}
                <span>${esc(p.name)}</span>
              </button>`;
          })
          .join('')}
      </div>

      ${
        activeVoter
          ? `<div style="font-weight:800;font-size:0.9rem;margin-bottom:10px;">
               2. يصوّت <span style="color:var(--amber);">${esc(activeVoter.name)}</span> ضد:
             </div>`
          : ''
      }

      <div class="grid-2">
        ${aliveIndices
          .map((i) => {
            const p = G.players[i];
            const c = counts[i] || 0;
            const isLeading = c > 0 && c === maxVoteCount;
            const isCurrentPick = G.activeVoterIdx !== null && G.votesByVoter[G.activeVoterIdx] === i;
            const vNames = (votersFor[i] || []).map((v) => (v.weight > 1 ? `${esc(v.name)} (×${v.weight})` : esc(v.name))).join('، ');
            return `
              <div class="suspect-card ${isLeading ? 'leading' : ''} ${isCurrentPick ? 'selected-target' : ''}" data-intro-suspect="${i}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <span style="font-weight:800;">${esc(p.name)}</span>
                  <span class="badge" style="${isLeading ? 'background:rgba(239,68,68,0.22);color:var(--red);' : ''}">${c}</span>
                </div>
                ${vNames ? `<div class="screen-sub" style="font-size:0.72rem;margin-top:4px;">${vNames}</div>` : ''}
              </div>`;
          })
          .join('')}
      </div>
    </div>

    <div id="intro-tie-box"></div>

    <button class="btn btn-amber" id="btn-intro-exec" style="margin-bottom:10px;" ${!hasAnyVotes ? 'disabled' : ''}>
      ${UI_ICONS.check} تأكيد تنفيذ الإعدام
    </button>
    <button class="btn btn-secondary" id="btn-intro-skip">
      ${UI_ICONS.moon} تخطي التصويت والبدء بالليلة الأولى
    </button>
  `;

  bindTopBar(() => confirmEndGame());
  const revMayor = document.getElementById('btn-intro-reveal-mayor');
  if (revMayor) {
    revMayor.onclick = () => {
      SND.reveal();
      G.mayorRevealed = true;
      renderIntro();
    };
  }
  el.querySelectorAll('[data-intro-voter]').forEach((b) => {
    b.onclick = () => {
      SND.tap();
      G.activeVoterIdx = Number(b.dataset.introVoter);
      renderIntro();
    };
  });
  el.querySelectorAll('[data-intro-suspect]').forEach((card) => {
    card.onclick = () => {
      if (G.activeVoterIdx === null) return;
      SND.tap();
      const targetIdx = Number(card.dataset.introSuspect);
      if (G.votesByVoter[G.activeVoterIdx] === targetIdx) {
        delete G.votesByVoter[G.activeVoterIdx];
      } else {
        G.votesByVoter[G.activeVoterIdx] = targetIdx;
        const nextUnvoted = aliveIndices.find((idx) => idx !== G.activeVoterIdx && G.votesByVoter[idx] === undefined);
        if (nextUnvoted !== undefined) G.activeVoterIdx = nextUnvoted;
      }
      renderIntro();
    };
  });

  document.getElementById('btn-intro-exec').onclick = () => {
    const res = resolveExecutionVotes(G);
    if (res.status === 'none') return;
    if (res.status === 'tie') {
      SND.tap();
      const tiedNames = res.leaders.map((idx) => esc(G.players[idx].name)).join(' و ');
      document.getElementById('intro-tie-box').innerHTML = `
        <div class="warn-box" style="margin-bottom:12px;">
          <div class="warn-icon-pill">${UI_ICONS.alert}</div>
          <div>
            <strong>تعادل في الأصوات (${res.maxVotes} أصوات)</strong> بين ${tiedNames} — اطلب التبرير ويمكن للجميع تعديل تصويتهم الآن، أو اضغط تخطي للبدء بالليل.
          </div>
        </div>`;
      return;
    }

    SND.death();
    const targetIdx = res.targetIdx;
    const target = G.players[targetIdx];
    target.alive = false;
    const extraNotes = [];
    const loved = applyLovers(G, targetIdx);
    if (loved) extraNotes.push(`مات <strong>${esc(loved.name)}</strong> حزناً على شريكه العاشق.`);
    const inh = transferMafiaRole(G, target.role);
    if (inh) extraNotes.push(`انتقلت صلاحية <strong>${ROLES[target.role]?.name}</strong> سراً إلى <strong>${esc(inh.name)}</strong>.`);
    showExecutionReport(target, { extraNotes, fromIntro: true });
  };

  document.getElementById('btn-intro-skip').onclick = () => {
    SND.tap();
    G.votesByVoter = {};
    G.activeVoterIdx = null;
    G.round = 1;
    goTo('s-night');
    renderNight();
  };
}

/* ── NIGHT ── */
function renderNight() {
  const el = document.getElementById('s-night');
  const alive = G.players.filter((p) => p.alive);
  const dead = G.players.filter((p) => !p.alive);
  const hasAlive = (role) => alive.some((p) => p.role === role);

  const actionCard = (roleKey, title, sub, actionKey, targets, optional = false) => {
    const selectedIdx = G.nightActions[actionKey];
    return `
      <div class="card">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
          <div class="role-icon-box team-ind">${ROLE_ICONS[roleKey] || UI_ICONS.moon}</div>
          <div style="flex:1;">
            <div style="font-weight:800;">${title} ${optional ? '<span class="badge">اختياري</span>' : ''}</div>
            <div class="screen-sub">${sub}</div>
          </div>
        </div>
        <div class="grid-2">
          ${targets
            .map((p) => {
              const pi = G.players.indexOf(p);
              return `<div class="pill-option ${selectedIdx === pi ? 'selected' : ''}" data-key="${actionKey}" data-idx="${pi}">${esc(p.name)}</div>`;
            })
            .join('')}
        </div>
      </div>
    `;
  };

  let cardsHtml = '';
  if (alive.some((p) => MAFIA_ROLES.includes(p.role))) cardsHtml += actionCard('mafia', 'المافيا تختار ضحيتها', 'حددوا الهدف بصمت', 'mafiaKill', alive);
  if (hasAlive('silencer')) cardsHtml += actionCard('silencer', 'المُسكِّت يختار ضحيته', 'يُمنع من الكلام اليوم', 'silencerTarget', alive, true);
  if (!G.nightActions.lawyerUsed && hasAlive('lawyer')) cardsHtml += actionCard('lawyer', 'محامي المافيا', 'حماية من الإعدام لمرة واحدة', 'lawyerProtect', alive, true);
  if (hasAlive('doctor')) cardsHtml += actionCard('doctor', 'الطبيب ينقذ شخصاً', 'يمكنك حماية نفسك أو غيرك', 'doctorSave', alive, true);
  if (hasAlive('detective')) cardsHtml += actionCard('detective', 'المحقق يحقق', 'كشف هوية لاعب', 'detectiveCheck', alive, true);
  if (hasAlive('fakeDetective')) cardsHtml += actionCard('fakeDetective', 'المحقق المزيف يحقق', 'نتيجة معكوسة سراً للمنسّق', 'fakeDetectiveCheck', alive, true);
  if (hasAlive('guard')) cardsHtml += actionCard('guard', 'الحارس يحمي لاعباً', 'يكشف المهاجم إذا استُهدف', 'guardProtect', alive, true);
  if (hasAlive('witch') && (!G.nightActions.witchReviveUsed || !G.nightActions.witchPoisonUsed)) {
    const witchTargets = witchMode === 'revive' ? dead : alive;
    const wKey = witchMode === 'revive' ? 'witchRevive' : 'witchPoison';
    const selectedW = G.nightActions[wKey];
    cardsHtml += `
      <div class="card">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
          <div class="role-icon-box team-civ">${ROLE_ICONS.witch}</div>
          <div><div style="font-weight:800;">الساحرة <span class="badge">اختياري</span></div><div class="screen-sub">جرعة واحدة لكل نوع</div></div>
        </div>
        <div class="grid-2" style="margin-bottom:10px;">
          ${!G.nightActions.witchReviveUsed ? `<button class="btn ${witchMode === 'revive' ? 'btn-amber' : 'btn-secondary'}" id="btn-witch-rev" style="padding:10px;">إحياء (${dead.length})</button>` : ''}
          ${!G.nightActions.witchPoisonUsed ? `<button class="btn ${witchMode === 'poison' ? 'btn-amber' : 'btn-secondary'}" id="btn-witch-poi" style="padding:10px;">تسميم</button>` : ''}
        </div>
        <div class="grid-2">
          ${witchTargets.map((p) => {
            const pi = G.players.indexOf(p);
            return `<div class="pill-option ${selectedW === pi ? 'selected' : ''}" data-witch-key="${wKey}" data-idx="${pi}">${esc(p.name)}</div>`;
          }).join('')}
        </div>
      </div>`;
  }
  if (!G.nightActions.sniperUsed && hasAlive('sniper')) cardsHtml += actionCard('sniper', 'القناص', 'رصاصة واحدة طوال اللعبة', 'sniperKill', alive.filter((p) => p.role !== 'sniper'), true);
  if (hasAlive('journalist') && dead.length > 0) cardsHtml += actionCard('journalist', 'الصحفي', 'كشف دور متوفى', 'journalistCheck', dead, true);

  el.innerHTML = `
    ${topBarHtml(true)}
    <div style="text-align:center;margin-bottom:14px;">
      <div class="hero-icon-box">${UI_ICONS.moon}</div>
      <h2 class="screen-title">الليلة رقم <span style="color:var(--amber);">${G.round}</span></h2>
      <div class="screen-sub">أحياء: ${alive.length} • مافيا: ${alive.filter((p) => MAFIA_ROLES.includes(p.role)).length}</div>
    </div>

    ${cardsHtml}

    <button class="btn btn-amber" id="btn-end-night">${UI_ICONS.sun} انتهى الليل — بداية النهار</button>
  `;

  bindTopBar(() => confirmEndGame());
  el.querySelectorAll('.pill-option[data-key]').forEach((item) => {
    item.onclick = () => {
      const k = item.dataset.key;
      const idx = Number(item.dataset.idx);
      G.nightActions[k] = G.nightActions[k] === idx ? null : idx;
      SND.tap();
      renderNight();
    };
  });
  document.getElementById('btn-witch-rev')?.addEventListener('click', () => {
    witchMode = 'revive';
    G.nightActions.witchPoison = null;
    renderNight();
  });
  document.getElementById('btn-witch-poi')?.addEventListener('click', () => {
    witchMode = 'poison';
    G.nightActions.witchRevive = null;
    renderNight();
  });
  el.querySelectorAll('.pill-option[data-witch-key]').forEach((item) => {
    item.onclick = () => {
      const k = item.dataset.witchKey;
      const idx = Number(item.dataset.idx);
      G.nightActions[k] = G.nightActions[k] === idx ? null : idx;
      SND.tap();
      renderNight();
    };
  });
  document.getElementById('btn-end-night').onclick = () => {
    if (alive.some((p) => MAFIA_ROLES.includes(p.role)) && G.nightActions.mafiaKill === null) {
      showToast('يجب أن تختار المافيا ضحيتها أولاً');
      return;
    }
    dayAnnouncements = resolveNight(G);
    G.nightActions = resetNightActions(
      G.nightActions.sniperUsed,
      G.nightActions.witchReviveUsed,
      G.nightActions.witchPoisonUsed,
      G.nightActions.lawyerUsed
    );
    const win = checkWin(G);
    if (win) {
      showGameOver(win.winner, win.player, win.lovers);
      return;
    }
    G.votesByVoter = {};
    dayTieMessage = null;
    const firstAliveIdx = G.players.findIndex((p) => p.alive);
    activeVoterIdx = firstAliveIdx >= 0 ? firstAliveIdx : null;
    goTo('s-day');
    renderDay();
  };
}

/* ── DAY & INTERACTIVE MULTI-VOTER SYSTEM + MAYOR REVEAL + TIE HANDLING ── */
function renderDay() {
  const el = document.getElementById('s-day');
  const aliveIndices = G.players.map((p, i) => (p.alive ? i : -1)).filter((i) => i >= 0);
  const mayorAlive = aliveIndices.some((i) => G.players[i].role === 'mayor');
  const { counts, votersFor } = computeVoteTally(G);
  const maxVoteCount = Math.max(0, ...aliveIndices.map((i) => counts[i] || 0));

  el.innerHTML = `
    ${topBarHtml(true)}
    <div style="text-align:center;margin-bottom:14px;">
      <div class="hero-icon-box">${UI_ICONS.sun}</div>
      <h2 class="screen-title">النهار — الجولة <span style="color:var(--amber);">${G.round}</span></h2>
      <div class="screen-sub">ناقشوا الأحداث ثم صوّتوا بالترتيب</div>
    </div>

    ${dayAnnouncements
      .map(
        (a) => `
      <div class="announcement ${a.type}">
        <div style="display:flex;align-items:center;gap:8px;font-weight:800;margin-bottom:4px;">
          ${ROLE_ICONS[a.icon] || UI_ICONS[a.icon] || UI_ICONS.alert}
          <span>${a.title}</span>
        </div>
        <div class="announcement-body">${a.text}</div>
      </div>`
      )
      .join('')}

    ${
      mayorAlive && !G.mayorRevealed
        ? `<div class="card" style="border-color:var(--amber-border);background:var(--amber-soft);display:flex;align-items:center;justify-content:space-between;gap:10px;">
             <div>
               <div style="font-weight:800;font-size:0.9rem;color:var(--amber);">صلاحية العمدة (سري)</div>
               <div class="screen-sub">صوته حالياً = 1 حتى يكشف نفسه</div>
             </div>
             <button class="btn btn-amber" id="btn-reveal-mayor" style="width:auto;padding:10px 14px;font-size:0.84rem;">كشف العمدة (+${G.mayorVoteWeight})</button>
           </div>`
        : mayorAlive && G.mayorRevealed
        ? `<div class="badge badge-ok" style="display:block;text-align:center;padding:8px;margin-bottom:12px;">العمدة مكشوف رسمياً: صوته يُحسب بـ ${G.mayorVoteWeight} أصوات</div>`
        : ''
    }

    ${
      dayTieMessage
        ? `<div class="warn-box" style="margin-top:0;">
             <div class="warn-icon-pill">${UI_ICONS.alert}</div>
             <div>${dayTieMessage}</div>
           </div>`
        : ''
    }

    <div class="card">
      <div style="font-weight:800;margin-bottom:6px;">1. اختر المصوّت (بالترتيب — ويمكن تعديل أي صوت):</div>
      <div class="voter-bar">
        ${aliveIndices
          .map((vIdx) => {
            const vp = G.players[vIdx];
            const isAct = activeVoterIdx === vIdx;
            const hasV = G.votesByVoter[vIdx] !== undefined;
            const isSilenced = G.silencedPlayer === vIdx;
            return `
            <div class="voter-chip ${isAct ? 'active-voter' : ''} ${hasV ? 'has-voted' : ''}" data-voter-idx="${vIdx}">
              <span>${esc(vp.name)}</span>
              ${isSilenced ? '<span class="badge badge-warn">مُسكَّت</span>' : ''}
              ${hasV ? UI_ICONS.check : ''}
            </div>`;
          })
          .join('')}
      </div>

      <div style="font-weight:800;margin-bottom:8px;">
        2. يصوّت <span style="color:var(--amber);">${activeVoterIdx !== null ? esc(G.players[activeVoterIdx]?.name) : '—'}</span> ضد:
      </div>
      <div class="grid-2">
        ${aliveIndices
          .map((tIdx) => {
            const tp = G.players[tIdx];
            const cnt = counts[tIdx] || 0;
            const isLeading = maxVoteCount > 0 && cnt === maxVoteCount;
            const isMyChoice = activeVoterIdx !== null && G.votesByVoter[activeVoterIdx] === tIdx;
            const voterNames = (votersFor[tIdx] || [])
              .map((v) => (v.weight > 1 ? `${v.name} (×${v.weight})` : v.name))
              .join('، ');
            return `
            <div class="suspect-card ${isLeading ? 'leading' : ''} ${isMyChoice ? 'selected-target' : ''}" data-target-idx="${tIdx}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${esc(tp.name)}</strong>
                <span class="badge ${isLeading ? 'badge-danger' : ''}">${cnt}</span>
              </div>
              ${voterNames ? `<div class="screen-sub" style="font-size:0.72rem;margin-top:4px;">${esc(voterNames)}</div>` : ''}
            </div>`;
          })
          .join('')}
      </div>
    </div>

    <button class="btn btn-amber" id="btn-exec-vote" style="margin-bottom:10px;">${UI_ICONS.check} تأكيد تنفيذ الإعدام</button>
    <button class="btn btn-secondary" id="btn-skip-vote">تخطي التصويت والانتقال لليل</button>
  `;

  bindTopBar(() => confirmEndGame());

  document.getElementById('btn-reveal-mayor')?.addEventListener('click', () => {
    G.mayorRevealed = true;
    SND.reveal();
    showToast(`تم كشف العمدة! صوته الآن يساوي ${G.mayorVoteWeight}`);
    renderDay();
  });

  el.querySelectorAll('.voter-chip').forEach((chip) => {
    chip.onclick = () => {
      activeVoterIdx = Number(chip.dataset.voterIdx);
      SND.tap();
      renderDay();
    };
  });

  el.querySelectorAll('.suspect-card').forEach((card) => {
    card.onclick = () => {
      if (activeVoterIdx === null) return;
      const targetIdx = Number(card.dataset.targetIdx);
      if (G.votesByVoter[activeVoterIdx] === targetIdx) {
        delete G.votesByVoter[activeVoterIdx];
      } else {
        G.votesByVoter[activeVoterIdx] = targetIdx;
        // Auto-advance to next unvoted alive player for speed
        const nextUnvoted = aliveIndices.find((i) => i !== activeVoterIdx && G.votesByVoter[i] === undefined);
        if (nextUnvoted !== undefined) activeVoterIdx = nextUnvoted;
      }
      dayTieMessage = null;
      SND.tap();
      renderDay();
    };
  });

  document.getElementById('btn-skip-vote').onclick = () => {
    G.lawyerProtectedThisRound = null;
    G.round++;
    goTo('s-night');
    renderNight();
  };

  document.getElementById('btn-exec-vote').onclick = () => {
    const res = resolveExecutionVotes(G);
    if (res.status === 'none') {
      showToast('لم يُسجّل أي صوت بعد');
      return;
    }
    if (res.status === 'tie') {
      const tiedNames = res.leaders.map((i) => esc(G.players[i].name)).join(' و ');
      dayTieMessage = `تعادل في الأصوات (${res.maxVotes} صوت) بين <strong>${tiedNames}</strong>! اطلب منهم التبرير — يمكن للجميع تعديل تصويتهم الآن، أو اضغط تخطي التصويت يدوياً.`;
      renderDay();
      return;
    }

    const pi = res.targetIdx;
    const target = G.players[pi];

    if (G.lawyerProtectedThisRound === pi) {
      showExecutionReport(target, { savedByLawyer: true, extraNotes: ['حمى محامي المافيا هذا اللاعب من الإعدام!'] });
      return;
    }

    const judgeAlive = G.players.some((p) => p.alive && p.role === 'judge');
    if (judgeAlive && !G.judgeUsed) {
      showModal(`
        <h3 style="margin-top:0;">تدخل القاضي</h3>
        <p style="color:var(--text2);">حصل <strong>${esc(target.name)}</strong> على أعلى الأصوات. القاضي يملك حق تأجيل الإعدام لمرة واحدة. هل يستخدمه؟</p>
        <div class="grid-2" style="margin-top:16px;">
          <button class="btn btn-amber" id="m-judge-yes">تأجيل الإعدام</button>
          <button class="btn btn-secondary" id="m-judge-no">تنفيذ الإعدام</button>
        </div>
      `);
      document.getElementById('m-judge-yes').onclick = () => {
        closeModal();
        G.judgeUsed = true;
        showExecutionReport(target, { delayedByJudge: true, extraNotes: ['استخدم القاضي صلاحيته وأجّل الإعدام لهذه الجولة!'] });
      };
      document.getElementById('m-judge-no').onclick = () => {
        closeModal();
        performExecution(target);
      };
      return;
    }

    performExecution(target);
  };
}

function performExecution(target) {
  target.alive = false;
  SND.death();

  if (target.role === 'joker') {
    showGameOver('joker', target);
    return;
  }

  const extraNotes = [];
  if (target.role === 'avenger' && !G.avengerUsed) {
    G.avengerUsed = true;
    const alive = G.players.filter((p) => p.alive);
    showModal(`
      <h3 style="margin-top:0;color:var(--red);">المنتقم يأخذ ثأره</h3>
      <p style="color:var(--text2);">أُعدم <strong>${esc(target.name)}</strong>! اختر شخصاً يموت معه:</p>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
        ${alive.map((p) => `<button class="btn btn-secondary av-pick" data-idx="${G.players.indexOf(p)}">${esc(p.name)}</button>`).join('')}
        <button class="btn btn-ghost" id="av-none">يرحل وحيداً</button>
      </div>
    `);
    document.querySelectorAll('.av-pick').forEach((b) => {
      b.onclick = () => {
        const vic = G.players[Number(b.dataset.idx)];
        vic.alive = false;
        extraNotes.push(`أخذ المنتقم معه <strong>${esc(vic.name)}</strong> (${ROLES[vic.role]?.name}).`);
        if (MAFIA_ROLES.includes(vic.role)) {
          const inh = transferMafiaRole(G, vic);
          if (inh) extraNotes.push(`للمنسّق: انتقلت صلاحية المافيا سراً إلى <strong>${esc(inh.name)}</strong>.`);
        }
        const lvAnns = [];
        applyLovers(G, vic, lvAnns);
        lvAnns.forEach((a) => extraNotes.push(a.text));
        closeModal();
        finalizeExecutionReport(target, extraNotes);
      };
    });
    document.getElementById('av-none').onclick = () => {
      closeModal();
      finalizeExecutionReport(target, extraNotes);
    };
    return;
  }

  finalizeExecutionReport(target, extraNotes);
}

function finalizeExecutionReport(target, extraNotes) {
  if (MAFIA_ROLES.includes(target.role)) {
    const inh = transferMafiaRole(G, target);
    if (inh) extraNotes.push(`للمنسّق فقط: انتقلت صلاحية <strong>${ROLES[target.role]?.name}</strong> سراً إلى <strong>${esc(inh.name)}</strong>.`);
  }
  const lvAnns = [];
  applyLovers(G, target, lvAnns);
  lvAnns.forEach((a) => extraNotes.push(a.text));
  showExecutionReport(target, { extraNotes });
}

/* ── INTERACTIVE EXECUTION REPORT CARD BEFORE NIGHT ── */
function showExecutionReport(target, opts = {}) {
  const el = document.getElementById('s-day');
  goTo('s-day');
  const r = ROLES[target.role];
  const isMafia = MAFIA_ROLES.includes(target.role);
  const teamBadgeCls = isMafia ? 'badge-danger' : r.team === 'مدنيون' ? 'badge-ok' : 'badge-warn';
  const notes = opts.extraNotes || [];
  const win = checkWin(G);

  const headline = opts.kicked
    ? 'تم إخراج اللاعب من اللعبة!'
    : opts.savedByLawyer
    ? 'تدخّل محامي المافيا!'
    : opts.delayedByJudge
    ? 'أجّل القاضي الإعدام!'
    : 'صدر حكم الإعدام!';

  el.innerHTML = `
    ${topBarHtml(true)}
    <div class="card" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:28px 20px;">
      <div class="role-anim-stage ${roleAnimClass(target.role)}">
        <div class="hero-icon-box" style="margin:0;">${ROLE_ICONS[target.role] || UI_ICONS.gavel}</div>
      </div>
      <div class="screen-sub" style="margin-bottom:6px;">${headline}</div>
      <div style="font-size:2rem;font-weight:900;color:var(--amber);margin-bottom:8px;">${esc(target.name)}</div>
      <div style="display:flex;align-items:center;gap:8px;justify-content:center;margin-bottom:14px;">
        <span class="badge" style="font-size:0.88rem;padding:5px 12px;">الدور: ${r.name}</span>
        <span class="badge ${teamBadgeCls}" style="font-size:0.88rem;padding:5px 12px;">الفريق: ${r.team}</span>
      </div>
      ${notes
        .map(
          (n) => `
        <div class="warn-box" style="width:100%;margin:6px 0;">
          <div class="warn-icon-pill">${UI_ICONS.alert}</div>
          <div style="text-align:start;">${n}</div>
        </div>`
        )
        .join('')}
      <button class="btn btn-amber" id="btn-after-exec" style="margin-top:18px;">
        ${
          win
            ? 'عرض النتيجة النهائية'
            : opts.fromIntro
            ? `${UI_ICONS.moon} ابدأ الليلة الأولى`
            : opts.kicked
            ? 'متابعة اللعب'
            : `${UI_ICONS.moon} ابدأ الليلة التالية`
        }
      </button>
    </div>
  `;

  bindTopBar(() => confirmEndGame());
  document.getElementById('btn-after-exec').onclick = () => {
    SND.tap();
    if (win) {
      showGameOver(win.winner, win.player, win.lovers);
      return;
    }
    if (opts.fromIntro) {
      G.votesByVoter = {};
      G.activeVoterIdx = null;
      G.round = 1;
      goTo('s-night');
      renderNight();
      return;
    }
    if (opts.kicked) {
      G.votesByVoter = {};
      G.activeVoterIdx = null;
      const ret = opts.returnScreen || 's-day';
      goTo(ret);
      if (ret === 's-intro') renderIntro();
      else if (ret === 's-night') renderNight();
      else if (ret === 's-day') renderDay();
      else if (ret === 's-reveal') renderReveal();
      return;
    }
    G.lawyerProtectedThisRound = null;
    G.round++;
    goTo('s-night');
    renderNight();
  };
}

/* ── GAME OVER ── */
function showGameOver(winner, player = null, lovers = null) {
  G.gameOver = true;
  SND.win();
  goTo('s-gameover');

  const cfgs = {
    mafia: { title: 'المافيا انتصرت', desc: 'سيطرت المافيا على المدينة بالكامل.' },
    civilians: { title: 'المدنيون انتصروا', desc: 'تم كشف جميع أفراد المافيا وعاد الأمان للمدينة.' },
    joker: { title: 'المجنون انتصر', desc: `أُعدم ${esc(player?.name)} كما خطط منذ البداية.` },
    lovers: { title: 'العاشقان يفوزان', desc: `${lovers?.map((p) => esc(p.name)).join(' و ')} بقيا معاً حتى النهاية.` },
    infiltrator: { title: 'المتسلل ينجو', desc: `${esc(player?.name)} بقي آخر شخص حي في المدينة.` }
  };
  const cfg = cfgs[winner] || cfgs.civilians;

  const isWinnerPlayer = (p) => {
    if (winner === 'mafia') return MAFIA_ROLES.includes(p.role);
    if (winner === 'civilians') return !MAFIA_ROLES.includes(p.role) && !['joker', 'infiltrator'].includes(p.role);
    if (winner === 'joker') return p === player;
    if (winner === 'infiltrator') return p === player;
    if (winner === 'lovers') return p.role === 'lover';
    return false;
  };

  document.getElementById('s-gameover').innerHTML = `
    ${topBarHtml(true)}
    <div style="text-align:center;padding:8px 0 14px;">
      <div class="hero-icon-box">${UI_ICONS.trophy}</div>
      <h1 style="margin:0 0 6px;font-size:1.75rem;">النتائج النهائية</h1>
    </div>

    <div class="card" style="text-align:center;border-color:var(--amber-border);background:var(--amber-soft);">
      <div class="screen-sub">النتيجة</div>
      <div style="font-size:1.35rem;font-weight:900;color:var(--amber);margin:4px 0;">${cfg.title}</div>
      <div style="font-size:0.88rem;color:var(--text2);">${cfg.desc}</div>
    </div>

    <div class="card">
      <div style="font-weight:800;margin-bottom:10px;">كشف الأدوار</div>
      ${G.players
        .map((p, idx) => {
          const r = ROLES[p.role];
          const winRow = isWinnerPlayer(p);
          return `
          <div class="rank-row ${winRow ? 'winner-row' : ''}">
            <div style="display:flex;align-items:center;gap:10px;">
              <span>${idx + 1}.</span>
              <span>${esc(p.name)}</span>
              <span class="badge" style="${winRow ? 'background:rgba(0,0,0,0.2);color:#fff;' : ''}">${r.name}</span>
            </div>
            <span>${p.alive ? 'حي' : 'ميت'}</span>
          </div>`;
        })
        .join('')}
    </div>

    <div class="grid-2">
      <button class="btn btn-green" id="btn-play-again">${UI_ICONS.play} لعب مرة أخرى</button>
      <button class="btn btn-secondary" id="btn-edit-roles">${UI_ICONS.refresh} تعديل الأدوار</button>
      <button class="btn btn-secondary" id="btn-edit-players">${UI_ICONS.users} تعديل اللاعبين</button>
      <button class="btn btn-secondary" id="btn-go-home">${UI_ICONS.home} الرئيسية</button>
    </div>
  `;

  bindTopBar();
  document.getElementById('btn-play-again').onclick = () => {
    const res = assignPlayersAndStart(G, savedNames);
    if (!res.ok) {
      goTo('s-setup');
      renderSetup();
      return;
    }
    goTo('s-reveal');
    renderReveal();
  };
  document.getElementById('btn-edit-roles').onclick = () => {
    setupStep = 'roles';
    goTo('s-setup');
    renderSetup();
  };
  document.getElementById('btn-edit-players').onclick = () => {
    setupStep = 'players';
    goTo('s-setup');
    renderSetup();
  };
  document.getElementById('btn-go-home').onclick = () => {
    goTo('s-welcome');
    renderWelcome();
  };
}

function openRulesModal(rolesOnly = false) {
  const all = Object.entries(ROLES);
  showModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h3 style="margin:0;">${rolesOnly ? 'الأدوار (20 دوراً)' : 'شرح اللعبة والقواعد'}</h3>
      <button class="circle-btn" id="m-close-rules" style="width:36px;height:36px;">${UI_ICONS.close}</button>
    </div>
    ${
      !rolesOnly
        ? `<p style="font-size:0.88rem;color:var(--text2);">
             تتبدّل اللعبة بين <strong>الليل</strong> (قدرات سرية) و<strong>النهار</strong> (نقاش وتصويت على الإعدام). تفوز المدينة عند إقصاء كل المافيا، وتفوز المافيا عند تساوي عددها مع البقية.
           </p>`
        : ''
    }
    ${all
      .map(
        ([k, r]) => `
      <div class="role-row">
        <div class="role-icon-box">${ROLE_ICONS[k]}</div>
        <div style="flex:1;min-width:0;">
          <div style="font-weight:800;font-size:0.9rem;">${r.name} <span class="badge">${r.team}</span></div>
          <div class="screen-sub" style="font-size:0.75rem;">${r.desc}</div>
        </div>
      </div>`
      )
      .join('')}
  `);
  document.getElementById('m-close-rules').onclick = closeModal;
}

function confirmEndGame() {
  const inActiveGame = G.players.length > 0 && !G.gameOver && ['s-reveal', 's-intro', 's-night', 's-day'].includes(currentScreen);
  const aliveIndices = G.players.map((p, i) => (p.alive ? i : -1)).filter((i) => i >= 0);
  let selectedKick = null;
  const savedReturnScreen = currentScreen;

  showModal(`
    <h3 style="margin-top:0;">إدارة الجولة الحالية</h3>
    <p style="color:var(--text2);margin-bottom:12px;">يمكنك العودة للرئيسية وإنهاء الجولة، أو إخراج لاعب من اللعب مع كشف دوره وفحص الفوز.</p>
    <div class="grid-2" style="margin-bottom:${inActiveGame && aliveIndices.length > 0 ? '16px' : '0'};">
      <button class="btn btn-amber" id="m-end-yes">نعم، إنهاء الجولة</button>
      <button class="btn btn-secondary" id="m-end-no">متابعة</button>
    </div>
    ${
      inActiveGame && aliveIndices.length > 0
        ? `<div style="border-top:1px solid var(--border);padding-top:14px;">
             <div style="font-weight:800;font-size:0.95rem;margin-bottom:8px;">أو إخراج لاعب من اللعبة (يُعامل كأنه قُتل):</div>
             <div class="grid-2" style="max-height:190px;overflow-y:auto;margin-bottom:12px;">
               ${aliveIndices
                 .map((i) => `<div class="pill-option" data-kick-idx="${i}">${esc(G.players[i].name)}</div>`)
                 .join('')}
             </div>
             <button class="btn btn-secondary" id="m-kick-confirm" disabled style="border-color:rgba(239,68,68,0.45);color:var(--red);">
               ${UI_ICONS.skull} إخراج اللاعب المختار وكشف دوره
             </button>
           </div>`
        : ''
    }
  `);

  document.getElementById('m-end-yes').onclick = () => {
    closeModal();
    goTo('s-welcome');
    renderWelcome();
  };
  document.getElementById('m-end-no').onclick = closeModal;

  const kickBtn = document.getElementById('m-kick-confirm');
  if (kickBtn) {
    document.querySelectorAll('[data-kick-idx]').forEach((pill) => {
      pill.onclick = () => {
        SND.tap();
        document.querySelectorAll('[data-kick-idx]').forEach((x) => x.classList.remove('selected'));
        pill.classList.add('selected');
        selectedKick = Number(pill.dataset.kickIdx);
        kickBtn.disabled = false;
      };
    });
    kickBtn.onclick = () => {
      if (selectedKick === null) return;
      SND.death();
      closeModal();
      const target = G.players[selectedKick];
      target.alive = false;
      const extraNotes = [];
      const loved = applyLovers(G, selectedKick);
      if (loved) extraNotes.push(`مات <strong>${esc(loved.name)}</strong> حزناً على شريكه العاشق.`);
      const inh = transferMafiaRole(G, target.role);
      if (inh) extraNotes.push(`انتقلت صلاحية <strong>${ROLES[target.role]?.name}</strong> سراً إلى <strong>${esc(inh.name)}</strong>.`);
      showExecutionReport(target, { extraNotes, kicked: true, returnScreen: savedReturnScreen });
    };
  }
}

window.handleAndroidBack = () => {
  const modalOpen = !document.getElementById('modal-backdrop').classList.contains('hidden');
  if (modalOpen) {
    closeModal();
    return true;
  }
  if (currentScreen === 's-welcome' || currentScreen === 's-splash') return false;
  if (currentScreen === 's-setup' || currentScreen === 's-gameover' || currentScreen === 's-about') {
    goTo('s-welcome');
    renderWelcome();
    return true;
  }
  confirmEndGame();
  return true;
};

function playSplash() {
  const preloadHero = new Image();
  preloadHero.src = './assets/hero-emblem.png';

  const welcomeEl = document.getElementById('s-welcome');
  renderWelcome();
  welcomeEl.classList.add('active', 'await-splash');

  const splashEl = document.getElementById('s-splash');
  splashEl.innerHTML = `
    <div class="topbar" style="visibility:hidden;pointer-events:none;width:100%;"><span class="circle-btn"></span></div>
    <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12px 4px;width:100%;">
      <div class="hero-emblem-transparent" style="animation:none;">
        <img class="splash-eyes-exact eye-shape" src="./assets/splash-eyes.png" alt="" />
      </div>
      <div style="visibility:hidden;width:100%;display:flex;flex-direction:column;align-items:center;pointer-events:none;">
        <p class="screen-sub" style="font-size:0.98rem;max-width:320px;margin:0 0 26px;">
          اسأل، استنتج، واكتشف المافيا قبل أن تبتلع المدينة!
        </p>
        <button class="btn btn-amber" style="margin-bottom:12px;">${UI_ICONS.play} ابدأ اللعب</button>
        <div class="grid-2" style="width:100%;">
          <button class="btn btn-secondary">${UI_ICONS.book} شرح اللعبة</button>
          <button class="btn btn-secondary">${UI_ICONS.info} من نحن</button>
        </div>
      </div>
    </div>
  `;
  splashEl.classList.add('active');
  currentScreen = 's-splash';
  SND.splashMystery();

  setTimeout(() => {
    welcomeEl.classList.remove('await-splash');
    welcomeEl.classList.add('welcome-reveal');
    splashEl.classList.add('splash-hiding');
    currentScreen = 's-welcome';
    setTimeout(() => {
      splashEl.classList.remove('active', 'splash-hiding');
    }, 360);
  }, 1950);
}

loadSettings();
playSplash();
