export const MAFIA_ROLES = ['silencer', 'mafia', 'bossMafia', 'lawyer', 'spy'];
export const CIV_ROLES = ['doctor', 'detective', 'fakeDetective', 'sniper', 'guard', 'witch', 'journalist', 'child', 'judge', 'mayor'];
export const IND_ROLES = ['joker', 'avenger', 'lover', 'infiltrator'];
export const MAFIA_SPECIAL = ['silencer', 'lawyer', 'spy', 'bossMafia'];

export const ROLES = {
  silencer: {
    name: 'المُسكِّت',
    desc: 'يُسكت شخصاً كل ليلة — لا يستطيع التصويت أو الكلام في النهار',
    team: 'مافيا',
    cls: 'silencer',
    pCard: {
      n: 'مُسكِّت المافيا',
      d: 'أنت صوت الصمت. كل ليلة تختار ضحية تُلجم لسانها حتى نهاية اليوم التالي. لا يحق لها الكلام ولا التصويت.'
    },
    gmOnly: 'في النهار: اللاعب المُسكَّت لا يحق له الكلام أو التصويت. نبّهه سراً في بداية النهار.'
  },
  mafia: {
    name: 'عضو المافيا',
    desc: 'يقتل شخصاً كل ليلة مع الفريق',
    team: 'مافيا',
    cls: 'mafia',
    pCard: {
      n: 'عضو المافيا',
      d: 'أنت من المافيا. كل ليلة تتفق مع زملائك على استهداف ضحية. تعاون بذكاء واخفِ هويتك في النهار.'
    },
    gmOnly: null
  },
  bossMafia: {
    name: 'زعيم المافيا',
    desc: 'يظهر للمحقق كمدني بريء',
    team: 'مافيا',
    cls: 'bossMafia',
    pCard: {
      n: 'زعيم المافيا',
      d: 'أنت قائد المافيا. إذا حقّق فيك المحقق، تظهر نتيجته "مدني بريء". ضلّل الجميع وقُد فريقك من الخفاء.'
    },
    gmOnly: 'إذا حقّق المحقق في هذا اللاعب، أعطه نتيجة "بريء" حتى لو كان مافيا.'
  },
  lawyer: {
    name: 'محامي المافيا',
    desc: 'يحمي لاعباً من الإعدام مرة واحدة',
    team: 'مافيا',
    cls: 'lawyer',
    pCard: {
      n: 'محامي المافيا',
      d: 'أنت محامي المافيا. مرة واحدة طوال اللعبة، يمكنك حماية زميل من الإعدام بالتصويت. استخدمها في اللحظة الحاسمة.'
    },
    gmOnly: 'إذا استخدم هذا اللاعب الحماية، لا يُعدم المحمي حتى لو صوّت عليه الجميع.'
  },
  spy: {
    name: 'الجاسوس',
    desc: 'مافيا يعرف نتائج المحقق كل ليلة',
    team: 'مافيا',
    cls: 'spy',
    pCard: {
      n: 'جاسوس المافيا',
      d: 'أنت الجاسوس. كل ليلة تعرف نتيجة تحقيق المحقق تلقائياً. استخدم هذه المعلومات لتوجيه المافيا.'
    },
    gmOnly: 'كل ليلة يحقق فيها المحقق، أعلم هذا اللاعب سراً بنتيجة التحقيق.'
  },
  doctor: {
    name: 'الطبيب',
    desc: 'ينقذ شخصاً من الموت كل ليلة',
    team: 'مدنيون',
    cls: 'doctor',
    pCard: {
      n: 'الطبيب',
      d: 'أنت حارس الأرواح. كل ليلة تختار شخصاً لحمايته. إذا استهدفته المافيا فستنقذ حياته. يمكنك حماية نفسك أيضاً.'
    },
    gmOnly: null
  },
  detective: {
    name: 'المحقق',
    desc: 'يكشف كل ليلة هوية شخص',
    team: 'مدنيون',
    cls: 'detective',
    pCard: {
      n: 'المحقق',
      d: 'أنت الشرطي المتمرس. كل ليلة تحقق في لاعب والمنسّق يخبرك: مافيا أم بريء؟ انشر معلوماتك بذكاء.'
    },
    gmOnly: null
  },
  fakeDetective: {
    name: 'المحقق المزيف',
    desc: 'يعتقد أنه محقق لكن نتائجه معكوسة',
    team: 'مدنيون',
    cls: 'fakeDetective',
    pCard: {
      n: 'المحقق',
      d: 'أنت المحقق. كل ليلة تحقق في هوية لاعب والمنسّق يخبرك بالنتيجة. استخدم معلوماتك لكشف المافيا.'
    },
    gmOnly: 'للمنسّق فقط: اعكس النتيجة دائماً — المافيا يظهر بريئاً والبريء يظهر مافيا. اللاعب لا يعلم.'
  },
  sniper: {
    name: 'القناص',
    desc: 'يملك رصاصة واحدة فقط طوال اللعبة',
    team: 'مدنيون',
    cls: 'sniper',
    pCard: {
      n: 'القناص',
      d: 'أنت القناص النخبة. تملك رصاصة واحدة لا تُعاد. كل ليلة يمكنك استخدامها لقتل مشتبه به مباشرة. فكّر جيداً.'
    },
    gmOnly: null
  },
  guard: {
    name: 'الحارس',
    desc: 'يحمي شخصاً ويكشف هوية مهاجمه',
    team: 'مدنيون',
    cls: 'guard',
    pCard: {
      n: 'الحارس',
      d: 'أنت الحارس. كل ليلة تحرس لاعباً. إذا هاجمته المافيا، يُكشف اسم أحد المهاجمين للجميع صباحاً.'
    },
    gmOnly: 'إذا هاجمت المافيا الشخص المحروس: أعلن اسم عضو مافيا عشوائي صباحاً.'
  },
  witch: {
    name: 'الساحرة',
    desc: 'جرعة إحياء + جرعة قتل (مرة واحدة لكل منهما)',
    team: 'مدنيون',
    cls: 'witch',
    pCard: {
      n: 'الساحرة',
      d: 'تملكين جرعتين: جرعة الإحياء (تعيد متوفياً للحياة) وجرعة السُّم (تقتل أي شخص). كل جرعة تُستخدم مرة واحدة فقط.'
    },
    gmOnly: null
  },
  journalist: {
    name: 'الصحفي',
    desc: 'يكشف دور لاعب ميت كل ليلة',
    team: 'مدنيون',
    cls: 'journalist',
    pCard: {
      n: 'الصحفي',
      d: 'أنت الصحفي المحقق. كل ليلة تختار متوفياً وتكتشف دوره الحقيقي. استخدم هذه المعرفة لبناء القضية ضد المافيا.'
    },
    gmOnly: null
  },
  child: {
    name: 'الطفل البريء',
    desc: 'إذا قُتل ليلاً، يُكشف أحد قتلته',
    team: 'مدنيون',
    cls: 'child',
    pCard: {
      n: 'الطفل البريء',
      d: 'أنت الطفل البريء. قوتك في الشهادة: إذا قتلتك المافيا ليلاً، يُكشف اسم أحد قتلتك للجميع صباحاً.'
    },
    gmOnly: 'إذا قُتل ليلاً: أعلن صباحاً اسم أحد أفراد المافيا.'
  },
  judge: {
    name: 'القاضي',
    desc: 'يستطيع تأجيل الإعدام مرة واحدة',
    team: 'مدنيون',
    cls: 'judge',
    pCard: {
      n: 'قاضي المدينة',
      d: 'أنت قاضي المدينة. مرة واحدة في اللعبة، يمكنك تأجيل إعدام شخص تم التصويت عليه. استخدم هذه السلطة بحكمة.'
    },
    gmOnly: null
  },
  mayor: {
    name: 'العمدة',
    desc: 'صوته يساوي صوتين في التصويت',
    team: 'مدنيون',
    cls: 'mayor',
    pCard: {
      n: 'عمدة المدينة',
      d: 'أنت عمدة المدينة. صوتك يزن ضعف أي مواطن عادي (صوتان) في التصويت. لكن إذا كُشف أمرك، تصبح هدفاً للمافيا.'
    },
    gmOnly: null
  },
  civilian: {
    name: 'مدني',
    desc: 'يصوّت نهاراً لكشف المافيا',
    team: 'مدنيون',
    cls: 'civilian',
    pCard: {
      n: 'المواطن البريء',
      d: 'أنت مواطن عادي في هذه المدينة. لا قدرات خاصة، لكن صوتك وذكاءك سلاحك الوحيد. راقب وناقش وصوّت بحكمة.'
    },
    gmOnly: null
  },
  joker: {
    name: 'المجنون',
    desc: 'يفوز وحده إذا أعدمه المدنيون',
    team: 'مستقل',
    cls: 'joker',
    pCard: {
      n: 'المجنون',
      d: 'أنت المجنون الذي يريد الموت! هدفك الوحيد إقناع الجميع بأنك مافيا حتى يصوّتوا على إعدامك. فوزك: أن تُعدم نهاراً.'
    },
    gmOnly: null
  },
  avenger: {
    name: 'المنتقم',
    desc: 'عند موته يختار شخصاً يموت معه',
    team: 'مستقل',
    cls: 'avenger',
    pCard: {
      n: 'المنتقم',
      d: 'أنت المنتقم. عندما تُعدم نهاراً، يحق لك اختيار شخص واحد يموت معك فوراً. خطّط لتأخذ معك العدو الصحيح.'
    },
    gmOnly: 'عندما يُعدم هذا اللاعب، اطلب منه سراً تسمية شخص يريده معه.'
  },
  lover: {
    name: 'العاشق',
    desc: 'مرتبط بلاعب آخر — إذا مات أحدهما مات الثاني',
    team: 'مستقل',
    cls: 'lover',
    pCard: {
      n: 'العاشق المرتبط',
      d: 'الحب يربطك بشخص آخر (يحدده المنسّق سراً). إذا مات شريكك، تموت أنت من الحزن. تفوزان معاً أو تخسران معاً.'
    },
    gmOnly: 'أعلم كل عاشق سراً باسم شريكه. كلاهما يموت عند موت أحدهما.'
  },
  infiltrator: {
    name: 'المتسلل',
    desc: 'يريد البقاء آخر شخص حياً',
    team: 'مستقل',
    cls: 'infiltrator',
    pCard: {
      n: 'المتسلل',
      d: 'أنت متسلل ذكي. هدفك شخصي: البقاء حياً آخر شخص في المدينة — سواء فازت المافيا أو المدنيون.'
    },
    gmOnly: null
  }
};

