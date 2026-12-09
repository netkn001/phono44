#!/usr/bin/env node
/**
 * 将 src/data/* 编译校验并导出为独立的开放数据集 (data/*.json)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validatePhoneticDataset } from '../src/lib/validate.ts';
import { US_PHONEMES } from '../src/data/phonemes.us.ts';
import { US_PHONICS_RULES } from '../src/data/rules.us.ts';
import { US_WORDS } from '../src/data/words.us.ts';
import { MINIMAL_PAIR_GROUPS } from '../src/data/minimalPairs.us.ts';
import { NONSENSE_WORDS } from '../src/data/nonsenseWords.us.ts';
import { UK_PHONEME_OVERRIDES, UK_WORD_IPA_MAP } from '../src/data/accentDiffs.uk.ts';
import { CONNECTED_SPEECH_PHRASES } from '../src/data/connectedSpeech.ts';
import { DECODABLE_STORIES } from '../src/data/stories.ts';

const validation = validatePhoneticDataset();
if (!validation.valid) {
  console.error('Dataset validation failed:', validation.errors);
  process.exit(1);
}

const outDir = resolve(import.meta.dirname, '../data');
mkdirSync(outDir, { recursive: true });

const files = [
  ['phonemes-us.json', US_PHONEMES],
  ['rules-us.json', US_PHONICS_RULES],
  ['words-us.json', US_WORDS],
  ['minimal-pairs-us.json', MINIMAL_PAIR_GROUPS],
  ['nonsense-words-us.json', NONSENSE_WORDS],
  ['accent-diffs-uk.json', { phonemeOverrides: UK_PHONEME_OVERRIDES, wordIpaMap: UK_WORD_IPA_MAP }],
  ['connected-speech-us.json', CONNECTED_SPEECH_PHRASES],
  ['stories-bilingual.json', DECODABLE_STORIES],
];

for (const [name, payload] of files) {
  writeFileSync(resolve(outDir, name), `${JSON.stringify(payload, null, 2)}\n`, 'utf-8');
}

const manifest = {
  name: 'Phono44 Open English Phonetics, Phonics & Connected Speech Dataset',
  version: '1.2.0',
  accents: ['en-US (General American)', 'en-GB (Received Pronunciation)'],
  license: 'MIT',
  generatedAt: new Date().toISOString(),
  stats: validation.stats,
  files: files.map(([name]) => `data/${name}`),
};

writeFileSync(
  resolve(outDir, 'MANIFEST.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
  'utf-8',
);

console.log('✓ Open dataset exported to data/ (MIT):', validation.stats);
