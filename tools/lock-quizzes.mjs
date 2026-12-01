// quizzes.json(원본 교육 내용)을 검사하고, 보류(hold) 항목을 뺀 뒤 비밀번호로 암호화해서 quizzes.lock.js를 만듭니다.
// 사용법: 「퀴즈잠금.bat」 더블클릭 → 비밀번호 입력
//   (또는 명령어: node tools/lock-quizzes.mjs 비밀번호)
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ITER = 250000;
const b64 = u8 => Buffer.from(u8).toString('base64');
const QUIZ_CATS = ['상품안내', '결제·할부', '거절·해지 방어'];
const STATUSES = ['review', 'approved', 'hold'];

export async function encryptQuizzes(text, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)));
  return { v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(data) };
}

// 교육 내용 검사 + 보류 항목 제외. 반환: { data(잠글 내용), errors, warnings, excluded }
export function prepareContent(src) {
  const data = JSON.parse(JSON.stringify(src));
  const errors = [], warnings = [], excluded = [];
  const text = v => typeof v === 'string' && v.trim().length > 0;
  const ids = new Map();
  const seeId = (id, where) => { if (!id) return; if (ids.has(id)) errors.push(`id 중복: ${id} (${ids.get(id)} / ${where})`); else ids.set(id, where); };
  const status = (item, where) => {
    const v = item.verification;
    if (!v) return 'none';
    if (!STATUSES.includes(v.status)) errors.push(`${where}: verification.status는 review/approved/hold 중 하나여야 해요 (지금: ${v.status})`);
    return v.status;
  };
  const checkQuiz = (q, where) => {
    if (!text(q.question)) errors.push(`${where}: question이 비었어요`);
    if (!Array.isArray(q.choices) || q.choices.length < 2 || q.choices.length > 4 || !q.choices.every(text)) errors.push(`${where}: choices는 2~4개 글자여야 해요`);
    else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) errors.push(`${where}: answer(정답 번호)가 보기 범위를 벗어났어요`);
    if (!text(q.hint)) errors.push(`${where}: hint가 비었어요`);
    if (!text(q.explain)) errors.push(`${where}: explain이 비었어요`);
    if (q.choiceExplanations && (!Array.isArray(q.choiceExplanations) || q.choiceExplanations.length !== (q.choices || []).length)) errors.push(`${where}: choiceExplanations 개수가 보기 개수와 달라요`);
  };
  // 보류 항목을 목록에서 빼기
  const filterList = (list, label, check) => {
    if (!Array.isArray(list)) return list;
    return list.filter((item, i) => {
      const where = `${label} ${i + 1}번${item.id ? ' (' + item.id + ')' : ''}`;
      seeId(item.id, where); if (check) check(item, where);
      if (status(item, where) === 'hold') { excluded.push({ where, reason: item.verification.note || '이유 없음' }); return false; }
      return true;
    });
  };
  QUIZ_CATS.forEach(c => {
    data[c] = filterList(data[c], c, checkQuiz);
    if (Array.isArray(data[c]) && data[c].length === 0) errors.push(`${c}: 보류를 빼고 나니 문제가 하나도 없어요`);
  });
  data['고객 응대'] = filterList(data['고객 응대'], '고객 응대', (q, w) => { checkQuiz(q, w); if (q.category && !QUIZ_CATS.includes(q.category)) errors.push(`${w}: category는 ${QUIZ_CATS.join(' / ')} 중 하나`); });
  data['꿀팁'] = filterList(data['꿀팁'], '꿀팁', (t, w) => { if (!text(t.title) || !text(t.text)) errors.push(`${w}: title·text가 비었어요`); });
  if (data['요약카드']) for (const c of Object.keys(data['요약카드'])) data['요약카드'][c] = filterList(data['요약카드'][c], '요약카드 ' + c, (k, w) => { if (!text(k.title) || !Array.isArray(k.points) || !k.points.length) errors.push(`${w}: title·points가 필요해요`); });
  // 상품학습 · 학습문제
  const topics = filterList(data['상품학습'] || [], '상품학습', (t, w) => {
    if (!t.id) errors.push(`${w}: id가 필요해요`);
    if (!text(t.title)) errors.push(`${w}: title이 비었어요`);
    if (!Array.isArray(t.summary) || !t.summary.length) errors.push(`${w}: summary(핵심 요약)가 필요해요`);
    if (!Array.isArray(t.sections) || !t.sections.length) errors.push(`${w}: sections가 필요해요`);
    else { const sid = new Set(); t.sections.forEach((s, k) => { if (!s.id || !text(s.title)) errors.push(`${w}: sections ${k + 1}번에 id·title이 필요해요`); if (sid.has(s.id)) errors.push(`${w}: section id 중복 ${s.id}`); sid.add(s.id); }); }
    if (!Array.isArray(t.sources) || !t.sources.length || t.sources.some(s => !text(s.doc) || !Number.isInteger(s.page))) errors.push(`${w}: sources(문서명·PDF 페이지)가 필요해요`);
    if (!t.verification) errors.push(`${w}: verification(확인 상태)이 필요해요`);
  });
  const qs = filterList(data['학습문제'] || [], '학습문제', (q, w) => { checkQuiz(q, w); if (!q.id) errors.push(`${w}: id가 필요해요`); if (!q.topicId) errors.push(`${w}: topicId가 필요해요`); });
  // 링크 검사: 보류로 빠진 주제에 달린 문제는 같이 뺌
  const topicIds = new Set(topics.map(t => t.id)), keptQ = [];
  qs.forEach(q => {
    const t = topics.find(x => x.id === q.topicId);
    if (!t) { const why = (src['상품학습'] || []).some(x => x.id === q.topicId) ? '연결된 학습 주제가 보류라서 함께 제외' : null; if (why) excluded.push({ where: '학습문제 ' + q.id, reason: why }); else errors.push(`학습문제 ${q.id}: topicId ${q.topicId} 주제가 없어요`); return; }
    if (q.sectionId && !t.sections.some(s => s.id === q.sectionId)) errors.push(`학습문제 ${q.id}: sectionId ${q.sectionId}가 주제 ${t.id}에 없어요`);
    keptQ.push(q);
  });
  topics.forEach(t => (t.relatedQuizIds || []).forEach(id => {
    if (!keptQ.some(q => q.id === id)) {
      const held = (src['학습문제'] || []).some(q => q.id === id);
      if (held) warnings.push(`상품학습 ${t.id}: 관련 문제 ${id}는 보류로 빠졌어요`); else errors.push(`상품학습 ${t.id}: 관련 문제 ${id}가 학습문제에 없어요`);
    }
  }));
  topics.forEach(t => { t.relatedQuizIds = (t.relatedQuizIds || []).filter(id => keptQ.some(q => q.id === id)); });
  data['상품학습'] = topics; data['학습문제'] = keptQ;
  void topicIds;
  // 보류 때문에 롤플레잉이 없는 선배 알림
  QUIZ_CATS.forEach(c => { if (!(data['고객 응대'] || []).some(q => q.category === c)) warnings.push(`${c} 선배는 롤플레잉 고객 응대가 없어요 (보류로 모두 빠짐) → 롤플레잉 단계 없이 진행돼요`); });
  return { data, errors, warnings, excluded };
}