export function createInitialGame() {
  return {
    playerCount: 8,
    players: [],
    roles: {
      mafia: 2, bossMafia: 0, lawyer: 0, spy: 0, silencer: 0,
      doctor: 1, detective: 1, fakeDetective: 0, sniper: 0, guard: 0,
      witch: 0, journalist: 0, child: 0, judge: 0, mayor: 0,
      joker: 0, avenger: 0, lover: 0, infiltrator: 0
    },
    round: 1,
    revealIndex: 0,
    cardShown: false,
    silencedPlayer: null,
    nightActions: resetNightActions(false, false, false, false),
    mayorVoteWeight: 2,
    mayorRevealed: false,
    votesByVoter: {},
    votes: {},
    votedFor: null,
    judgeUsed: false,
    avengerUsed: false,
    loverPairs: [],
    lawyerProtectedThisRound: null,
    gameOver: false
  };
}

export function resetNightActions(sniperUsed, witchReviveUsed, witchPoisonUsed, lawyerUsed) {
  return {
    mafiaKill: null,
    doctorSave: null,
    detectiveCheck: null,
    fakeDetectiveCheck: null,
    sniperKill: null,
    sniperUsed: Boolean(sniperUsed),
    witchRevive: null,
    witchPoison: null,
    witchReviveUsed: Boolean(witchReviveUsed),
    witchPoisonUsed: Boolean(witchPoisonUsed),
    guardProtect: null,
    journalistCheck: null,
    lawyerProtect: null,
    lawyerUsed: Boolean(lawyerUsed),
    silencerTarget: null
  };
}

