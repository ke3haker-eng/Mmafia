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
  checkWin
} from './engine.js';

const LS_KEY = 'mafia_v12_settings';
let G = createInitialGame();
let savedNames = [];
let soundEnabled = true;
let audioCtx = null;
let currentScreen = 's-welcome';
let witchMode = 'revive';
let dayAnnouncements = [];

function playTone(freq, dur = 0.12, type = 'sine', vol = 0.12) {
  if (!soundEnabled || typeof window === 'undefined') return;
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch {
    // ignore audio errors
  }
}

const SND = {
  tap: () => playTone(520, 0.06, 'sine', 0.07),
  reveal: () => playTone(660, 0.14, 'triangle', 0.1),
  death: () => playTone(160, 0.28, 'sawtooth', 0.14),
  win: () => {
    playTone(523, 0.14, 'triangle', 0.12);
    setTimeout(() => playTone(659, 0.18, 'triangle', 0.12), 140);
  }
};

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
  const names = [];
  for (let i = 0; i < G.playerCount; i++) {
    names.push(document.getElementById(`pname-${i}`)?.value || savedNames[i] || '');
  }
  savedNames = names;
  try {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({ playerCount: G.playerCount, names, roles: G.roles, soundEnabled })
    );
  } catch {
    // ignore storage quota errors
  }
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (s.playerCount) G.playerCount = Math.max(5, Math.min(30, s.playerCount));
    if (s.roles) Object.assign(G.roles, s.roles);
    if (Array.isArray(s.names)) savedNames = s.names;
    if (typeof s.soundEnabled === 'boolean') soundEnabled = s.soundEnabled;
  } catch {
    // ignore corrupt storage
  }
}

/* ── WELCOME ── */
function renderWelcome() {
  const el = document.getElementById('s-welcome');
  el.innerHTML = `
    <div class="topbar">
      <span></span>
      <button class="icon-btn" id="btn-sound-welcome" aria-label="Sound">${soundEnabled ? UI_ICONS.soundOn : UI_ICONS.soundOff}</button>
    </div>
    <div class="welcome-hero">
      <div class="logo-badge">${UI_ICONS.logo}</div>
      <div class="w-sub">لعبة الليل والخداع</div>
      <h1 class="w-title">المافيا</h1>
      <p class="w-desc">في مدينة تحكمها الأسرار، لا أحد بريء حتى تثبت براءته. هل تستطيع كشف الظلام قبل أن يبتلعك؟</p>
      <div class="stats-row">
        <div class="stat-card"><div class="stat-num">20</div><div class="stat-lbl">دور متكامل</div></div>
        <div class="stat-card"><div class="stat-num">3</div><div class="stat-lbl">فصائل</div></div>
        <div class="stat-card"><div class="stat-num">5-30</div><div class="stat-lbl">لاعب</div></div>
      </div>
      <button class="btn btn-primary" id="btn-go-setup" style="margin-bottom:10px;">${UI_ICONS.play} ابدأ اللعبة</button>
      <button class="btn btn-secondary" id="btn-show-rules">${UI_ICONS.book} الأدوار والقواعد</button>
    </div>
  `;

  document.getElementById('btn-sound-welcome').onclick = () => {
    soundEnabled = !soundEnabled;
    saveSettings();
    renderWelcome();
  };
  document.getElementById('btn-go-setup').onclick = () => {
    SND.tap();
    goTo('s-setup');
    renderSetup();
  };
  document.getElementById('btn-show-rules').onclick = () => {
    SND.tap();
    openRulesModal();
  };
}

