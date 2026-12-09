import { useMemo, useState } from 'react';
import {
  FlaskConical,
  Volume2,
  Turtle,
  Sparkles,
  Shuffle,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { NONSENSE_WORDS } from '../data/nonsenseWords.us';
import { PHONEME_MAP } from '../data/phonemes.us';
import { soundEngine } from '../lib/audio';
import type { NonsenseWordEntry } from '../types/phonetics';

interface NonsenseLabProps {
  onSolveNonsense: (phonemeIds: string[]) => void;
}

interface AlchemyPart {
  grapheme: string;
  phonemes: string[];
  ipa: string;
  note: string;
}

const ONSETS: AlchemyPart[] = [
  { grapheme: 'th', phonemes: ['th_unvoiced'], ipa: 'θ', note: '清齿间 th' },
  { grapheme: 'sh', phonemes: ['sh'], ipa: 'ʃ', note: '清嘘 sh' },
  { grapheme: 'ch', phonemes: ['ch'], ipa: 'tʃ', note: '清破擦 ch' },
  { grapheme: 'kn', phonemes: ['n'], ipa: 'n', note: '静音 k 组合 kn' },
  { grapheme: 'wr', phonemes: ['r'], ipa: 'ɹ', note: '静音 w 组合 wr' },
  { grapheme: 'ph', phonemes: ['f'], ipa: 'f', note: '希腊组合 ph' },
  { grapheme: 'v', phonemes: ['v'], ipa: 'v', note: '咬下唇 v' },
  { grapheme: 'br', phonemes: ['b', 'r'], ipa: 'bɹ', note: '辅音丛 br' },
  { grapheme: 'pl', phonemes: ['p', 'l'], ipa: 'pl', note: '辅音丛 pl' },
  { grapheme: 'str', phonemes: ['s', 't', 'r'], ipa: 'stɹ', note: '三辅音丛 str' },
];

const NUCLEI: AlchemyPart[] = [
  { grapheme: 'ee', phonemes: ['iy'], ipa: 'iː', note: '紧展长 e' },
  { grapheme: 'i', phonemes: ['ih'], ipa: 'ɪ', note: '放松短 i' },
  { grapheme: 'a', phonemes: ['ae'], ipa: 'æ', note: '梅花音 a' },
  { grapheme: 'e', phonemes: ['eh'], ipa: 'ɛ', note: '自然短 e' },
  { grapheme: 'oo', phonemes: ['uw'], ipa: 'uː', note: '圆唇长 oo' },
  { grapheme: 'oa', phonemes: ['ow'], ipa: 'oʊ', note: '双元音 oa' },
  { grapheme: 'igh', phonemes: ['ay'], ipa: 'aɪ', note: '三字母长 i' },
  { grapheme: 'ou', phonemes: ['aw'], ipa: 'aʊ', note: '双元音 ou' },
  { grapheme: 'oi', phonemes: ['oy'], ipa: 'ɔɪ', note: '双元音 oi' },
  { grapheme: 'ar', phonemes: ['ar'], ipa: 'ɑr', note: '美式 R 控 ar' },
  { grapheme: 'er', phonemes: ['er'], ipa: 'ɝː', note: '卷舌央元音 er' },
];

const CODAS: AlchemyPart[] = [
  { grapheme: 'p', phonemes: ['p'], ipa: 'p', note: '清爆破 p' },
  { grapheme: 't', phonemes: ['t'], ipa: 't', note: '清爆破 t' },
  { grapheme: 'k', phonemes: ['k'], ipa: 'k', note: '清爆破 k' },
  { grapheme: 'd', phonemes: ['d'], ipa: 'd', note: '浊爆破 d' },
  { grapheme: 'th', phonemes: ['th_unvoiced'], ipa: 'θ', note: '词尾清 th' },
  { grapheme: 'sh', phonemes: ['sh'], ipa: 'ʃ', note: '词尾 sh' },
  { grapheme: 'ng', phonemes: ['ng'], ipa: 'ŋ', note: '纯后鼻音 ng' },
  { grapheme: 'mb', phonemes: ['m'], ipa: 'm', note: '静音 b 组合 mb' },
  { grapheme: 'nd', phonemes: ['n', 'd'], ipa: 'nd', note: '辅音丛 nd' },
  { grapheme: 'st', phonemes: ['s', 't'], ipa: 'st', note: '辅音丛 st' },
];

function buildOptions(entry: NonsenseWordEntry): string[] {
  const all = [entry.ipa, ...entry.distractorIpas];
  let seed = 0;
  for (let i = 0; i < entry.id.length; i += 1) {
    seed = (seed * 37 + entry.id.charCodeAt(i)) % 997;
  }
  for (let i = all.length - 1; i > 0; i -= 1) {
    seed = (seed * 19 + 11) % 997;
    const j = seed % (i + 1);
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

export function NonsenseLab({ onSolveNonsense }: NonsenseLabProps) {
  const [subMode, setSubMode] = useState<'challenge' | 'sandbox'>('challenge');
  const [worldFilter, setWorldFilter] = useState<number>(0);
  const [idx, setIdx] = useState(0);
  const [pickedIpa, setPickedIpa] = useState<string | null>(null);
  const [slowMode, setSlowMode] = useState(false);

  // Sandbox 状态
  const [onsetIdx, setOnsetIdx] = useState(3); // kn
  const [nucleusIdx, setNucleusIdx] = useState(9); // ar
  const [codaIdx, setCodaIdx] = useState(0); // p -> knarp!
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  const pool = useMemo(() => {
    if (worldFilter === 0) return NONSENSE_WORDS;
    const filtered = NONSENSE_WORDS.filter((w) => w.world === worldFilter);
    return filtered.length > 0 ? filtered : NONSENSE_WORDS;
  }, [worldFilter]);

  const current: NonsenseWordEntry = pool[idx % pool.length] ?? NONSENSE_WORDS[0];
  const options = useMemo(() => buildOptions(current), [current]);

  const handleChoose = (ipa: string) => {
    if (pickedIpa !== null) return;
    setPickedIpa(ipa);
    const isRight = ipa === current.ipa;
    if (isRight) {
      soundEngine.playSfx('streak');
      const pids = current.segments
        .map((s) => s.phonemeId)
        .filter((id): id is string => id !== null);
      onSolveNonsense(pids);
    } else {
      soundEngine.playSfx('wrong');
    }
    setTimeout(() => {
      void soundEngine.playNonsenseWord(current.id, current.word, slowMode ? 0.78 : 1.0);
    }, 180);
  };

  const nextWord = () => {
    setIdx((prev) => (prev + 1) % pool.length);
    setPickedIpa(null);
  };

  // Sandbox 拼装结果
  const onset = ONSETS[onsetIdx];
  const nucleus = NUCLEI[nucleusIdx];
  const coda = CODAS[codaIdx];
  const forgedWord = `${onset.grapheme}${nucleus.grapheme}${coda.grapheme}`;
  const forgedIpa = `/${onset.ipa}${nucleus.ipa}${coda.ipa}/`;
  const forgedPhonemeSeq = [...onset.phonemes, ...nucleus.phonemes, ...coda.phonemes];

  const randomizeForge = () => {
    setOnsetIdx(Math.floor(Math.random() * ONSETS.length));
    setNucleusIdx(Math.floor(Math.random() * NUCLEI.length));
    setCodaIdx(Math.floor(Math.random() * CODAS.length));
    soundEngine.playSfx('pluck', 5);
  };

  const playForged = async () => {
    if (isSynthesizing) return;
    setIsSynthesizing(true);
    await soundEngine.playPhonemeSequence(forgedPhonemeSeq, slowMode ? 320 : 195);
    setIsSynthesizing(false);
  };

  return (
    <div className="space-y-5">
      {/* 顶部模式切换 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/60 px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <FlaskConical className="h-4 w-4 text-purple-400" aria-hidden="true" />
            假词炼金炉 · Nonsense Word Lab
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            防「眼熟蒙读」终极测验：能按规律拼出从未见过的合法英文假词，才证明你真正掌握了自然拼读解码器。
          </p>
        </div>

        <div className="flex items-center gap-1.5" role="group" aria-label="假词实验室模式">
          <button
            type="button"
            onClick={() => setSubMode('challenge')}
            aria-pressed={subMode === 'challenge'}
            className={`min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              subMode === 'challenge'
                ? 'bg-purple-500/25 text-purple-200 ring-1 ring-purple-400/60'
                : 'bg-slate-950/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            假词解码挑战 (30 词)
          </button>
          <button
            type="button"
            onClick={() => setSubMode('sandbox')}
            aria-pressed={subMode === 'sandbox'}
            className={`min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              subMode === 'sandbox'
                ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/60'
                : 'bg-slate-950/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            自由炼金合成台
          </button>
        </div>
      </div>

      {subMode === 'challenge' ? (
        <section className="mx-auto max-w-4xl space-y-5 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="假词世界筛选">
              {[0, 1, 2, 3, 4, 5, 6].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => {
                    setWorldFilter(w);
                    setIdx(0);
                    setPickedIpa(null);
                  }}
                  aria-pressed={worldFilter === w}
                  className={`min-h-8 rounded-lg px-2.5 py-1 font-medium ${
                    worldFilter === w
                      ? 'bg-purple-500/25 text-purple-200 ring-1 ring-purple-400/60'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {w === 0 ? '全部' : `W${w}`}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSlowMode((s) => !s)}
                aria-pressed={slowMode}
                className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 ${
                  slowMode
                    ? 'border-sky-400/60 bg-sky-400/15 text-sky-200'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Turtle className="h-3.5 w-3.5" aria-hidden="true" />
                0.75×
              </button>
              <span className="text-slate-500">
                {idx + 1} / {pool.length}
              </span>
            </div>
          </div>

          {/* 假词展示舞台 */}
          <div className="acoustic-grid flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 px-4 py-8 text-center">
            <span className="rounded-full border border-purple-400/35 bg-purple-500/15 px-3 py-0.5 text-[11px] font-medium text-purple-200">
              World {current.world} · 合法假词（先在心里拼读，再选音标！）
            </span>
            <div
              lang="en-US"
              className="mt-4 text-5xl font-bold tracking-wide text-slate-50 sm:text-6xl"
            >
              {current.word}
            </div>
            {pickedIpa !== null && (
              <button
                type="button"
                onClick={() =>
                  void soundEngine.playNonsenseWord(
                    current.id,
                    current.word,
                    slowMode ? 0.78 : 1.0,
                  )
                }
                className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                重听标准拼读 <span className="font-ipa">{current.ipa}</span>
              </button>
            )}
          </div>

          {/* 4 选 1 IPA 选项 */}
          <div className="grid grid-cols-2 gap-3">
            {options.map((ipa) => {
              const answered = pickedIpa !== null;
              const isTarget = ipa === current.ipa;
              const isChosen = ipa === pickedIpa;

              let style =
                'border-slate-700/90 bg-slate-900/80 text-slate-100 hover:border-purple-400/70 hover:bg-purple-500/10';
              if (answered) {
                if (isTarget) {
                  style =
                    'border-emerald-400 bg-emerald-500/18 text-emerald-200 shadow-[0_0_20px_rgba(52,211,153,0.2)]';
                } else if (isChosen) {
                  style = 'border-rose-500 bg-rose-500/18 text-rose-200';
                } else {
                  style = 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-50';
                }
              }

              return (
                <button
                  key={ipa}
                  type="button"
                  disabled={answered}
                  onClick={() => handleChoose(ipa)}
                  className={`font-ipa min-h-16 rounded-2xl border px-4 py-3 text-xl font-bold transition-colors ${style}`}
                >
                  {ipa}
                </button>
              );
            })}
          </div>

          {/* 揭晓规则拆解 */}
          {pickedIpa !== null && (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
                    pickedIpa === current.ipa ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {pickedIpa === current.ipa
                    ? `解码精准！${current.word} 读作 ${current.ipa}`
                    : `正确答案是 ${current.ipa}，来看看逐块拼读规律：`}
                </span>
                <button
                  type="button"
                  onClick={nextWord}
                  className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-1.5 font-semibold text-slate-950 hover:bg-amber-300"
                >
                  下一假词
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {current.segments.map((seg, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      if (seg.phonemeId) void soundEngine.playPhoneme(seg.phonemeId);
                    }}
                    className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 hover:border-amber-400/50"
                  >
                    <span
                      lang="en-US"
                      className={`text-base font-bold ${
                        seg.isSilent ? 'text-slate-500 line-through' : 'text-amber-300'
                      }`}
                    >
                      {seg.grapheme}
                    </span>
                    <span className="font-ipa text-sky-300">
                      {seg.phonemeId ? PHONEME_MAP[seg.phonemeId]?.ipa : '∅'}
                    </span>
                    <span className="text-[11px] text-slate-400">{seg.ruleLabel}</span>
                  </button>
                ))}
              </div>

              <p className="leading-relaxed text-slate-300">
                <Sparkles className="mr-1 inline h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                {current.decodeExplain}
              </p>
            </div>
          )}
        </section>
      ) : (
        /* 自由炼金合成台 */
        <section className="mx-auto max-w-4xl space-y-6 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-5 sm:p-7">
          {/* 实时铸造结果 */}
          <div className="acoustic-grid flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 px-4 py-7 text-center">
            <span className="text-xs text-slate-400">你亲手合成的合法美式假词</span>
            <div className="mt-2 flex flex-wrap items-baseline justify-center gap-3">
              <span lang="en-US" className="text-5xl font-bold tracking-wide text-amber-300">
                {forgedWord}
              </span>
              <span className="font-ipa text-2xl text-sky-300">{forgedIpa}</span>
            </div>
            <div className="mt-2 text-xs text-slate-400">
              {onset.note} + {nucleus.note} + {coda.note}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={isSynthesizing}
                onClick={() => void playForged()}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-400 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                {isSynthesizing ? '正在拼读合成…' : '试听音素连读合成'}
              </button>
              <button
                type="button"
                onClick={randomizeForge}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/50"
              >
                <Shuffle className="h-4 w-4 text-purple-300" aria-hidden="true" />
                随机炼词
              </button>
            </div>
          </div>

          {/* 三列拼装选择器：字首 × 音核 × 字尾 */}
          <div className="grid gap-4 md:grid-cols-3">
            {(
              [
                ['字首 Onset', ONSETS, onsetIdx, setOnsetIdx, 'text-sky-300'],
                ['音核 Nucleus', NUCLEI, nucleusIdx, setNucleusIdx, 'text-amber-300'],
                ['字尾 Coda', CODAS, codaIdx, setCodaIdx, 'text-emerald-300'],
              ] as const
            ).map(([label, list, currentIdx, setter, color]) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-3.5"
              >
                <h3 className={`mb-2.5 text-xs font-semibold uppercase ${color}`}>
                  {label}
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {list.map((part, i) => (
                    <button
                      key={part.grapheme}
                      type="button"
                      onClick={() => {
                        setter(i);
                        soundEngine.playSfx('pluck', i);
                        const firstPid = part.phonemes[0];
                        if (firstPid) void soundEngine.playPhoneme(firstPid);
                      }}
                      className={`flex min-h-10 items-center justify-between rounded-xl border px-2.5 py-1.5 text-xs transition-colors ${
                        i === currentIdx
                          ? 'border-amber-400 bg-amber-400/18 text-amber-100'
                          : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span lang="en-US" className="font-mono text-sm font-bold">
                        {part.grapheme}
                      </span>
                      <span className="font-ipa text-[11px] text-slate-400">
                        /{part.ipa}/
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