export function cryptoRandom() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(2);
    globalThis.crypto.getRandomValues(buf);
    const high = buf[0] >>> 5;
    const low = buf[1] >>> 6;
    return (high * 67108864 + low) / 9007199254740992;
  }
  return Math.random();
}

function randomInt(maxExclusive, rng = cryptoRandom) {
  if (maxExclusive <= 1) return 0;
  if (rng === cryptoRandom && typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    const buf = new Uint32Array(1);
    let val;
    do {
      globalThis.crypto.getRandomValues(buf);
      val = buf[0];
    } while (val >= limit);
    return val % maxExclusive;
  }
  return Math.floor(rng() * maxExclusive);
}

export function shuffle(arr, rng = cryptoRandom) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rng);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function validateSetup(playerCount, roles) {
  const used = Object.keys(roles)
    .filter((k) => k !== 'civilian')
    .reduce((s, k) => s + (roles[k] || 0), 0);
  const civilians = playerCount - used;
  const mafiaTotal = MAFIA_ROLES.reduce((s, k) => s + (roles[k] || 0), 0);
  if (civilians < 0) {
    return { ok: false, civilians, error: `الأدوار تتجاوز عدد اللاعبين بـ ${-civilians}` };
  }
  if (mafiaTotal === 0) {
    return { ok: false, civilians, error: 'يجب اختيار عضو مافيا واحد على الأقل' };
  }
  if ((roles.lover || 0) % 2 !== 0) {
    return { ok: false, civilians, error: 'دور العاشق يتطلب عدداً زوجياً (2 أو 4...)' };
  }
  return { ok: true, civilians, error: null };
}