/* ── SETUP ── */
function renderSetup() {
  const el = document.getElementById('s-setup');
  const val = validateSetup(G.playerCount, G.roles);

  const renderRoleList = (keys, teamCls) =>
    keys
      .map((k) => {
        const r = ROLES[k];
        return `
        <div class="role-row">
          <div class="role-icon-box ${teamCls}">${ROLE_ICONS[k] || UI_ICONS.user}</div>
          <div class="role-info">
            <div class="role-name">${r.name}</div>
            <div class="role-desc">${r.desc}</div>
          </div>
          <div class="role-stepper">
            <button class="step-btn" data-role="${k}" data-delta="-1">-</button>
            <span class="step-val">${G.roles[k] || 0}</span>
            <button class="step-btn" data-role="${k}" data-delta="1">+</button>
          </div>
        </div>`;
      })
      .join('');

  el.innerHTML = `
    <div class="topbar">
      <button class="icon-btn" id="btn-back-welcome">${UI_ICONS.back}</button>
      <div class="topbar-title-wrap">
        <h2 class="screen-title">إعداد اللعبة</h2>
        <div class="screen-sub">اضبط عدد اللاعبين ووزّع الأدوار</div>
      </div>
    </div>

    <div class="card">
      <div class="section-label">عدد اللاعبين</div>
      <div class="count-control">
        <button class="count-btn" id="btn-cnt-dec">-</button>
        <div><div class="count-val">${G.playerCount}</div><div class="screen-sub">لاعب</div></div>
        <button class="count-btn" id="btn-cnt-inc">+</button>
      </div>
    </div>

    <div class="card">
      <div class="section-label">أسماء اللاعبين</div>
      <div class="player-grid">
        ${Array.from({ length: G.playerCount }, (_, i) => `
          <input class="player-input" id="pname-${i}" placeholder="لاعب ${i + 1}" value="${esc(savedNames[i] || '')}" />
        `).join('')}
      </div>
    </div>

    <div class="card">
      <div class="section-label" style="color:var(--red);">فريق المافيا</div>
      ${renderRoleList(MAFIA_ROLES, 'team-mafia')}
      <div class="section-label" style="color:var(--green);margin-top:14px;">فريق المدنيين</div>
      ${renderRoleList(CIV_ROLES, 'team-civ')}
      <div class="section-label" style="color:var(--gold);margin-top:14px;">المستقلون</div>
      ${renderRoleList(IND_ROLES, 'team-ind')}
      <div class="badge ${val.ok ? 'badge-ok' : 'badge-danger'}" style="display:block;text-align:center;padding:8px;margin-top:10px;">
        ${val.ok ? `مدنيون عاديون: ${val.civilians} لاعب` : val.error}
      </div>
    </div>

    <button class="btn btn-primary" id="btn-start-game" ${val.ok ? '' : 'disabled'}>${UI_ICONS.play} توزيع الأدوار وبدء اللعبة</button>
  `;

  document.getElementById('btn-back-welcome').onclick = () => {
    saveSettings();
    goTo('s-welcome');
    renderWelcome();
  };
  document.getElementById('btn-cnt-dec').onclick = () => {
    saveSettings();
    G.playerCount = Math.max(5, G.playerCount - 1);
    SND.tap();
    renderSetup();
  };
  document.getElementById('btn-cnt-inc').onclick = () => {
    saveSettings();
    G.playerCount = Math.min(30, G.playerCount + 1);
    SND.tap();
    renderSetup();
  };
  for (let i = 0; i < G.playerCount; i++) {
    document.getElementById(`pname-${i}`)?.addEventListener('input', saveSettings);
  }
  el.querySelectorAll('.step-btn').forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.role;
      const d = Number(btn.dataset.delta);
      G.roles[k] = Math.max(0, (G.roles[k] || 0) + d);
      SND.tap();
      saveSettings();
      renderSetup();
    };
  });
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

