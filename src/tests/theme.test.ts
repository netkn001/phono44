import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  THEME_OPTIONS,
  getMetaColorScheme,
  getThemeColorHex,
  parseThemePreference,
  resolveTheme,
} from '../lib/theme.ts';

const projectRoot = resolve(import.meta.dirname, '../..');

test('theme preference parsing and resolution cover system, dark, light, and verdant', () => {
  assert.equal(parseThemePreference(null), 'system');
  assert.equal(parseThemePreference(''), 'system');
  assert.equal(parseThemePreference('unknown'), 'system');
  assert.equal(parseThemePreference('dark'), 'dark');
  assert.equal(parseThemePreference('light'), 'light');
  assert.equal(parseThemePreference('verdant'), 'verdant');

  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('verdant', true), 'verdant');
  assert.equal(resolveTheme('verdant', false), 'verdant');
});

test('color-scheme meta and theme-color hex match all three themes and system mode', () => {
  assert.equal(getMetaColorScheme('system'), 'light dark');
  assert.equal(getMetaColorScheme('dark'), 'dark');
  assert.equal(getMetaColorScheme('light'), 'light');
  assert.equal(getMetaColorScheme('verdant'), 'light');

  assert.equal(getThemeColorHex('dark'), '#090c12');
  assert.equal(getThemeColorHex('light'), '#fafaf9');
  assert.equal(getThemeColorHex('verdant'), '#fffef7');

  const ids = THEME_OPTIONS.map((o) => o.id);
  assert.deepEqual(ids, ['system', 'dark', 'light', 'verdant']);
});

test('index.html declares light dark color-scheme and FOUC prevention script', () => {
  const html = readFileSync(resolve(projectRoot, 'index.html'), 'utf-8');
  assert.match(html, /<meta\s+name="color-scheme"\s+content="light dark"\s*\/>/);
  assert.match(html, /localStorage\.getItem\('phono44_theme_v1'\)/);
});

test('src/index.css defines verdant theme tokens faithfully aligned with anterm Verdant Light', () => {
  const css = readFileSync(resolve(projectRoot, 'src/index.css'), 'utf-8');
  assert.match(css, /color-scheme:\s*light dark;/);
  assert.match(css, /:root\[data-theme='verdant'\]/);
  assert.match(css, /#fffef7/);
  assert.match(css, /#eefbf2/);
  assert.match(css, /#24362a/);
  assert.match(css, /#269e4a/);
  assert.match(css, /#d5f2de/);
  assert.match(css, /#f1f9f3/);
});