export function assignPlayersAndStart(G, names, rng = cryptoRandom) {
  const validation = validateSetup(G.playerCount, G.roles);
  if (!validation.ok) return { ok: false, error: validation.error };

  G.players = [];
  for (let i = 0; i < G.playerCount; i++) {
    const cleanName = (names[i] || '').trim() || `لاعب ${i + 1}`;
    G.players.push({ name: cleanName, role: 'civilian', alive: true });
  }

  const rolePool = [];
  for (const k of Object.keys(G.roles)) {
    if (k === 'civilian') continue;
    const count = G.roles[k] || 0;
    for (let j = 0; j < count; j++) {
      rolePool.push(k);
    }
  }
  while (rolePool.length < G.playerCount) {
    rolePool.push('civilian');
  }

  const shuffledRoles = shuffle(rolePool, rng);
  const shuffledIndices = shuffle([...Array(G.playerCount).keys()], rng);
  for (let i = 0; i < G.playerCount; i++) {
    G.players[shuffledIndices[i]].role = shuffledRoles[i];
  }

  G.loverPairs = [];
  const loverIndices = G.players
    .map((p, idx) => (p.role === 'lover' ? idx : -1))
    .filter((idx) => idx >= 0);
  const shuffledLovers = shuffle(loverIndices, rng);
  for (let i = 0; i + 1 < shuffledLovers.length; i += 2) {
    G.loverPairs.push([shuffledLovers[i], shuffledLovers[i + 1]]);
  }

  G.round = 1;
  G.revealIndex = 0;
  G.cardShown = false;
  G.mayorRevealed = false;
  G.votesByVoter = {};
  G.votes = {};
  G.votedFor = null;
  G.judgeUsed = false;
  G.avengerUsed = false;
  G.lawyerProtectedThisRound = null;
  G.silencedPlayer = null;
  G.gameOver = false;
  G.nightActions = resetNightActions(false, false, false, false);
  return { ok: true };
}

