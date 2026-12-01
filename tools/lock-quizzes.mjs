// quizzes.json(원본 교육 문제)을 비밀번호로 암호화해서 quizzes.lock.js를 만듭니다.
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

export async function encryptQuizzes(text, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)));
  return { v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(data) };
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
  try { JSON.parse(text); } catch (e) {
    console.log('quizzes.json 형식에 오류가 있어요. 쉼표나 따옴표를 확인해 주세요.\n' + e.message); process.exit(1);
  }
  const lock = await encryptQuizzes(text, password);
  writeFileSync(path.join(root, 'quizzes.lock.js'),
    '// 비밀번호로 잠근 교육 문제입니다. 직접 고치지 말고 quizzes.json 수정 후 퀴즈잠금.bat을 실행하세요.\n' +
    'window.QUIZ_LOCK = ' + JSON.stringify(lock) + ';\n');
  console.log('완료! quizzes.lock.js를 새로 만들었어요. 게임을 새로고침해서 확인하세요.');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
