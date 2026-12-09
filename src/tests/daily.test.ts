import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  bumpDailyActivity,
  buildDailyRecommendation,
  calculateStreakDays,
  computeDailyPercent,
  DAILY_TARGETS,
  isDailyComplete,
} from '../lib/daily.ts';
import { createDefaultState } from '../lib/storage.ts';
import { resolveAssetUrl } from '../lib/audio.ts';

const projectRoot = resolve(import.meta.dirname, '../..');

test('daily quest tracks progress percentage, completion, and streak days accurately', () => {
  const day1 = new Date('2026-12-08T10:00:00');
  const day2 = new Date('2026-12-09T10:00:00');

  let state = createDefaultState();
  state.completedDates = ['2026-12-08'];
  state.streakDays = calculateStreakDays(state.completedDates, day2);
  assert.equal(state.streakDays, 1);

  for (let i = 0; i < DAILY_TARGETS.duels; i += 1) {
    state = { ...state, ...bumpDailyActivity(state, 'duel', day2) };
  }
  for (let i = 0; i < DAILY_TARGETS.drills; i += 1) {
    state = { ...state, ...bumpDailyActivity(state, 'drill', day2) };
  }
  assert.equal(isDailyComplete(state.daily), false);
  assert.equal(computeDailyPercent(state.daily), 67);

  state = { ...state, ...bumpDailyActivity(state, 'context', day2) };
  assert.equal(isDailyComplete(state.daily), true);
  assert.equal(computeDailyPercent(state.daily), 100);
  assert.equal(state.streakDays, 2);

  // 确保前一天逻辑稳定
  assert.equal(calculateStreakDays(['2026-12-08'], day1), 1);
});

test('daily recommendation prioritizes weak diagnostic groups', () => {
  const state = createDefaultState();
  state.diagnostic = {
    completedAt: '2026-12-09T09:00:00.000Z',
    groupResults: { 'th-s': 0, 'iy-ih': 1 },
    weakGroupIds: ['th-s'],
    score: 7,
  };
  const rec = buildDailyRecommendation(state);
  assert.equal(rec.focusGroupId, 'th-s');
  assert.equal(rec.recommendedWorld, 1);
});

test('PWA manifest and service worker exist and are valid', () => {
  const manifestPath = resolve(projectRoot, 'public/manifest.webmanifest');
  const swPath = resolve(projectRoot, 'public/sw.js');
  assert.ok(existsSync(manifestPath), 'Missing public/manifest.webmanifest');
  assert.ok(existsSync(swPath), 'Missing public/sw.js');

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as {
    short_name: string;
    display: string;
    icons: unknown[];
  };
  assert.equal(manifest.short_name, 'Phono44');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.length >= 1);
});

test('resolveAssetUrl handles root and subpath deployments cleanly', () => {
  assert.equal(resolveAssetUrl('/audio/us/phonemes/iy.mp3', '/'), '/audio/us/phonemes/iy.mp3');
  assert.equal(
    resolveAssetUrl('/audio/us/phonemes/iy.mp3', '/phono44/'),
    '/phono44/audio/us/phonemes/iy.mp3',
  );
  assert.equal(
    resolveAssetUrl('/phono44/audio/us/phonemes/iy.mp3', '/phono44/'),
    '/phono44/audio/us/phonemes/iy.mp3',
  );
  assert.equal(
    resolveAssetUrl('https://example.com/a.mp3', '/phono44/'),
    'https://example.com/a.mp3',
  );
});