export function transferMafiaRole(G, deadPlayer) {
  const deadRole = deadPlayer.role;
  if (!MAFIA_SPECIAL.includes(deadRole)) return null;
  const aliveMafia = G.players.filter((p) => p.alive && MAFIA_ROLES.includes(p.role) && p !== deadPlayer);
  if (!aliveMafia.length) return null;
  const basicMafia = aliveMafia.filter((p) => p.role === 'mafia');
  const target = basicMafia.length ? basicMafia[0] : aliveMafia[0];
  if (MAFIA_SPECIAL.includes(target.role)) return null;
  target.role = deadRole;
  return target;
}

export function applyLovers(G, deadPlayer, anns) {
  for (const [a, b] of G.loverPairs) {
    const other = G.players[a] === deadPlayer ? G.players[b] : G.players[b] === deadPlayer ? G.players[a] : null;
    if (other && other.alive) {
      other.alive = false;
      anns.push({
        type: 'death',
        icon: 'lover',
        title: 'الحب والموت معاً',
        text: `<strong>${other.name}</strong> لم يستطع تحمّل خسارة شريكه وسقط من الحزن.`
      });
    }
  }
}

export function resolveNight(G, rng = cryptoRandom) {
  const anns = [];
  const na = G.nightActions;

  G.silencedPlayer = null;
  if (na.silencerTarget !== null) {
    const st = G.players[na.silencerTarget];
    if (st && st.alive) {
      G.silencedPlayer = na.silencerTarget;
      anns.push({
        type: 'neutral',
        icon: 'silencer',
        title: 'صوت الصمت يضرب',
        text: `همس المُسكِّت في أذن <strong>${st.name}</strong>. لا يحق له الكلام ولا التصويت اليوم.`
      });
    }
  }

  let guardRevealed = null;
  if (na.guardProtect !== null && na.mafiaKill === na.guardProtect) {
    const ml = G.players.filter((p) => p.alive && MAFIA_ROLES.includes(p.role));
    if (ml.length) guardRevealed = ml[Math.floor(rng() * ml.length)];
  }

  if (na.witchRevive !== null && !na.witchReviveUsed) {
    na.witchReviveUsed = true;
    const t = G.players[na.witchRevive];
    if (t && !t.alive) {
      t.alive = true;
      anns.push({
        type: 'safe',
        icon: 'witch',
        title: 'معجزة الساحرة',
        text: `عادت <strong>${t.name}</strong> إلى الحياة بفضل جرعة الإحياء.`
      });
    }
  }

  if (na.witchPoison !== null && !na.witchPoisonUsed) {
    na.witchPoisonUsed = true;
    const t = G.players[na.witchPoison];
    if (t && t.alive) {
      t.alive = false;
      if (MAFIA_ROLES.includes(t.role)) {
        const inh = transferMafiaRole(G, t);
        if (inh) {
          anns.push({
            type: 'neutral',
            icon: 'refresh',
            title: 'تنبيه للمنسّق — انتقال صلاحية',
            text: `صلاحية <strong>${ROLES[t.role]?.name}</strong> انتقلت سراً إلى <strong>${inh.name}</strong>.`
          });
        }
      }
      anns.push({
        type: 'death',
        icon: 'witch',
        title: 'السُّم يعمل في الخفاء',
        text: `<strong>${t.name}</strong> وُجد ميتاً بالسم. كان <strong>${ROLES[t.role]?.name}</strong>.`
      });
      applyLovers(G, t, anns);
    }
  }

  if (na.sniperKill !== null && !na.sniperUsed) {
    na.sniperUsed = true;
    const t = G.players[na.sniperKill];
    if (t && t.alive) {
      t.alive = false;
      if (MAFIA_ROLES.includes(t.role)) {
        const inh = transferMafiaRole(G, t);
        if (inh) {
          anns.push({
            type: 'neutral',
            icon: 'refresh',
            title: 'تنبيه للمنسّق — انتقال صلاحية',
            text: `صلاحية <strong>${ROLES[t.role]?.name}</strong> انتقلت سراً إلى <strong>${inh.name}</strong>.`
          });
        }
      }
      anns.push({
        type: 'death',
        icon: 'sniper',
        title: 'طلقة القناص في الظلام',
        text: `أودت رصاصة القناص بحياة <strong>${t.name}</strong>. كان <strong>${ROLES[t.role]?.name}</strong>.`
      });
      applyLovers(G, t, anns);
    }
  }

  if (na.mafiaKill !== null) {
    const t = G.players[na.mafiaKill];
    const savedDoc = na.doctorSave === na.mafiaKill;
    const savedGuard = na.guardProtect === na.mafiaKill;
    if (t && savedDoc) {
      anns.push({
        type: 'safe',
        icon: 'doctor',
        title: 'الطبيب أنقذ الموقف',
        text: `استهدفت المافيا <strong>${t.name}</strong>، لكن الطبيب تدخّل في اللحظة الأخيرة وأنقذ حياته.`
      });
    } else if (t && savedGuard) {
      anns.push({
        type: 'safe',
        icon: 'guard',
        title: 'درع الحارس يصمد',
        text: `حاولت المافيا استهداف <strong>${t.name}</strong> لكن الحارس أحبط الهجوم.`
      });
      if (guardRevealed) {
        anns.push({
          type: 'info',
          icon: 'guard',
          title: 'انكشاف في الظلام',
          text: `بفضل الحارس، تبيّن أن <strong>${guardRevealed.name}</strong> كان بين المهاجمين.`
        });
      }
    } else if (t && t.alive) {
      t.alive = false;
      if (MAFIA_ROLES.includes(t.role)) {
        const inh = transferMafiaRole(G, t);
        if (inh) {
          anns.push({
            type: 'neutral',
            icon: 'refresh',
            title: 'تنبيه للمنسّق — انتقال صلاحية',
            text: `صلاحية <strong>${ROLES[t.role]?.name}</strong> انتقلت سراً إلى <strong>${inh.name}</strong>.`
          });
        }
      }
      if (t.role === 'child') {
        const ml = G.players.filter((p) => p.alive && MAFIA_ROLES.includes(p.role));
        const rev = ml.length ? ml[Math.floor(rng() * ml.length)] : null;
        anns.push({
          type: 'death',
          icon: 'child',
          title: 'الطفل البريء يسقط',
          text: `<strong>${t.name}</strong> كان طفلاً بريئاً اغتالته المافيا.${rev ? ` قبل رحيله، شهد الجميع أن <strong>${rev.name}</strong> كان من القتلة.` : ''}`
        });
      } else {
        anns.push({
          type: 'death',
          icon: 'skull',
          title: 'جريمة تهزّ المدينة',
          text: `<strong>${t.name}</strong> وُجد قتيلاً عند الفجر. كان <strong>${ROLES[t.role]?.name}</strong>.`
        });
      }
      applyLovers(G, t, anns);
    }
  }

  // Independent real detective & fake detective
  let spySaw = null;
  if (na.detectiveCheck !== null) {
    const t = G.players[na.detectiveCheck];
    if (t) {
      const isMafia = MAFIA_ROLES.includes(t.role) && t.role !== 'bossMafia';
      const resultText = isMafia ? 'عضو في المافيا' : 'مواطن بريء';
      spySaw = `${t.name}: ${resultText}`;
      anns.push({
        type: 'info',
        icon: 'detective',
        title: 'تقرير المحقق السري',
        text: `تحقيق المحقق حول <strong>${t.name}</strong>: <strong>${resultText}</strong>.`
      });
    }
  }

  if (na.fakeDetectiveCheck !== null) {
    const t = G.players[na.fakeDetectiveCheck];
    if (t) {
      const trueMafia = MAFIA_ROLES.includes(t.role) && t.role !== 'bossMafia';
      const inverted = !trueMafia;
      const fakeText = inverted ? 'عضو في المافيا' : 'مواطن بريء';
      anns.push({
        type: 'info',
        icon: 'fakeDetective',
        title: 'تقرير المحقق المزيف (للمنسّق فقط)',
        text: `أعطِ المحقق المزيف نتيجة معكوسة حول <strong>${t.name}</strong>: <strong>${fakeText}</strong>.`
      });
    }
  }

  if (spySaw && G.players.some((p) => p.alive && p.role === 'spy')) {
    anns.push({
      type: 'info',
      icon: 'spy',
      title: 'تنبيه الجاسوس (للمنسّق فقط)',
      text: `الجاسوس يعرف سراً نتيجة تحقيق الليلة (${spySaw}).`
    });
  }

  if (na.journalistCheck !== null) {
    const t = G.players[na.journalistCheck];
    if (t && !t.alive) {
      anns.push({
        type: 'info',
        icon: 'journalist',
        title: 'تقرير الصحفي',
        text: `التحقيق في ملف <strong>${t.name}</strong> كشف أنه كان <strong>${ROLES[t.role]?.name}</strong>.`
      });
    }
  }

  if (na.lawyerProtect !== null && !na.lawyerUsed) {
    na.lawyerUsed = true;
    G.lawyerProtectedThisRound = na.lawyerProtect;
  }

  if (anns.length === 0) {
    anns.push({
      type: 'neutral',
      icon: 'sun',
      title: 'فجر بلا دماء',
      text: 'أشرق الفجر بسلام هذه المرة، لكن التوتر لا يزال يخيم على المدينة.'
    });
  }

  return anns;
}

