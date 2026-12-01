// 실행: node --test tests/quizzes.test.mjs
// 실제 비밀번호로 잠금 파일까지 확인하려면: set QUIZ_PASSWORD=비밀번호 후 실행 (비밀번호는 파일에 적지 않습니다)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { encryptQuizzes } from '../tools/lock-quizzes.mjs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const jsonText = fs.readFileSync(new URL('../quizzes.json', import.meta.url), 'utf8');
const data = JSON.parse(jsonText);
const config = html.slice(html.indexOf('const SETTINGS ='), html.indexOf('const SIGN ='));
const dialog = html.slice(html.indexOf('const dlg ='), html.indexOf('let toastTimer;'));
const TEST_PW = 'test-password-123';

async function game(lock) {
  const timers = [];
  const elements = new Map();
  const element = () => ({ children: [], classList: { add() {}, remove() {} }, style: {}, textContent: '',
    set innerHTML(value) { this.children = []; }, appendChild(child) { this.children.push(child); },
    append() {}, addEventListener() {} });
  const window = { QUIZ_LOCK: lock, crypto: webcrypto };
  const context = vm.createContext({
    window, crypto: webcrypto, atob, TextEncoder, TextDecoder, Uint8Array, console: { warn() {} },
    setTimeout: (fn, ms) => { const timer = { fn, ms }; timers.push(timer); return timer; },
    clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    document: { createElement: element },
    $: id => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
    Sound: { pop() {}, fanfare() {}, buzzer() {}, blip() {} }, burst() {}, showToast() {}, onProgress() {}, onNpcComplete() {}, onCustomerWin() {},
  });
  vm.runInContext(config + `
    const state = { mode: 'start', points: 0, done: {}, wrong: {}, finishedShown: false };
    ${dialog}
    globalThis.api = {
      get bank() { return quizBank; }, npcs: NPCS, state, dlg, talkTo, choose, unlockQuizzes, applyQuizData, zones: ZONES, zoneUnlocked,
      starsFor, titleFor, totalStars, get customers() { return customerBank; }, get tips() { return tipBank; },
      untilChoice() {
        for (let i = 0; i < 40 && !dlg.waitingChoice && state.mode === 'dialog'; i++) {
          if (dlg.typing) finishTyping(); else advance();
        }
      }
    };
  `, context);
  return { api: context.api, timers };
}

test('quizzes.json has 3 categories with valid questions', () => {
  for (const name of ['상품안내', '결제·할부', '거절·해지 방어']) {
    assert.ok(Array.isArray(data[name]) && data[name].length >= 1, name);
    for (const q of data[name]) assert.ok(q.answer >= 0 && q.answer < q.choices.length, q.question);
  }
});

test('correct password unlocks all questions; wrong password is rejected', async () => {
  const lock = await encryptQuizzes(jsonText, TEST_PW);
  const { api } = await game(lock);
  assert.equal(await api.unlockQuizzes('wrong-password'), 'wrong');
  assert.equal(api.bank.product[0], api.npcs[0].quiz); // still fallback
  assert.equal(await api.unlockQuizzes(TEST_PW), 'ok');
  assert.equal(api.bank.product.length, data['상품안내'].length);
  assert.equal(api.bank.payment.length, data['결제·할부'].length);
  assert.equal(api.bank.retention.length, data['거절·해지 방어'].length);
});

test('missing lock file falls back to built-in practice questions', async () => {
  const { api } = await game(undefined);
  assert.equal(await api.unlockQuizzes('anything'), 'missing');
  for (const npc of api.npcs) assert.equal(api.bank[npc.id][0], npc.quiz);
});

test('bad category falls back independently', async () => {
  for (const broken of [undefined, [], [{ ...data['상품안내'][0], answer: 9 }], [{ ...data['상품안내'][0], hint: '' }]]) {
    const { api } = await game();
    api.applyQuizData({ ...data, '상품안내': broken });
    assert.equal(api.bank.product[0], api.npcs[0].quiz);
    assert.equal(api.bank.payment.length, data['결제·할부'].length);
  }
});