/* ── REVEAL ── */
function renderReveal() {
  const el = document.getElementById('s-reveal');
  const p = G.players[G.revealIndex];
  const r = ROLES[p.role];
  const showGmNote = r.gmOnly && p.role !== 'fakeDetective';

  el.innerHTML = `
    <div class="topbar">
      <button class="icon-btn" id="btn-abort-reveal">${UI_ICONS.home}</button>
      <div class="topbar-title-wrap">
        <h2 class="screen-title">توزيع الأدوار</h2>
        <div class="screen-sub">مرّر الهاتف لكل لاعب بسرية تامة</div>
      </div>
    </div>

    <div class="progress-dots">
      ${G.players.map((_, i) => `<div class="prog-dot ${i < G.revealIndex ? 'done' : i === G.revealIndex ? 'current' : ''}"></div>`).join('')}
    </div>

    <div style="text-align:center;margin-bottom:14px;font-size:1.1rem;font-weight:800;">
      دور اللاعب: <span style="color:var(--gold);">${esc(p.name)}</span>
    </div>

    <div class="reveal-card" id="reveal-card">
      ${
        !G.cardShown
          ? `<div class="reveal-icon-wrap">${UI_ICONS.lock}</div>
             <div style="font-size:1.2rem;font-weight:800;">اضغط لكشف دورك السري</div>
             <div class="screen-sub" style="margin-top:6px;">تأكد أن الآخرين لا ينظرون للشاشة</div>`
          : `<div class="reveal-icon-wrap">${ROLE_ICONS[p.role] || UI_ICONS.user}</div>
             <div style="font-size:1.45rem;font-weight:900;color:var(--gold);margin-bottom:8px;">${r.pCard.n}</div>
             <div style="font-size:0.95rem;color:var(--text2);max-width:340px;">${r.pCard.d}</div>
             <div class="badge" style="margin-top:14px;">الفريق: ${r.team}</div>
             ${showGmNote ? `<div class="gm-box">${r.gmOnly}</div>` : ''}`
      }
    </div>

    ${
      G.cardShown
        ? `<button class="btn btn-primary" id="btn-reveal-next">
             ${G.revealIndex < G.players.length - 1 ? 'التالي — اللاعب الموالي' : 'ابدأ الليلة الأولى'}
           </button>`
        : ''
    }
  `;

  document.getElementById('btn-abort-reveal').onclick = () => confirmEndGame();
  document.getElementById('reveal-card').onclick = () => {
    if (!G.cardShown) {
      G.cardShown = true;
      SND.reveal();
      renderReveal();
    }
  };
  document.getElementById('btn-reveal-next')?.addEventListener('click', () => {
    SND.tap();
    G.revealIndex++;
    if (G.revealIndex >= G.players.length) {
      goTo('s-night');
      renderNight();
    } else {
      renderReveal();
    }
  });
}