export function checkWin(G) {
  const alive = G.players.filter((p) => p.alive);
  const ma = alive.filter((p) => MAFIA_ROLES.includes(p.role)).length;
  const ot = alive.filter((p) => !MAFIA_ROLES.includes(p.role)).length;

  const inf = alive.find((p) => p.role === 'infiltrator');
  if (inf && alive.length === 1) {
    return { winner: 'infiltrator', player: inf, lovers: null };
  }
  const lv = alive.filter((p) => p.role === 'lover');
  if (alive.length === 2 && lv.length === 2) {
    return { winner: 'lovers', player: null, lovers: lv };
  }
  if (ma === 0) {
    return { winner: 'civilians', player: null, lovers: null };
  }
  if (ma >= ot) {
    return { winner: 'mafia', player: null, lovers: null };
  }
  return null;
}

export function computeVoteTally(G) {
  const counts = {};
  const votersFor = {};
  for (let i = 0; i < G.players.length; i++) {
    counts[i] = 0;
    votersFor[i] = [];
  }
  for (const [voterIdxStr, targetIdx] of Object.entries(G.votesByVoter || {})) {
    const vIdx = Number(voterIdxStr);
    const voter = G.players[vIdx];
    const target = G.players[targetIdx];
    if (!voter || !voter.alive || !target || !target.alive) continue;
    const weight = voter.role === 'mayor' && G.mayorRevealed ? Math.max(2, G.mayorVoteWeight || 2) : 1;
    counts[targetIdx] = (counts[targetIdx] || 0) + weight;
    votersFor[targetIdx].push({ name: voter.name, weight });
  }
  return { counts, votersFor };
}

export function resolveExecutionVotes(G) {
  const { counts } = computeVoteTally(G);
  let maxVotes = 0;
  let leaders = [];
  for (const [idxStr, count] of Object.entries(counts)) {
    const idx = Number(idxStr);
    if (!G.players[idx]?.alive) continue;
    if (count > maxVotes) {
      maxVotes = count;
      leaders = [idx];
    } else if (count === maxVotes && count > 0) {
      leaders.push(idx);
    }
  }
  if (maxVotes === 0) return { status: 'none', leaders: [], maxVotes: 0 };
  if (leaders.length > 1) return { status: 'tie', leaders, maxVotes };
  return { status: 'winner', targetIdx: leaders[0], leaders, maxVotes };
}