test('every NPC requires all questions, wrong answers retry, and the course finishes', async () => {
  const { api, timers } = await game(await encryptQuizzes(jsonText, TEST_PW));
  await api.unlockQuizzes(TEST_PW);
  let total = 0;
  for (const cfg of api.npcs) {
    const npc = { cfg, marker: { userData: { set() {} } }, ch: { root: { position: {} } } };
    api.talkTo(npc); api.untilChoice();
    const count = api.dlg.quizzes.length; total += count;
    for (let index = 0; index < count; index++) {
      const answer = api.dlg.quizzes[index].answer;
      api.choose((answer + 1) % api.dlg.quizzes[index].choices.length);
      timers.filter(t => t.ms === 900).at(-1).fn(); api.untilChoice();
      assert.equal(api.dlg.quizIndex, index);
      api.choose(answer);
      const points = api.state.points;
      api.choose(answer); // double click cannot award twice
      assert.equal(api.state.points, points);
      timers.filter(t => t.ms === 900).at(-1).fn(); api.untilChoice();
    }
    assert.equal(api.state.done[cfg.id], true);
  }
  assert.equal(api.state.points, total * 100);
  assert.equal(api.state.finishedShown, true);
});

test('quizzes.lock.js matches quizzes.json (only when QUIZ_PASSWORD is set)', { skip: !process.env.QUIZ_PASSWORD }, async () => {
  const src = fs.readFileSync(new URL('../quizzes.lock.js', import.meta.url), 'utf8');
  const window = {};
  vm.runInNewContext(src, { window });
  const { api } = await game(window.QUIZ_LOCK);
  assert.equal(await api.unlockQuizzes(process.env.QUIZ_PASSWORD), 'ok');
  assert.equal(api.bank.product.length, data['상품안내'].length);
});

test('villages unlock in order as each senior is completed', async () => {
  const { api } = await game();
  const z = api.zones;
  assert.deepEqual([0, 1, 2].map(i => api.zoneUnlocked(i)), [true, false, false]);
  api.state.done[z[0].npc] = true;
  assert.deepEqual([0, 1, 2].map(i => api.zoneUnlocked(i)), [true, true, false]);
  api.state.done[z[1].npc] = true;
  assert.deepEqual([0, 1, 2].map(i => api.zoneUnlocked(i)), [true, true, true]);
});

test('stars: mistakes lower stars, retry keeps best record without extra points', async () => {
  const { api, timers } = await game(await encryptQuizzes(jsonText, TEST_PW));
  await api.unlockQuizzes(TEST_PW);
  const cfg = api.npcs[0], npc = { cfg, marker: { userData: { set() {} } }, ch: { root: { position: {} } } };
  const flush = () => { timers.filter(t => t.ms === 900).at(-1).fn(); api.untilChoice(); };
  const play = wrongOnFirst => {
    api.untilChoice();
    const count = api.dlg.quizzes.length;
    for (let index = 0; index < count; index++) {
      const answer = api.dlg.quizzes[index].answer;
      if (index < wrongOnFirst) { api.choose((answer + 1) % api.dlg.quizzes[index].choices.length); flush(); }
      api.choose(answer); flush();
    }
  };
  api.talkTo(npc); play(3);                       // 3 mistakes -> 1 star
  assert.equal(api.state.stars.product, 1);
  const points = api.state.points;
  assert.equal(points, api.dlg.quizzes.length * 100);
  api.talkTo(npc); api.untilChoice();             // retry menu
  assert.ok(api.dlg.menu);
  api.choose(0); play(1);                         // retry with 1 mistake -> 2 stars
  assert.equal(api.state.stars.product, 2);
  assert.equal(api.state.points, points);         // no extra points on retry
  api.talkTo(npc); api.untilChoice(); api.choose(0); play(3); // worse run keeps best
  assert.equal(api.state.stars.product, 2);
  api.talkTo(npc); api.untilChoice(); api.choose(2);          // "다음에 할게요" closes
  api.untilChoice();
  assert.equal(api.state.mode, 'explore');
  assert.equal(api.starsFor(0), 3);
  assert.equal(api.titleFor(0), api.titleFor(1));
  assert.notEqual(api.titleFor(9), api.titleFor(0));
});

