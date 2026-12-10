import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

import { ROLE_ICONS } from '../js/icons.js';
import {
  ROLES,
  createInitialGame,
  validateSetup,
  assignPlayersAndStart,
  resolveNight,
  checkWin,
  computeVoteTally,
  resolveExecutionVotes,
  cryptoRandom,
  shuffle
} from '../js/engine.js';

test('Zero emojis exist in HTML, CSS, or JS source files', () => {
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const files = ['index.html', 'css/styles.css', 'js/icons.js', 'js/engine.js', 'js/app.js'];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(emojiRegex.test(content), false, `Found emoji in ${file}`);
  }
});

test('Every one of the 20 roles has a custom SVG icon', () => {
  const keys = Object.keys(ROLES);
  assert.equal(keys.length, 20);
  for (const k of keys) {
    assert.ok(ROLE_ICONS[k]?.includes('<svg'), `Missing SVG for role ${k}`);
  }
});

test('Setup validation rejects odd lover counts and zero mafia', () => {
  const g = createInitialGame();
  g.roles.lover = 1;
  assert.equal(validateSetup(g.playerCount, g.roles).ok, false);
  g.roles.lover = 2;
  assert.equal(validateSetup(g.playerCount, g.roles).ok, true);
  g.roles.mafia = 0;
  assert.equal(validateSetup(g.playerCount, g.roles).ok, false);
});

test('Real detective and fake detective resolve independently without interfering', () => {
  const g = createInitialGame();
  g.playerCount = 6;
  g.roles = {
    mafia: 1, bossMafia: 1, lawyer: 0, spy: 0, silencer: 0,
    doctor: 0, detective: 1, fakeDetective: 1, sniper: 0, guard: 0,
    witch: 0, journalist: 0, child: 0, judge: 0, mayor: 0,
    joker: 0, avenger: 0, lover: 0, infiltrator: 0
  };
  const started = assignPlayersAndStart(g, ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.equal(started.ok, true);

  const mafiaIdx = g.players.findIndex((p) => p.role === 'mafia');
  const bossIdx = g.players.findIndex((p) => p.role === 'bossMafia');
  g.nightActions.mafiaKill = g.players.findIndex((p) => p.role === 'civilian');
  g.nightActions.detectiveCheck = mafiaIdx;
  g.nightActions.fakeDetectiveCheck = mafiaIdx;

  const anns = resolveNight(g);
  const realAnn = anns.find((a) => a.title.includes('تقرير المحقق السري'));
  const fakeAnn = anns.find((a) => a.title.includes('تقرير المحقق المزيف'));
  assert.ok(realAnn.text.includes('عضو في المافيا'));
  assert.ok(fakeAnn.text.includes('مواطن بريء'));

  // Boss mafia appears innocent to real detective
  g.nightActions.detectiveCheck = bossIdx;
  g.nightActions.fakeDetectiveCheck = null;
  const anns2 = resolveNight(g);
  assert.ok(anns2.find((a) => a.title.includes('تقرير المحقق السري')).text.includes('مواطن بريء'));
});

test('Doctor save prevents death and Win check detects civilian victory', () => {
  const g = createInitialGame();
  g.players = [
    { name: 'M', role: 'mafia', alive: true },
    { name: 'D', role: 'doctor', alive: true },
    { name: 'C', role: 'civilian', alive: true }
  ];
  g.nightActions.mafiaKill = 2;
  g.nightActions.doctorSave = 2;
  const anns = resolveNight(g);
  assert.equal(g.players[2].alive, true);
  assert.ok(anns.some((a) => a.type === 'safe'));

  g.players[0].alive = false;
  assert.equal(checkWin(g)?.winner, 'civilians');
});

test('Mayor vote weight is 1 when hidden and configurable when revealed, and ties are detected', () => {
  const g = createInitialGame();
  g.mayorVoteWeight = 3;
  g.mayorRevealed = false;
  g.players = [
    { name: 'العمدة', role: 'mayor', alive: true },
    { name: 'أحمد', role: 'civilian', alive: true },
    { name: 'سارة', role: 'mafia', alive: true },
    { name: 'خالد', role: 'civilian', alive: true }
  ];
  // Hidden mayor (weight 1) votes for Sara; Ahmed & Khaled vote for Sara/Ahmed -> tie 1 vs 1
  g.votesByVoter = { 0: 2, 1: 3 };
  let res = resolveExecutionVotes(g);
  assert.equal(res.status, 'tie');
  assert.deepEqual(res.leaders, [2, 3]);

  // Reveal mayor -> Mayor's vote becomes 3, breaking the tie in favor of index 2
  g.mayorRevealed = true;
  const { counts } = computeVoteTally(g);
  assert.equal(counts[2], 3);
  assert.equal(counts[3], 1);
  res = resolveExecutionVotes(g);
  assert.equal(res.status, 'winner');
  assert.equal(res.targetIdx, 2);
  assert.equal(res.maxVotes, 3);

  // Vote change: Mayor switches vote from index 2 to index 3
  g.votesByVoter[0] = 3;
  const resAfterChange = resolveExecutionVotes(g);
  assert.equal(resAfterChange.status, 'winner');
  assert.equal(resAfterChange.targetIdx, 3);
  assert.equal(resAfterChange.maxVotes, 4);
});

test('Cryptographic RNG and double-shuffle assignPlayersAndStart preserve exact role counts', () => {
  for (let i = 0; i < 50; i++) {
    const val = cryptoRandom();
    assert.ok(val >= 0 && val < 1, `cryptoRandom out of range: ${val}`);
  }

  const arr = [1, 2, 3, 4, 5, 6, 7, 8];
  const shuffled = shuffle(arr);
  assert.deepEqual([...shuffled].sort((a, b) => a - b), arr);

  const g = createInitialGame();
  const names = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];
  const res = assignPlayersAndStart(g, names);
  assert.equal(res.ok, true);
  assert.equal(g.players.length, 8);

  const counts = {};
  for (const p of g.players) {
    counts[p.role] = (counts[p.role] || 0) + 1;
  }
  assert.equal(counts.mafia, 2);
  assert.equal(counts.doctor, 1);
  assert.equal(counts.detective, 1);
  assert.equal(counts.civilian, 4);
});

test('All JS source files pass Node syntax check (no duplicate imports or syntax errors)', () => {
  for (const file of ['js/icons.js', 'js/engine.js', 'js/app.js']) {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  }
});
