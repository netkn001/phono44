import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { validatePhoneticDataset } from '../lib/validate.ts';
import { US_PHONEMES } from '../data/phonemes.us.ts';
import { US_WORDS } from '../data/words.us.ts';
import { MINIMAL_PAIR_GROUPS } from '../data/minimalPairs.us.ts';
import { NONSENSE_WORDS } from '../data/nonsenseWords.us.ts';
import { CONNECTED_SPEECH_PHRASES } from '../data/connectedSpeech.ts';
import { DECODABLE_STORIES } from '../data/stories.ts';

const projectRoot = resolve(import.meta.dirname, '../..');

test('GA 44 phonemes, UK diffs, rules, words, minimal pairs, nonsense, connected speech, and stories are valid', () => {
  const result = validatePhoneticDataset();
  assert.deepEqual(result.errors, []);
  assert.equal(result.valid, true);
  assert.equal(result.stats.totalPhonemes, 44);
  assert.equal(result.stats.vowels, 20);
  assert.equal(result.stats.consonants, 24);
  assert.equal(result.stats.coveredPhonemesInWords, 44);
  assert.ok(result.stats.totalRules >= 100);
  assert.ok(result.stats.totalWords >= 120);
  assert.equal(result.stats.minimalPairGroups, 16);
  assert.equal(result.stats.minimalPairItems, 64);
  assert.equal(result.stats.nonsenseWords, 30);
  assert.equal(result.stats.connectedSpeechPhrases, 24);
  assert.equal(result.stats.decodableStories, 6);
  assert.equal(result.stats.storySentences, 24);
});

test('all US & UK offline MP3 assets (words, phonemes, nonsense, speech, stories) exist and are non-empty', () => {
  for (const p of US_PHONEMES) {
    for (const acc of ['us', 'uk'] as const) {
      const phonemeMp3 = resolve(projectRoot, `public/audio/${acc}/phonemes/${p.id}.mp3`);
      assert.ok(existsSync(phonemeMp3), `Missing ${acc} phoneme audio: ${p.id}.mp3`);
      assert.ok(statSync(phonemeMp3).size > 400, `Empty ${acc} phoneme audio: ${p.id}.mp3`);

      const anchorSlug = p.anchorWord.toLowerCase().replace(/[^a-z0-9]/g, '');
      const anchorMp3 = resolve(projectRoot, `public/audio/${acc}/words/${anchorSlug}.mp3`);
      assert.ok(existsSync(anchorMp3), `Missing ${acc} anchor word audio: ${anchorSlug}.mp3`);
    }
  }

  for (const w of US_WORDS) {
    const usMp3 = resolve(projectRoot, `public${w.audioFile}`);
    assert.ok(existsSync(usMp3), `Missing US word audio: ${w.audioFile}`);
    const ukMp3 = resolve(projectRoot, `public/audio/uk/words/${w.id}.mp3`);
    assert.ok(existsSync(ukMp3), `Missing UK word audio: ${w.id}.mp3`);
  }

  for (const g of MINIMAL_PAIR_GROUPS) {
    for (const item of g.items) {
      for (const word of [item.wordA, item.wordB]) {
        const slug = word.toLowerCase().replace(/[^a-z0-9]/g, '');
        const mp3 = resolve(projectRoot, `public/audio/us/words/${slug}.mp3`);
        assert.ok(existsSync(mp3), `Missing minimal pair audio: ${slug}.mp3`);
      }
    }
  }

  for (const nw of NONSENSE_WORDS) {
    const mp3 = resolve(projectRoot, `public${nw.audioFile}`);
    assert.ok(existsSync(mp3), `Missing nonsense audio: ${nw.audioFile}`);
  }

  for (const cs of CONNECTED_SPEECH_PHRASES) {
    for (const f of [cs.slowAudioFile, cs.fastAudioFile]) {
      const mp3 = resolve(projectRoot, `public${f}`);
      assert.ok(existsSync(mp3), `Missing connected speech audio: ${f}`);
      assert.ok(statSync(mp3).size > 500, `Empty connected speech audio: ${f}`);
    }
  }

  for (const st of DECODABLE_STORIES) {
    for (const s of st.sentences) {
      for (const f of [s.audioUs, s.audioUk]) {
        const mp3 = resolve(projectRoot, `public${f}`);
        assert.ok(existsSync(mp3), `Missing story audio: ${f}`);
        assert.ok(statSync(mp3).size > 500, `Empty story audio: ${f}`);
      }
    }
  }
});

test('exported open dataset files in data/ exist and match manifest', () => {
  const manifestPath = resolve(projectRoot, 'data/MANIFEST.json');
  assert.ok(existsSync(manifestPath), 'Missing data/MANIFEST.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as {
    license: string;
    files: string[];
    stats: {
      totalPhonemes: number;
      connectedSpeechPhrases: number;
      decodableStories: number;
    };
  };
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.stats.totalPhonemes, 44);
  assert.equal(manifest.stats.connectedSpeechPhrases, 24);
  assert.equal(manifest.stats.decodableStories, 6);
  for (const rel of manifest.files) {
    const full = resolve(projectRoot, rel);
    assert.ok(existsSync(full), `Missing exported dataset file: ${rel}`);
    const parsed = JSON.parse(readFileSync(full, 'utf-8'));
    assert.ok(parsed && typeof parsed === 'object', `Invalid JSON file: ${rel}`);
  }
});
