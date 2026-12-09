#!/usr/bin/env node
/**
 * Phono44 全量多口音离线音频生成脚本（需用 node --import tsx 运行）
 * - 使用 Piper Neural TTS（US GA: en_US-amy-medium / UK RP: en_GB-cori-medium）
 * - 覆盖：44×2 纯单音素 + 全词库/对立词/拼写例词（US & UK 全量对齐）+ 30 假词 + 24×2 真实语流 + 24×2 微故事句
 * - 默认增量跳过已存在音频（传入 --force 全量重生成，支持 --only phoneme,word,nonsense,slow_tokens,fast_speech,story）
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { US_PHONEMES } from '../src/data/phonemes.us.ts';
import { US_WORDS } from '../src/data/words.us.ts';
import { MINIMAL_PAIR_GROUPS } from '../src/data/minimalPairs.us.ts';
import { NONSENSE_WORDS } from '../src/data/nonsenseWords.us.ts';
import { CONNECTED_SPEECH_PHRASES } from '../src/data/connectedSpeech.ts';
import { DECODABLE_STORIES } from '../src/data/stories.ts';
import { UK_PHONEME_OVERRIDES } from '../src/data/accentDiffs.uk.ts';

const force = process.argv.includes('--force');
const onlyIdx = process.argv.indexOf('--only');
const onlyFilter = onlyIdx >= 0 ? process.argv[onlyIdx + 1] : undefined;

const root = resolve(import.meta.dirname, '..');
const dirs = [
  'public/audio/us/words',
  'public/audio/us/phonemes',
  'public/audio/us/nonsense',
  'public/audio/us/speech',
  'public/audio/us/stories',
  'public/audio/uk/words',
  'public/audio/uk/phonemes',
  'public/audio/uk/stories',
];
for (const d of dirs) mkdirSync(resolve(root, d), { recursive: true });

// 仅覆盖默认词典音与教材目标词性/音位不同的同形异音词（均已验证符合 Piper 音素集）
const US_WORD_IPA_OVERRIDES = {
  live: '[[ lˈɪv ]]',      // 动词 live（对比 leave /liːv/），而非形容词 /laɪv/
  close: '[[ klˈoʊz ]]',   // 动词 close（对比 clothes /kloʊðz/），而非形容词 /kloʊs/
  dog: '[[ dˈɔːɡ ]]',      // 对齐教材 /dɔːɡ/
};

const UK_WORD_IPA_OVERRIDES = {
  live: '[[ lˈɪv ]]',
  close: '[[ klˈəʊz ]]',
};

// GA 44 单音素 -> Piper en_US-amy-medium (en-us) 原生 IPA 映射
const PHONEME_IPA_US = {
  iy: 'ˈiː', ih: 'ˈɪ', eh: 'ˈɛ', ae: 'ˈæ', uw: 'ˈuː', uh: 'ˈʊ',
  aa: 'ˈɑː', ao: 'ˈɔː', ah: 'ˈʌ', schwa: 'ə',
  ey: 'ˈeɪ', ay: 'ˈaɪ', oy: 'ˈɔɪ', ow: 'ˈoʊ', aw: 'ˈaʊ',
  er: 'ˈɜː', axr: 'ɚ', ar: 'ˈɑːɹ', or: 'ˈɔːɹ', air: 'ˈɛɹ',
  p: 'p', b: 'b', t: 't', d: 'd', k: 'k', g: 'ɡ',
  f: 'f', v: 'v', th_unvoiced: 'θ', th_voiced: 'ð',
  s: 's', z: 'z', sh: 'ʃ', zh: 'ʒ', h: 'h',
  ch: 'tʃ', jh: 'dʒ', m: 'm', n: 'n', ng: 'ŋ',
  l: 'l', r: 'ɹ', w: 'w', y: 'j',
};

// UK RP 44 单音素 -> Piper en_GB-cori-medium (en-gb-x-rp) 原生 IPA 映射
const PHONEME_IPA_UK = {
  ...PHONEME_IPA_US,
  aa: 'ˈɒ',
  ow: 'ˈəʊ',
  er: 'ˈɜː',
  axr: 'ɐ',
  ar: 'ˈɑː',
  or: 'ˈɔː',
  air: 'ˈeə',
};

// 将数据集假词 IPA 转换为 Piper en-us 原生 IPA（含重音标记与长音符号）
const VOWEL_START_RE = /[iɪɛæuʊɑɔʌəɐeaoɜɚ]/;
function toPiperUsIpa(rawIpa) {
  let s = rawIpa
    .replace(/\//g, '')
    .replace(/ˈ/g, '')
    .replace(/ɝː/g, 'ɜː')
    .replace(/ɝ/g, 'ɜː')
    .replace(/ɔr/g, 'ɔːɹ')
    .replace(/ɑr/g, 'ɑːɹ')
    .replace(/r/g, 'ɹ')
    .replace(/g/g, 'ɡ')
    .trim();

  const m = s.match(VOWEL_START_RE);
  if (m && m.index !== undefined) {
    s = `${s.slice(0, m.index)}ˈ${s.slice(m.index)}`;
  }
  return `[[ ${s} ]]`;
}

// 收集全部需要离线音频的单词（标杆词 + 词库 + 最小对立对 + 英音差异标杆词 + 自然拼读例词）
const wordSet = new Set();
for (const p of US_PHONEMES) {
  wordSet.add(p.anchorWord.toLowerCase());
  for (const g of p.graphemes) {
    for (const ex of g.examples) {
      wordSet.add(ex.toLowerCase());
    }
  }
}
for (const o of Object.values(UK_PHONEME_OVERRIDES)) {
  wordSet.add(o.ukAnchorWord.toLowerCase());
}
for (const w of US_WORDS) {
  wordSet.add(w.word.toLowerCase());
}
for (const g of MINIMAL_PAIR_GROUPS) {
  for (const item of g.items) {
    wordSet.add(item.wordA.toLowerCase());
    wordSet.add(item.wordB.toLowerCase());
  }
}

const tasks = [];

// 1. US & UK Words（双口音 100% 全量对齐）
for (const word of [...wordSet].sort()) {
  const slug = word.replace(/[^a-z0-9]/g, '');
  if (!slug) continue;

  tasks.push({
    accent: 'us',
    kind: 'word',
    text: US_WORD_IPA_OVERRIDES[slug] ?? word,
    out: resolve(root, `public/audio/us/words/${slug}.mp3`),
  });
  tasks.push({
    accent: 'uk',
    kind: 'word',
    text: UK_WORD_IPA_OVERRIDES[slug] ?? word,
    out: resolve(root, `public/audio/uk/words/${slug}.mp3`),
  });
}

// 2. US & UK 44 Isolated Phonemes
for (const [id, ipaUs] of Object.entries(PHONEME_IPA_US)) {
  tasks.push({
    accent: 'us',
    kind: 'phoneme',
    phonemeId: id,
    text: `[[ ${ipaUs} ]]`,
    out: resolve(root, `public/audio/us/phonemes/${id}.mp3`),
  });
  const ipaUk = PHONEME_IPA_UK[id] ?? ipaUs;
  tasks.push({
    accent: 'uk',
    kind: 'phoneme',
    phonemeId: id,
    text: `[[ ${ipaUk} ]]`,
    out: resolve(root, `public/audio/uk/phonemes/${id}.mp3`),
  });
}

// 3. US 30 Nonsense Words（精准 IPA 合成）
for (const nw of NONSENSE_WORDS) {
  tasks.push({
    accent: 'us',
    kind: 'nonsense',
    text: toPiperUsIpa(nw.ipa),
    out: resolve(root, `public/audio/us/nonsense/${nw.id}.mp3`),
  });
}

// 4. World 7 Connected Speech（慢速逐词独立拼接 vs 自然连读语流）
for (const cs of CONNECTED_SPEECH_PHRASES) {
  tasks.push({
    accent: 'us',
    kind: 'slow_tokens',
    tokens: cs.tokens.map((t) => t.text),
    out: resolve(root, `public${cs.slowAudioFile}`),
  });
  tasks.push({
    accent: 'us',
    kind: 'fast_speech',
    text: cs.phrase,
    out: resolve(root, `public${cs.fastAudioFile}`),
  });
}

// 5. Decodable Stories（US + UK 双口音完整句级音频）
for (const story of DECODABLE_STORIES) {
  for (const s of story.sentences) {
    tasks.push({
      accent: 'us',
      kind: 'story',
      text: s.en,
      out: resolve(root, `public${s.audioUs}`),
    });
    tasks.push({
      accent: 'uk',
      kind: 'story',
      text: s.en,
      out: resolve(root, `public${s.audioUk}`),
    });
  }
}

const manifestPath = join(tmpdir(), `phono44-audio-manifest-${process.pid}.json`);
writeFileSync(manifestPath, JSON.stringify(tasks, null, 2), 'utf-8');

const pyScript = resolve(root, 'scripts/synth-phonemes-piper.py');
const pyArgs = ['run', '--with', 'piper-tts', 'python3', pyScript, '--manifest', manifestPath];
if (force) pyArgs.push('--force');
if (onlyFilter) pyArgs.push('--only', onlyFilter);

console.log(`Exported ${tasks.length} audio targets -> launching Piper TTS pipeline...`);
try {
  const res = spawnSync('uv', pyArgs, { stdio: 'inherit', cwd: root });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
} finally {
  try {
    unlinkSync(manifestPath);
  } catch {
    // ignore cleanup error
  }
}