test('customers: rejection scenarios load, wrong answer retries, first win pays once', async () => {
  const { api, timers } = await game(await encryptQuizzes(jsonText, TEST_PW));
  assert.equal(api.customers.length, 1); // practice fallback before unlock
  await api.unlockQuizzes(TEST_PW);
  assert.equal(api.customers.length, data['고객 응대'].length);
  const flush = () => { timers.filter(t => t.ms === 900).at(-1).fn(); api.untilChoice(); };
  const c = { isCustomer: true, cfg: { id: 'customer', name: '테스트 고객님', shirt: '#fff', voicePitch: 300 }, ch: { root: { position: {} } }, scenario: 0 };
  api.talkTo(c); api.untilChoice();
  const q = api.customers[0];
  assert.equal(api.dlg.quizzes[0], q);
  api.choose((q.answer + 1) % q.choices.length); flush();
  assert.ok(api.dlg.waitingChoice);                 // same scenario again after a wrong answer
  assert.equal(api.state.points, 0);
  api.choose(q.answer); flush();
  assert.equal(api.state.mode, 'explore');
  assert.equal(api.state.points, 50);
  assert.equal(api.state.solved[0], true);
  assert.deepEqual(Object.keys(api.state.done), []); // customers never complete a senior
  api.talkTo(c); api.untilChoice(); api.choose(q.answer); flush();
  assert.equal(api.state.points, 50);               // no double reward
});

test('tips load from the locked file; practice tips before unlock', async () => {
  const { api } = await game(await encryptQuizzes(jsonText, TEST_PW));
  assert.equal(api.tips.length, 2);
  await api.unlockQuizzes(TEST_PW);
  assert.equal(api.tips.length, data['꿀팁'].length);
});

test('wrong answers go to the note; review teacher clears them and pays once', async () => {
  const { api, timers } = await game(await encryptQuizzes(jsonText, TEST_PW));
  await api.unlockQuizzes(TEST_PW);
  const flush = () => { timers.filter(t => t.ms === 900).at(-1).fn(); api.untilChoice(); };
  const cfg = api.npcs[0], npc = { cfg, marker: { userData: { set() {} } }, ch: { root: { position: {} } } };
  api.talkTo(npc); api.untilChoice();
  const n = api.dlg.quizzes.length;
  for (let k = 0; k < n; k++) {                       // miss question 0 and 2
    const a = api.dlg.quizzes[k].answer;
    if (k === 0 || k === 2) { api.choose((a + 1) % api.dlg.quizzes[k].choices.length); flush(); }
    api.choose(a); flush();
  }
  const c = { isCustomer: true, cfg: { id: 'customer', name: '고객님', shirt: '#fff', voicePitch: 300 }, ch: { root: { position: {} } }, scenario: 3 };
  api.talkTo(c); api.untilChoice();
  const cq = api.dlg.quizzes[0]; api.choose((cq.answer + 1) % cq.choices.length); flush(); api.choose(cq.answer); flush();
  assert.deepEqual(Object.keys(api.state.note).sort(), ['c:3', 'product:0', 'product:2']);
  const before = api.state.points;
  const teacher = { isReview: true, cfg: { id: 'review', name: '부엉 선생님', shirt: '#fff', voicePitch: 240 }, ch: { root: { position: {} } } };
  api.talkTo(teacher); api.untilChoice();
  assert.ok(api.dlg.menu); api.choose(0); api.untilChoice(); // start review
  // first review question wrong once (stays), then all correct
  let q = api.dlg.quizzes[0]; api.choose((q.answer + 1) % q.choices.length); flush();
  for (let k = 0; k < 3; k++) { q = api.dlg.quizzes[k]; api.choose(q.answer); flush(); }
  assert.equal(api.state.mode, 'explore');
  assert.deepEqual(Object.keys(api.state.note), []);
  assert.equal(api.state.points, before + 3 * 20);
  api.talkTo(teacher); api.untilChoice();             // empty note: just lines, no quiz
  assert.equal(api.state.mode, 'explore');
});

test('page scripts have no syntax errors', () => {
  for (const script of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) new vm.Script(script[1]);
});
