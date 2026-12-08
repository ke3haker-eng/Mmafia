import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { ROLE_ICONS } from '../js/icons.js';
import {
  ROLES,
  createInitialGame,
  validateSetup,
  assignPlayersAndStart,
  resolveNight,
  checkWin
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
