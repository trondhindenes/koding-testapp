import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const post = readFileSync('posts/learning-to-play-chess-again.md', 'utf8');
const body = post.replace(/^---\n[\s\S]*?\n---\n/, '');

test('front matter has title, date, description and is not a draft', () => {
  const fm = post.match(/^---\n([\s\S]*?)\n---\n/)[1];
  assert.match(fm, /^title: Learning to play chess again$/m);
  assert.match(fm, /^date: 2026-12-04$/m);
  assert.match(fm, /^description: .+$/m);
  assert.doesNotMatch(fm, /^draft:\s*true/m);
});

test('exactly one inline code span, holding a chess move, and no code blocks', () => {
  assert.doesNotMatch(body, /^\s*(```|~~~)/m);
  const spans = body.match(/`[^`\n]+`/g) ?? [];
  assert.equal(spans.length, 1);
  assert.equal(body.split('`').length - 1, 2, 'no stray backticks');
  assert.match(spans[0].slice(1, -1), /^([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?|O-O(-O)?)[+#]?$/);
});

test('build creates the post page', () => {
  execFileSync('npm', ['run', 'build'], { stdio: 'pipe' });
  assert.ok(existsSync('dist/posts/learning-to-play-chess-again/index.html'));
});

test('only the post (and this test) changed relative to main', () => {
  let base;
  try { base = execFileSync('git', ['merge-base', 'HEAD', 'origin/main']).toString().trim(); }
  catch { return; }
  const files = execFileSync('git', ['diff', '--name-only', base, 'HEAD']).toString().split('\n').filter(Boolean);
  const allowed = new Set(['posts/learning-to-play-chess-again.md', 'test/chess-post.test.mjs']);
  for (const f of files) assert.ok(allowed.has(f), `unexpected change: ${f}`);
});
