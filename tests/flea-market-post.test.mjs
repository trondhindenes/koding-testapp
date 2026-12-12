import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const file = 'posts/a-day-at-the-flea-market.md';
const src = () => readFileSync(file, 'utf8');
const frontMatter = () => src().match(/^---\n([\s\S]*?)\n---\n/)[1];

test('front matter has title, date, description and is not a draft', () => {
  const fm = frontMatter();
  assert.match(fm, /^title: A day at the flea market$/m);
  assert.match(fm, /^date: 2026-12-05$/m);
  assert.match(fm, /^description: Three bargains and one very strange lamp\.$/m);
  assert.doesNotMatch(fm, /^draft:\s*true/m);
});

test('has one table with Item and Price columns and exactly three rows', () => {
  const lines = src().split('\n').filter((l) => l.trim().startsWith('|'));
  assert.deepEqual(lines[0].split('|').map((s) => s.trim()).filter(Boolean), ['Item', 'Price']);
  assert.match(lines[1], /^\|\s*-+\s*\|\s*-+\s*\|$/);
  assert.equal(lines.length - 2, 3);
});

test('build succeeds and creates the post page', () => {
  execFileSync('node', ['scripts/build.mjs'], { stdio: 'pipe' });
  assert.ok(existsSync('dist/posts/a-day-at-the-flea-market/index.html'));
});
