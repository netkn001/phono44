#!/usr/bin/env node
/**
 * Phono44 全量多口音并发音频生成脚本（需用 node --import tsx 运行）
 * - US GA (Samantha, en_US): 全部 217 词 + 44 音素 + 30 假词 + 24×2 真实语流 + 24 微故事句
 * - UK RP (Daniel, en_GB): 全部对齐词库与标杆词 + 44 英音音素 + 24 微故事句
 * - 默认增量跳过已存在音频（传入 --force 全量重生成）
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { US_PHONEMES } from '../src/data/phonemes.us.ts';
import { US_WORDS } from '../src/data/words.us.ts';
import { MINIMAL_PAIR_GROUPS } from '../src/data/minimalPairs.us.ts';
import { NONSENSE_WORDS } from '../src/data/nonsenseWords.us.ts';
import { CONNECTED_SPEECH_PHRASES } from '../src/data/connectedSpeech.ts';
import { DECODABLE_STORIES } from '../src/data/stories.ts';

const execFileAsync = promisify(execFile);
const force = process.argv.includes('--force');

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

const WORD_PHON_OVERRIDES = {
  live: '[[inpt PHON]] l1IHv [[inpt TEXT]]',
  lead: '[[inpt PHON]] l1IYd [[inpt TEXT]]',
  read: '[[inpt PHON]] r1IYd [[inpt TEXT]]',
  close: '[[inpt PHON]] kl1OWz [[inpt TEXT]]',
  gnawed: '[[inpt PHON]] n1AOd [[inpt TEXT]]',
  caught: '[[inpt PHON]] k1AOt [[inpt TEXT]]',
  cot: '[[inpt PHON]] k1AAt [[inpt TEXT]]',
  stalk: '[[inpt PHON]] st1AOk [[inpt TEXT]]',
  stock: '[[inpt PHON]] st1AAk [[inpt TEXT]]',
  awed: '[[inpt PHON]] 1AOd [[inpt TEXT]]',
  odd: '[[inpt PHON]] 1AAd [[inpt TEXT]]',
  soot: '[[inpt PHON]] s1UHt [[inpt TEXT]]',
  seethe: '[[inpt PHON]] s1IYD [[inpt TEXT]]',
  clothe: '[[inpt PHON]] kl1OWD [[inpt TEXT]]',
  bathe: '[[inpt PHON]] b1EYD [[inpt TEXT]]',
  bays: '[[inpt PHON]] b1EYz [[inpt TEXT]]',
  breathe: '[[inpt PHON]] br1IYD [[inpt TEXT]]',
  breeze: '[[inpt PHON]] br1IYz [[inpt TEXT]]',
  bow: '[[inpt PHON]] b1OW [[inpt TEXT]]',
  bard: '[[inpt PHON]] b1AArd [[inpt TEXT]]',
};

const PHONEME_APPLE_PHON_US = {
  iy: '1IY', ih: '1IH', eh: '1EH', ae: '1AE', uw: '1UW', uh: '1UH',
  aa: '1AA', ao: '1AO', ah: '1UX', schwa: 'AX',
  ey: '1EY', ay: '1AY', oy: '1OY', ow: '1OW', aw: '1AW',
  er: '1UXr', axr: 'AXr', ar: '1AAr', or: '1AOr', air: '1EHr',
  p: 'p', b: 'b', t: 't', d: 'd', k: 'k', g: 'g',
  f: 'f', v: 'v', th_unvoiced: 'T', th_voiced: 'D',
  s: 's', z: 'z', sh: 'S', zh: 'Z', h: 'h',
  ch: 'C', jh: 'J', m: 'm', n: 'n', ng: 'N',
  l: 'l', r: 'r', w: 'w', y: 'y',
};

// 英音 RP 音素近似提示词/音素（Daniel 对部分非卷舌音素更适合通过核心音标串输出）
const PHONEME_UK_INPUT = {
  ...PHONEME_APPLE_PHON_US,
  er: '1UX',
  axr: 'AX',
  ar: '1AA',
  or: '1AO',
  air: '1EHAX',
};

async function synthMp3(voice, text, outPath, rate = 162, isPhoneme = false) {
  if (!force && existsSync(outPath) && statSync(outPath).size > 500) {
    return false;
  }
  const tmpAiff = `${outPath}.${process.pid}.${Math.random().toString(36).slice(2, 7)}.aiff`;
  try {
    await execFileAsync(
      'say',
      ['-v', voice, '-r', String(rate), '-o', tmpAiff, text],
      { timeout: 15000 },
    );
    const af = isPhoneme
      ? 'silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_threshold=-45dB,loudnorm=I=-16:TP=-1.5'
      : 'silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=1:stop_threshold=-45dB:stop_duration=0.06,loudnorm=I=-16:TP=-1.5';
    await execFileAsync(
      'ffmpeg',
      [
        '-y', '-loglevel', 'error', '-i', tmpAiff, '-af', af,
        '-ar', '24000', '-ac', '1', '-b:a', '64k', outPath,
      ],
      { timeout: 15000 },
    );
    return true;
  } finally {
    if (existsSync(tmpAiff)) unlinkSync(tmpAiff);
  }
}

async function runPool(tasks, concurrency = 8) {
  let generated = 0;
  let skipped = 0;
  let cursor = 0;
  async function worker() {
    while (cursor < tasks.length) {
      const idx = cursor++;
      const didGen = await tasks[idx]();
      if (didGen) generated += 1;
      else skipped += 1;
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
  return { generated, skipped };
}

const usWordSet = new Set();
const ukWordSet = new Set();

for (const p of US_PHONEMES) {
  usWordSet.add(p.anchorWord.toLowerCase());
  ukWordSet.add(p.anchorWord.toLowerCase());
}
for (const w of US_WORDS) {
  usWordSet.add(w.word.toLowerCase());
  ukWordSet.add(w.word.toLowerCase());
}
for (const g of MINIMAL_PAIR_GROUPS) {
  for (const item of g.items) {
    usWordSet.add(item.wordA.toLowerCase());
    usWordSet.add(item.wordB.toLowerCase());
  }
}

const tasks = [];

// 1. US Words
for (const word of usWordSet) {
  const slug = word.replace(/[^a-z0-9]/g, '');
  const out = resolve(root, `public/audio/us/words/${slug}.mp3`);
  const input = WORD_PHON_OVERRIDES[slug] ?? word;
  tasks.push(() => synthMp3('Samantha', input, out, 162, false));
}

// 2. UK RP Words (对齐词库与标杆词)
for (const word of ukWordSet) {
  const slug = word.replace(/[^a-z0-9]/g, '');
  const out = resolve(root, `public/audio/uk/words/${slug}.mp3`);
  tasks.push(() => synthMp3('Daniel', word, out, 158, false));
}

// 3. US & UK 44 Phonemes
for (const [id, applePhon] of Object.entries(PHONEME_APPLE_PHON_US)) {
  const outUs = resolve(root, `public/audio/us/phonemes/${id}.mp3`);
  tasks.push(() => synthMp3('Samantha', `[[inpt PHON]] ${applePhon} [[inpt TEXT]]`, outUs, 150, true));

  const outUk = resolve(root, `public/audio/uk/phonemes/${id}.mp3`);
  const ukPhon = PHONEME_UK_INPUT[id] ?? applePhon;
  tasks.push(() => synthMp3('Daniel', `[[inpt PHON]] ${ukPhon} [[inpt TEXT]]`, outUk, 148, true));
}

// 4. US Nonsense Words
for (const nw of NONSENSE_WORDS) {
  const out = resolve(root, `public/audio/us/nonsense/${nw.id}.mp3`);
  tasks.push(() => synthMp3('Samantha', `[[inpt PHON]] ${nw.applePhon} [[inpt TEXT]]`, out, 155, false));
}

// 5. World 7 Connected Speech (慢速逐词孤立读 vs 自然连读语流)
for (const cs of CONNECTED_SPEECH_PHRASES) {
  const slowOut = resolve(root, `public${cs.slowAudioFile}`);
  const fastOut = resolve(root, `public${cs.fastAudioFile}`);
  const slowPrompt = cs.tokens.map((t) => t.text).join(', ');
  tasks.push(() => synthMp3('Samantha', slowPrompt, slowOut, 118, false));
  tasks.push(() => synthMp3('Samantha', cs.phrase, fastOut, 194, false));
}

// 6. Decodable Stories (US + UK 双口音句级音频)
for (const story of DECODABLE_STORIES) {
  for (const s of story.sentences) {
    tasks.push(() => synthMp3('Samantha', s.en, resolve(root, `public${s.audioUs}`), 164, false));
    tasks.push(() => synthMp3('Daniel', s.en, resolve(root, `public${s.audioUk}`), 160, false));
  }
}

console.log(`Total audio targets: ${tasks.length}`);
const res = await runPool(tasks, 3);
console.log(`Done! Generated ${res.generated} new MP3s, skipped ${res.skipped} existing MP3s.`);
