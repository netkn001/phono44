import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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

function sha256(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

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
      const pSize = statSync(phonemeMp3).size;
      assert.ok(
        pSize > 800 && pSize < 9000,
        `Unexpected ${acc} isolated phoneme size for ${p.id}.mp3: ${pSize} bytes`,
      );

      const anchorSlug = p.anchorWord.toLowerCase().replace(/[^a-z0-9]/g, '');
      const anchorMp3 = resolve(projectRoot, `public/audio/${acc}/words/${anchorSlug}.mp3`);
      assert.ok(existsSync(anchorMp3), `Missing ${acc} anchor word audio: ${anchorSlug}.mp3`);
      assert.ok(statSync(anchorMp3).size > 1500, `Tiny ${acc} anchor word audio: ${anchorSlug}.mp3`);

      for (const g of p.graphemes) {
        for (const ex of g.examples) {
          const exSlug = ex.toLowerCase().replace(/[^a-z0-9]/g, '');
          const exMp3 = resolve(projectRoot, `public/audio/${acc}/words/${exSlug}.mp3`);
          assert.ok(existsSync(exMp3), `Missing ${acc} grapheme example audio: ${exSlug}.mp3`);
        }
      }
    }
  }

  // 防止单音素退化为重复音频（如历史 [[inpt PHON]] 导致 t/th、s/sh、z/zh 音频完全一致）
  const phonemePairs: Array<[string, string]> = [
    ['t', 'th_unvoiced'],
    ['d', 'th_voiced'],
    ['s', 'sh'],
    ['z', 'zh'],
    ['n', 'ng'],
    ['iy', 'ih'],
    ['ae', 'eh'],
    ['aa', 'ao'],
    ['uw', 'uh'],
    ['l', 'r'],
  ];
  for (const acc of ['us', 'uk'] as const) {
    for (const [a, b] of phonemePairs) {
      const hashA = sha256(resolve(projectRoot, `public/audio/${acc}/phonemes/${a}.mp3`));
      const hashB = sha256(resolve(projectRoot, `public/audio/${acc}/phonemes/${b}.mp3`));
      assert.notEqual(hashA, hashB, `${acc} phonemes ${a} and ${b} must not have identical audio`);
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
      for (const acc of ['us', 'uk'] as const) {
        const slugA = item.wordA.toLowerCase().replace(/[^a-z0-9]/g, '');
        const slugB = item.wordB.toLowerCase().replace(/[^a-z0-9]/g, '');
        const mp3A = resolve(projectRoot, `public/audio/${acc}/words/${slugA}.mp3`);
        const mp3B = resolve(projectRoot, `public/audio/${acc}/words/${slugB}.mp3`);
        assert.ok(existsSync(mp3A), `Missing ${acc} minimal pair audio: ${slugA}.mp3`);
        assert.ok(existsSync(mp3B), `Missing ${acc} minimal pair audio: ${slugB}.mp3`);
        assert.notEqual(
          sha256(mp3A),
          sha256(mp3B),
          `${acc} minimal pair ${slugA} vs ${slugB} must not share identical audio`,
        );
      }
    }
  }

  const nonsenseHashes = new Set<string>();
  for (const nw of NONSENSE_WORDS) {
    const mp3 = resolve(projectRoot, `public${nw.audioFile}`);
    assert.ok(existsSync(mp3), `Missing nonsense audio: ${nw.audioFile}`);
    assert.ok(statSync(mp3).size > 1500, `Tiny nonsense audio: ${nw.audioFile}`);
    nonsenseHashes.add(sha256(mp3));
  }
  assert.equal(
    nonsenseHashes.size,
    NONSENSE_WORDS.length,
    'All 30 nonsense word audio files must be distinct',
  );

  for (const cs of CONNECTED_SPEECH_PHRASES) {
    const slowMp3 = resolve(projectRoot, `public${cs.slowAudioFile}`);
    const fastMp3 = resolve(projectRoot, `public${cs.fastAudioFile}`);
    assert.ok(existsSync(slowMp3), `Missing connected speech slow audio: ${cs.slowAudioFile}`);
    assert.ok(existsSync(fastMp3), `Missing connected speech fast audio: ${cs.fastAudioFile}`);
    const slowSize = statSync(slowMp3).size;
    const fastSize = statSync(fastMp3).size;
    assert.ok(slowSize > 4000, `Truncated connected speech slow audio: ${cs.slowAudioFile} (${slowSize}B)`);
    assert.ok(fastSize > 2500, `Truncated connected speech fast audio: ${cs.fastAudioFile} (${fastSize}B)`);
    assert.ok(
      slowSize > fastSize,
      `Slow speech audio must be longer than fast speech: ${cs.id} (${slowSize}B <= ${fastSize}B)`,
    );
  }

  for (const st of DECODABLE_STORIES) {
    for (const s of st.sentences) {
      for (const f of [s.audioUs, s.audioUk]) {
        const mp3 = resolve(projectRoot, `public${f}`);
        assert.ok(existsSync(mp3), `Missing story audio: ${f}`);
        const size = statSync(mp3).size;
        assert.ok(
          size > 12000,
          `Story sentence audio looks truncated: ${f} (${size}B)`,
        );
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