function renderStatusPills() {
  const alive = G.players.filter((p) => p.alive);
  const ma = alive.filter((p) => MAFIA_ROLES.includes(p.role)).length;
  const ca = alive.length - ma;
  return `
    <div class="status-bar">
      <div class="status-pill"><strong style="color:var(--red);">${ma}</strong>مافيا</div>
      <div class="status-pill"><strong>${alive.length}</strong>أحياء</div>
      <div class="status-pill"><strong style="color:var(--green);">${ca}</strong>مدنيون وباقي</div>
    </div>
  `;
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
        <div class="section-label">
          <span class="role-icon-box team-ind" style="width:32px;height:32px;">${ROLE_ICONS[roleKey] || UI_ICONS.moon}</span>
          <div>
            <div>${title} ${optional ? '<span class="badge">اختياري</span>' : ''}</div>
            <div class="screen-sub" style="font-weight:400;">${sub}</div>
          </div>
        </div>
        <div class="pick-list">
          ${targets
            .map((p) => {
              const pi = G.players.indexOf(p);
              return `<div class="pick-item ${selectedIdx === pi ? 'selected' : ''}" data-key="${actionKey}" data-idx="${pi}">
                <span>${esc(p.name)}</span>
                ${selectedIdx === pi ? UI_ICONS.check : ''}
              </div>`;
            })
            .join('')}
        </div>
      </div>
    `;
  };

  let cardsHtml = '';
  if (alive.some((p) => MAFIA_ROLES.includes(p.role))) {
    cardsHtml += actionCard('mafia', 'المافيا تختار ضحيتها', 'حددوا الهدف بصمت', 'mafiaKill', alive);
  }
  if (hasAlive('silencer')) {
    cardsHtml += actionCard('silencer', 'المُسكِّت يختار ضحيته', 'من يُمنع من الكلام والتصويت غداً؟', 'silencerTarget', alive, true);
  }
  if (!G.nightActions.lawyerUsed && hasAlive('lawyer')) {
    cardsHtml += actionCard('lawyer', 'محامي المافيا يحمي لاعباً', 'حماية من الإعدام لمرة واحدة', 'lawyerProtect', alive, true);
  }
  if (hasAlive('doctor')) {
    cardsHtml += actionCard('doctor', 'الطبيب ينقذ شخصاً', 'اختر من تحميه الليلة (يمكنك حماية نفسك)', 'doctorSave', alive, true);
  }
  if (hasAlive('detective')) {
    cardsHtml += actionCard('detective', 'المحقق يحقق', 'اختر لاعباً لكشف هويته', 'detectiveCheck', alive, true);
  }
  if (hasAlive('fakeDetective')) {
    cardsHtml += actionCard('fakeDetective', 'المحقق المزيف يحقق', 'نتائجه معكوسة سراً للمنسّق', 'fakeDetectiveCheck', alive, true);
  }
  if (hasAlive('guard')) {
    cardsHtml += actionCard('guard', 'الحارس يحمي لاعباً', 'يكشف المهاجم إذا استُهدف المحروس', 'guardProtect', alive, true);
  }
  if (hasAlive('witch') && (!G.nightActions.witchReviveUsed || !G.nightActions.witchPoisonUsed)) {
    const witchTargets = witchMode === 'revive' ? dead : alive;
    const wKey = witchMode === 'revive' ? 'witchRevive' : 'witchPoison';
    const selectedW = G.nightActions[wKey];
    cardsHtml += `
      <div class="card">
        <div class="section-label">
          <span class="role-icon-box team-civ" style="width:32px;height:32px;">${ROLE_ICONS.witch}</span>
          <div><div>الساحرة <span class="badge">اختياري</span></div><div class="screen-sub" style="font-weight:400;">كل جرعة تُستخدم مرة واحدة فقط</div></div>
        </div>
        <div style="display:flex;gap:8px;margin-bottom:10px;">
          ${!G.nightActions.witchReviveUsed ? `<button class="btn ${witchMode === 'revive' ? 'btn-gold' : 'btn-secondary'}" id="btn-witch-rev" style="padding:10px;">جرعة إحياء (${dead.length})</button>` : ''}
          ${!G.nightActions.witchPoisonUsed ? `<button class="btn ${witchMode === 'poison' ? 'btn-primary' : 'btn-secondary'}" id="btn-witch-poi" style="padding:10px;">جرعة تسميم</button>` : ''}
        </div>
        <div class="pick-list">
          ${witchTargets
            .map((p) => {
              const pi = G.players.indexOf(p);
              return `<div class="pick-item ${selectedW === pi ? 'selected' : ''}" data-witch-key="${wKey}" data-idx="${pi}">
                <span>${esc(p.name)}</span>
                ${selectedW === pi ? UI_ICONS.check : ''}
              </div>`;
            })
            .join('')}
        </div>
      </div>
    `;
  }
  if (!G.nightActions.sniperUsed && hasAlive('sniper')) {
    cardsHtml += actionCard('sniper', 'القناص يستهدف', 'طلقة واحدة فقط طوال اللعبة', 'sniperKill', alive.filter((p) => p.role !== 'sniper'), true);
  }
  if (hasAlive('journalist') && dead.length > 0) {
    cardsHtml += actionCard('journalist', 'الصحفي يحقق في الموتى', 'يكشف دور لاعب متوفى', 'journalistCheck', dead, true);
  }

  el.innerHTML = `
    <div class="topbar">
      <button class="icon-btn" id="btn-end-early-night">${UI_ICONS.home}</button>
      <div class="topbar-title-wrap">
        <div class="phase-badge">${UI_ICONS.moon} الليلة رقم ${G.round}</div>
      </div>
      <button class="icon-btn" id="btn-sound-night">${soundEnabled ? UI_ICONS.soundOn : UI_ICONS.soundOff}</button>
    </div>

    ${renderStatusPills()}
    ${cardsHtml}

    <button class="btn btn-gold" id="btn-end-night">${UI_ICONS.sun} انتهى الليل — بداية النهار</button>
  `;

  document.getElementById('btn-end-early-night').onclick = () => confirmEndGame();
  document.getElementById('btn-sound-night').onclick = () => {
    soundEnabled = !soundEnabled;
    saveSettings();
    renderNight();
  };

  el.querySelectorAll('.pick-item[data-key]').forEach((item) => {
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

  el.querySelectorAll('.pick-item[data-witch-key]').forEach((item) => {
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
    G.votes = {};
    G.votedFor = null;
    goTo('s-day');
    renderDay();
  };
}

/* ── DAY & VOTE ── */
function renderDay() {
  const el = document.getElementById('s-day');
  const alive = G.players.filter((p) => p.alive);
  const mayorAlive = alive.some((p) => p.role === 'mayor');

  el.innerHTML = `
    <div class="topbar">
      <button class="icon-btn" id="btn-end-early-day">${UI_ICONS.home}</button>
      <div class="topbar-title-wrap">
        <div class="phase-badge">${UI_ICONS.sun} النهار — الجولة ${G.round}</div>
      </div>
      <button class="icon-btn" id="btn-sound-day">${soundEnabled ? UI_ICONS.soundOn : UI_ICONS.soundOff}</button>
    </div>

    ${renderStatusPills()}

    <div id="day-anns">
      ${dayAnnouncements
        .map(
          (a) => `
        <div class="announcement ${a.type}">
          <div class="ann-head">${ROLE_ICONS[a.icon] || UI_ICONS[a.icon] || UI_ICONS.alert} <span>${a.title}</span></div>
          <div class="ann-body">${a.text}</div>
        </div>`
        )
        .join('')}
    </div>

    <div class="card">
      <div class="section-label">
        ${UI_ICONS.gavel} التصويت على الإعدام
        ${mayorAlive ? '<span class="badge badge-warn">العمدة حي: صوته = 2</span>' : ''}
      </div>
      ${alive
        .map((p) => {
          const pi = G.players.indexOf(p);
          const isSilenced = G.silencedPlayer === pi;
          const isProt = G.lawyerProtectedThisRound === pi;
          return `
          <div class="vote-row ${G.votedFor === pi ? 'voted' : ''}" data-vote-idx="${pi}">
            <div>
              <strong>${esc(p.name)}</strong>
              ${isSilenced ? '<span class="badge badge-warn">مُسكَّت (لا يصوّت)</span>' : ''}
              ${isProt ? '<span class="badge badge-ok">محمي بالمحامي</span>' : ''}
            </div>
            <span class="badge">${G.votes[pi] || 0}</span>
          </div>`;
        })
        .join('')}
      <button class="btn btn-primary" id="btn-exec-vote" style="margin-top:10px;margin-bottom:8px;">${UI_ICONS.gavel} تنفيذ حكم الإعدام</button>
      <button class="btn btn-ghost" id="btn-skip-vote">تخطي التصويت والانتقال لليل</button>
    </div>
  `;

  document.getElementById('btn-end-early-day').onclick = () => confirmEndGame();
  document.getElementById('btn-sound-day').onclick = () => {
    soundEnabled = !soundEnabled;
    saveSettings();
    renderDay();
  };

  el.querySelectorAll('.vote-row').forEach((row) => {
    row.onclick = () => {
      const idx = Number(row.dataset.voteIdx);
      G.votes = {};
      G.votedFor = idx;
      G.votes[idx] = 1;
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
    if (G.votedFor === null) {
      showToast('اختر لاعباً للإعدام أولاً');
      return;
    }
    const pi = G.votedFor;
    const target = G.players[pi];

    if (G.lawyerProtectedThisRound === pi) {
      dayAnnouncements.push({
        type: 'neutral',
        icon: 'lawyer',
        title: 'المحامي يتدخل',
        text: `حمى محامي المافيا <strong>${esc(target.name)}</strong> من الإعدام في هذه الجولة.`
      });
      G.lawyerProtectedThisRound = null;
      G.round++;
      goTo('s-night');
      renderNight();
      return;
    }

    const judgeAlive = G.players.some((p) => p.alive && p.role === 'judge');
    if (judgeAlive && !G.judgeUsed) {
      showModal(`
        <h3 style="margin-top:0;">تدخل القاضي</h3>
        <p style="color:var(--text2);">القاضي يملك حق تأجيل إعدام <strong>${esc(target.name)}</strong> لمرة واحدة. هل يستخدمه؟</p>
        <div style="display:flex;gap:10px;margin-top:16px;">
          <button class="btn btn-gold" id="m-judge-yes">تأجيل الإعدام</button>
          <button class="btn btn-secondary" id="m-judge-no">تنفيذ الإعدام</button>
        </div>
      `);
      document.getElementById('m-judge-yes').onclick = () => {
        closeModal();
        G.judgeUsed = true;
        G.lawyerProtectedThisRound = null;
        G.round++;
        goTo('s-night');
        renderNight();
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

  if (target.role === 'avenger' && !G.avengerUsed) {
    G.avengerUsed = true;
    const alive = G.players.filter((p) => p.alive);
    showModal(`
      <h3 style="margin-top:0;color:var(--red);">المنتقم يأخذ ثأره</h3>
      <p style="color:var(--text2);">أُعدم <strong>${esc(target.name)}</strong>! اختر شخصاً يموت معه:</p>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
        ${alive
          .map((p) => {
            const idx = G.players.indexOf(p);
            return `<button class="btn btn-secondary av-pick" data-idx="${idx}">${esc(p.name)}</button>`;
          })
          .join('')}
        <button class="btn btn-ghost" id="av-none">يرحل وحيداً</button>
      </div>
    `);
    document.querySelectorAll('.av-pick').forEach((b) => {
      b.onclick = () => {
        const vic = G.players[Number(b.dataset.idx)];
        vic.alive = false;
        if (MAFIA_ROLES.includes(vic.role)) transferMafiaRole(G, vic);
        applyLovers(G, vic, dayAnnouncements);
        closeModal();
        finishExecution(target);
      };
    });
    document.getElementById('av-none').onclick = () => {
      closeModal();
      finishExecution(target);
    };
    return;
  }

  finishExecution(target);
}

function finishExecution(target) {
  if (MAFIA_ROLES.includes(target.role)) {
    transferMafiaRole(G, target);
  }
  const extra = [];
  applyLovers(G, target, extra);
  const win = checkWin(G);
  if (win) {
    showGameOver(win.winner, win.player, win.lovers);
    return;
  }
  G.lawyerProtectedThisRound = null;
  G.round++;
  goTo('s-night');
  renderNight();
}

/* ── GAME OVER ── */
function showGameOver(winner, player = null, lovers = null) {
  G.gameOver = true;
  SND.win();
  goTo('s-gameover');

  const cfgs = {
    mafia: { color: 'var(--red)', title: 'المافيا انتصرت', desc: 'سيطرت المافيا على المدينة بالكامل.' },
    civilians: { color: 'var(--green)', title: 'المدنيون انتصروا', desc: 'تم كشف جميع أفراد المافيا وعاد الأمان للمدينة.' },
    joker: { color: 'var(--purple)', title: 'المجنون انتصر', desc: `أُعدم ${esc(player?.name)} كما خطط منذ البداية.` },
    lovers: { color: 'var(--gold)', title: 'العاشقان يفوزان', desc: `${lovers?.map((p) => esc(p.name)).join(' و ')} بقيا معاً حتى النهاية.` },
    infiltrator: { color: 'var(--blue)', title: 'المتسلل ينجو', desc: `${esc(player?.name)} بقي آخر شخص حي في المدينة.` }
  };
  const cfg = cfgs[winner] || cfgs.civilians;

  document.getElementById('s-gameover').innerHTML = `
    <div style="text-align:center;padding:24px 0 18px;">
      <div class="reveal-icon-wrap" style="margin:0 auto 14px;color:${cfg.color};">${UI_ICONS.trophy}</div>
      <h1 style="margin:0 0 8px;color:${cfg.color};">${cfg.title}</h1>
      <p style="color:var(--text2);margin:0;">${cfg.desc}</p>
    </div>

    <div class="card">
      <div class="section-label">كشف جميع الأدوار</div>
      ${G.players
        .map((p) => {
          const r = ROLES[p.role];
          return `
          <div class="vote-row" style="cursor:default;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="role-icon-box" style="width:32px;height:32px;">${ROLE_ICONS[p.role] || UI_ICONS.user}</span>
              <div>
                <strong>${esc(p.name)}</strong>
                <div class="screen-sub">${r.name} (${r.team})</div>
              </div>
            </div>
            <span class="badge ${p.alive ? 'badge-ok' : 'badge-danger'}">${p.alive ? 'حي' : 'ميت'}</span>
          </div>`;
        })
        .join('')}
    </div>

    <button class="btn btn-primary" id="btn-play-again" style="margin-bottom:10px;">${UI_ICONS.refresh} لعبة جديدة</button>
    <button class="btn btn-secondary" id="btn-go-home">${UI_ICONS.home} القائمة الرئيسية</button>
  `;

  document.getElementById('btn-play-again').onclick = () => {
    goTo('s-setup');
    renderSetup();
  };
  document.getElementById('btn-go-home').onclick = () => {
    goTo('s-welcome');
    renderWelcome();
  };
}

function openRulesModal() {
  const all = Object.entries(ROLES);
  showModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <h3 style="margin:0;">الأدوار والقواعد (20 دوراً)</h3>
      <button class="icon-btn" id="m-close-rules">X</button>
    </div>
    <p style="font-size:0.86rem;color:var(--text2);">
      تتبدّل اللعبة بين <strong>الليل</strong> (قدرات سرية) و<strong>النهار</strong> (نقاش وتصويت على الإعدام). تفوز المدينة عند إقصاء كل المافيا، وتفوز المافيا عند تساوي عددها مع البقية.
    </p>
    ${all
      .map(
        ([k, r]) => `
      <div class="role-row">
        <div class="role-icon-box">${ROLE_ICONS[k]}</div>
        <div class="role-info">
          <div class="role-name">${r.name} <span class="badge">${r.team}</span></div>
          <div class="role-desc">${r.desc}</div>
        </div>
      </div>`
      )
      .join('')}
  `);
  document.getElementById('m-close-rules').onclick = closeModal;
}

function confirmEndGame() {
  showModal(`
    <h3 style="margin-top:0;">إنهاء اللعبة الحالية؟</h3>
    <p style="color:var(--text2);">سيتم العودة إلى القائمة الرئيسية وإلغاء الجولة الحالية.</p>
    <div style="display:flex;gap:10px;margin-top:16px;">
      <button class="btn btn-primary" id="m-end-yes">نعم، إنهاء</button>
      <button class="btn btn-secondary" id="m-end-no">متابعة اللعب</button>
    </div>
  `);
  document.getElementById('m-end-yes').onclick = () => {
    closeModal();
    goTo('s-welcome');
    renderWelcome();
  };
  document.getElementById('m-end-no').onclick = closeModal;
}

window.handleAndroidBack = () => {
  const modalOpen = !document.getElementById('modal-backdrop').classList.contains('hidden');
  if (modalOpen) {
    closeModal();
    return true;
  }
  if (currentScreen === 's-welcome') return false;
  if (currentScreen === 's-setup' || currentScreen === 's-gameover') {
    goTo('s-welcome');
    renderWelcome();
    return true;
  }
  confirmEndGame();
  return true;
};

loadSettings();
renderWelcome();