async function main() {
  let password = process.argv[2];
  if (!password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    password = (await rl.question('교육 비밀번호를 입력하세요: ')).trim();
    rl.close();
  }
  if (!password || password.length < 8) { console.log('비밀번호는 8자 이상으로 해 주세요. 잠그지 않았습니다.'); process.exit(1); }
  const text = readFileSync(path.join(root, 'quizzes.json'), 'utf8');
  let src;
  try { src = JSON.parse(text); } catch (e) {
    console.log('quizzes.json 형식에 오류가 있어요. 쉼표나 따옴표를 확인해 주세요.\n' + e.message); process.exit(1);
  }
  const { data, errors, warnings, excluded } = prepareContent(src);
  if (errors.length) { console.log('❌ 내용 검사에서 문제가 있어 잠그지 않았어요:\n - ' + errors.join('\n - ')); process.exit(1); }
  if (excluded.length) console.log('⏸️ 보류(hold)라서 이번 잠금에서 뺀 항목 ' + excluded.length + '개:\n' + excluded.map(x => ' - ' + x.where + ': ' + x.reason).join('\n'));
  if (warnings.length) console.log('⚠️ 참고:\n - ' + warnings.join('\n - '));
  const lock = await encryptQuizzes(JSON.stringify(data), password);
  writeFileSync(path.join(root, 'quizzes.lock.js'),
    '// 비밀번호로 잠근 교육 내용입니다. 직접 고치지 말고 quizzes.json 수정 후 퀴즈잠금.bat을 실행하세요.\n' +
    'window.QUIZ_LOCK = ' + JSON.stringify(lock) + ';\n');
  console.log('완료! quizzes.lock.js를 새로 만들었어요. 게임을 새로고침해서 확인하세요.');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
