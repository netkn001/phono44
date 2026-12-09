import { useMemo, useState } from 'react';
import {
  BookOpen,
  Volume2,
  Play,
  Turtle,
  Languages,
  Sparkles,
  Wand2,
  Eye,
  EyeOff,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react';
import { DECODABLE_STORIES } from '../data/stories';
import { US_WORDS } from '../data/words.us';
import { PHONEME_MAP } from '../data/phonemes.us';
import { UK_WORD_IPA_MAP, getDisplayWordIpa } from '../data/accentDiffs.uk';
import { soundEngine } from '../lib/audio';
import type { Accent, DecodableStory, LlmByokConfig, WordEntry } from '../types/phonetics';

interface StoryTheaterProps {
  accent: Accent;
  weakPhonemeIds: string[];
  onFinishStory: (storyId: string) => void;
}

const LLM_STORAGE_KEY = 'phono44_llm_byok_v1';

function loadLlmConfig(): LlmByokConfig {
  try {
    const raw = window.localStorage.getItem(LLM_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LlmByokConfig;
  } catch {
    // ignore
  }
  return {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
  };
}

const WORD_LOOKUP: Record<string, WordEntry> = Object.fromEntries(
  US_WORDS.map((w) => [w.id, w]),
);

export function StoryTheater({
  accent,
  weakPhonemeIds,
  onFinishStory,
}: StoryTheaterProps) {
  const [storyIdx, setStoryIdx] = useState(0);
  const [activeSentenceId, setActiveSentenceId] = useState<string | null>(null);
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [showZh, setShowZh] = useState(true);
  const [slowMode, setSlowMode] = useState(false);
  const [xrayWordId, setXrayWordId] = useState<string | null>('ship');

  // BYOK 自定义可解码微故事扩展
  const [showByok, setShowByok] = useState(false);
  const [llmConfig, setLlmConfig] = useState<LlmByokConfig>(() => loadLlmConfig());
  const [showApiKey, setShowApiKey] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [customStory, setCustomStory] = useState<DecodableStory | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const allStories = useMemo(
    () => (customStory ? [...DECODABLE_STORIES, customStory] : DECODABLE_STORIES),
    [customStory],
  );
  const story = allStories[storyIdx % allStories.length] ?? DECODABLE_STORIES[0];

  const xrayWord: WordEntry | null = xrayWordId ? WORD_LOOKUP[xrayWordId] ?? null : null;

  const weakPhonemeLabels = useMemo(() => {
    const ids = weakPhonemeIds.length > 0 ? weakPhonemeIds.slice(0, 5) : ['iy', 'ih', 'th_unvoiced', 'v', 'schwa'];
    return ids
      .map((id) => PHONEME_MAP[id])
      .filter(Boolean)
      .map((p) => `${p.ipa} (${p.anchorWord})`);
  }, [weakPhonemeIds]);

  const builtPrompt = useMemo(
    () =>
      `Write a 4-sentence atmospheric micro-story for an adult English learner (NOT childish) that heavily practices these General American phonemes: ${weakPhonemeLabels.join(', ')}. Keep sentences crisp (10-14 words each). Return strict JSON: {"title":"...","titleZh":"...","sentences":[{"en":"...","zh":"..."}]}`,
    [weakPhonemeLabels],
  );

  const playSentence = async (sentenceId: string) => {
    const s = story.sentences.find((item) => item.id === sentenceId);
    if (!s) return;
    setActiveSentenceId(s.id);
    const url = accent === 'uk' ? s.audioUk : s.audioUs;
    if (url) {
      await soundEngine.playAudioUrl(url, slowMode ? 0.78 : 1.0, s.en, accent);
    } else {
      await soundEngine.playAudioUrl('', slowMode ? 0.78 : 1.0, s.en, accent);
    }
  };

  const playWholeStory = async () => {
    if (isPlayingAll) return;
    setIsPlayingAll(true);
    for (const s of story.sentences) {
      setActiveSentenceId(s.id);
      const url = accent === 'uk' ? s.audioUk : s.audioUs;
      await soundEngine.playAudioUrl(url, slowMode ? 0.8 : 1.0, s.en, accent);
      const dur = url ? await soundEngine.getAudioDuration(url) : undefined;
      const waitMs = dur ? (dur / (slowMode ? 0.8 : 1.0)) * 1000 + 380 : 3200;
      await new Promise((r) => setTimeout(r, waitMs));
    }
    setIsPlayingAll(false);
    setActiveSentenceId(null);
    onFinishStory(story.id);
  };

  const renderInteractiveSentence = (text: string, highlightIds: string[]) => {
    const tokens = text.split(/([A-Za-z']+)/g);
    const hlSet = new Set(highlightIds.map((h) => h.toLowerCase()));
    return tokens.map((tok, i) => {
      const clean = tok.toLowerCase().replace(/[^a-z]/g, '');
      const matchWord = hlSet.has(clean) ? WORD_LOOKUP[clean] : WORD_LOOKUP[clean];
      if (matchWord && (hlSet.has(clean) || hlSet.size === 0)) {
        const isSelected = xrayWordId === matchWord.id;
        return (
          <button
            key={i}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setXrayWordId(matchWord.id);
              void soundEngine.playWord(matchWord.word, slowMode ? 0.76 : 1.0, accent);
            }}
            className={`mx-0.5 inline rounded px-1 py-0.5 underline decoration-amber-400/65 decoration-dotted underline-offset-4 transition-colors ${
              isSelected
                ? 'bg-amber-400/25 text-amber-200'
                : 'text-amber-100/95 hover:bg-amber-400/15 hover:text-amber-200'
            }`}
          >
            {tok}
          </button>
        );
      }
      return <span key={i}>{tok}</span>;
    });
  };

  const handleGenerateByokStory = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenError(null);
    try {
      window.localStorage.setItem(LLM_STORAGE_KEY, JSON.stringify(llmConfig));
    } catch {
      // ignore
    }
    if (!llmConfig.baseUrl.trim() || !llmConfig.apiKey.trim()) {
      setGenError('请填写 OpenAI 兼容接口地址与 API Key（仅保存在你的本地浏览器）。');
      return;
    }

    setGenerating(true);
    try {
      const endpoint = `${llmConfig.baseUrl.replace(/\/+$/, '')}/chat/completions`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llmConfig.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: llmConfig.model.trim() || 'gpt-4o-mini',
          temperature: 0.7,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: 'You are an expert English phonetics teacher. Output valid JSON only.' },
            { role: 'user', content: builtPrompt },
          ],
        }),
      });
      if (!res.ok) {
        throw new Error(`接口返回错误 HTTP ${res.status}`);
      }
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawContent = data.choices?.[0]?.message?.content ?? '';
      const parsed = JSON.parse(rawContent) as {
        title?: string;
        titleZh?: string;
        sentences?: Array<{ en: string; zh: string }>;
      };
      if (!parsed.sentences || parsed.sentences.length === 0) {
        throw new Error('返回内容缺少 sentences 数组');
      }
      const generated: DecodableStory = {
        id: `story-ai-${Date.now()}`,
        world: 6,
        title: parsed.title || 'Custom Phonetic Story',
        titleZh: parsed.titleZh || 'AI 定制薄弱音微故事',
        themeTag: 'AI BYOK · 针对你的薄弱音素定制',
        targetPhonemeIds: weakPhonemeIds.slice(0, 5),
        decodabilityNote: `根据你的 FSRS 薄弱音素实时生成：${weakPhonemeLabels.join(' · ')}`,
        sentences: parsed.sentences.map((s, idx) => ({
          id: `ai-s-${idx}`,
          en: s.en,
          zh: s.zh,
          highlightWordIds: [],
          audioUs: '',
          audioUk: '',
        })),
      };
      setCustomStory(generated);
      setStoryIdx(DECODABLE_STORIES.length);
      setShowByok(false);
    } catch (err) {
      setGenError(
        err instanceof Error
          ? `生成失败：${err.message}`
          : '生成失败，请检查接口地址、CORS 设置或 API Key。',
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 顶部故事书架 */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <BookOpen className="h-4 w-4 text-amber-400" aria-hidden="true" />
              可解码微故事剧场 · Decodable Micro-Stories
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              每篇故事按对应世界规则精写：点击高亮词即可透视「音形拆解」，切右上角美/英口音可实时双腔听读。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowByok((s) => !s)}
            aria-expanded={showByok}
            aria-controls="byok-story-panel"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-purple-400/40 bg-purple-500/15 px-3 py-1.5 text-xs font-semibold text-purple-200 hover:bg-purple-500/25"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            AI 薄弱音定制故事 (BYOK)
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {allStories.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => {
                setStoryIdx(idx);
                setActiveSentenceId(null);
                const firstHl = st.sentences[0]?.highlightWordIds[0] ?? null;
                setXrayWordId(firstHl);
              }}
              aria-pressed={idx === storyIdx}
              className={`rounded-xl border p-2.5 text-left transition-colors ${
                idx === storyIdx
                  ? 'border-amber-400/80 bg-amber-400/15 text-amber-100'
                  : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="text-[10px] font-semibold text-amber-300">
                {st.id.startsWith('story-ai-') ? 'AI 定制' : `World ${st.world}`}
              </div>
              <div lang="en-US" className="mt-0.5 text-xs leading-snug font-bold">
                {st.title}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">{st.titleZh}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 可选 BYOK LLM 定制微故事表单 */}
      {showByok && (
        <section
          id="byok-story-panel"
          className="theme-ai-panel rounded-2xl border border-purple-500/35 p-5"
        >
          <form onSubmit={(e) => void handleGenerateByokStory(e)} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-purple-200">
                  BYOK 本地直连生成定制可解码故事（密钥仅存本地浏览器）
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  当前自动锁定你的薄弱音素：{weakPhonemeLabels.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(builtPrompt);
                  setCopiedPrompt(true);
                  setTimeout(() => setCopiedPrompt(false), 2000);
                }}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:border-purple-400"
              >
                {copiedPrompt ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedPrompt ? '已复制提示词' : '仅复制提示词去外部对话'}
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="llm-base-url" className="text-xs font-medium text-slate-300">
                  API Base URL（OpenAI / DeepSeek / Ollama）
                </label>
                <input
                  id="llm-base-url"
                  name="baseUrl"
                  type="url"
                  value={llmConfig.baseUrl}
                  onChange={(e) =>
                    setLlmConfig((c) => ({ ...c, baseUrl: e.target.value }))
                  }
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-slate-100"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="llm-model" className="text-xs font-medium text-slate-300">
                  模型名称
                </label>
                <input
                  id="llm-model"
                  name="model"
                  type="text"
                  value={llmConfig.model}
                  onChange={(e) =>
                    setLlmConfig((c) => ({ ...c, model: e.target.value }))
                  }
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-slate-100"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="llm-api-key" className="text-xs font-medium text-slate-300">
                    API Key
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    aria-pressed={showApiKey}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
                  >
                    {showApiKey ? (
                      <EyeOff className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3 w-3" aria-hidden="true" />
                    )}
                    {showApiKey ? '隐藏密钥' : '显示密钥'}
                  </button>
                </div>
                <input
                  id="llm-api-key"
                  name="apiKey"
                  type={showApiKey ? 'text' : 'password'}
                  value={llmConfig.apiKey}
                  onChange={(e) =>
                    setLlmConfig((c) => ({ ...c, apiKey: e.target.value }))
                  }
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-slate-100"
                />
              </div>
            </div>

            {genError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{genError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowByok(false)}
                className="min-h-10 rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                收起
              </button>
              <button
                type="submit"
                disabled={generating}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-purple-500 px-5 py-2 text-xs font-semibold text-white hover:bg-purple-400 disabled:opacity-50"
              >
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                {generating ? '正在生成专属故事…' : '立即生成可解码微故事'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* 主阅读舞台 + 右侧单词 X-Ray 透视面板 */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <article className="min-w-0 space-y-5 rounded-2xl border border-slate-800/90 bg-slate-950/85 p-4 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div>
              <span className="rounded-md bg-amber-400/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                {story.themeTag}
              </span>
              <h3 lang="en-US" className="mt-2 text-2xl font-bold text-slate-50">
                {story.title}
              </h3>
              <p className="text-xs text-slate-400">{story.titleZh}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isPlayingAll}
                onClick={() => void playWholeStory()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {isPlayingAll
                  ? '正在整篇朗读…'
                  : `整篇朗读 (${accent === 'uk' ? '🇬🇧 英音' : '🇺🇸 美音'})`}
              </button>
              <button
                type="button"
                onClick={() => setSlowMode((s) => !s)}
                aria-pressed={slowMode}
                className={`inline-flex min-h-10 items-center gap-1 rounded-xl border px-2.5 py-2 text-xs ${
                  slowMode
                    ? 'border-sky-400/60 bg-sky-400/15 text-sky-200'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Turtle className="h-3.5 w-3.5" aria-hidden="true" />
                0.75×
              </button>
              <button
                type="button"
                onClick={() => setShowZh((z) => !z)}
                aria-pressed={showZh}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-slate-300 hover:border-slate-600"
              >
                <Languages className="h-3.5 w-3.5" aria-hidden="true" />
                {showZh ? '隐藏译文' : '显示译文'}
              </button>
            </div>
          </div>

          {/* 逐句微故事正文 */}
          <div className="space-y-3">
            {story.sentences.map((s, sIdx) => {
              const active = activeSentenceId === s.id;
              return (
                <div
                  key={s.id}
                  className={`rounded-2xl border p-4 transition-colors ${
                    active
                      ? 'border-amber-400/70 bg-amber-400/10'
                      : 'border-slate-800/80 bg-slate-900/50 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => void playSentence(s.id)}
                      aria-label={`朗读第 ${sIdx + 1} 句`}
                      className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-amber-300 hover:border-amber-400"
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <div className="flex-1">
                      <p
                        lang={accent === 'uk' ? 'en-GB' : 'en-US'}
                        className="text-lg leading-relaxed font-medium text-slate-100"
                      >
                        {renderInteractiveSentence(s.en, s.highlightWordIds)}
                      </p>
                      {showZh && (
                        <p className="mt-1.5 text-xs text-slate-400">{s.zh}</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="rounded-xl border border-slate-800/80 bg-slate-900/60 px-3.5 py-2.5 text-xs text-slate-400">
            <Sparkles className="mr-1 inline h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            {story.decodabilityNote}
          </p>
        </article>

        {/* 右侧：点击高亮词即刻透视的 Word X-Ray 面板 */}
        <aside
          aria-label="单词音形 X-Ray 透视面板"
          className="theme-panel space-y-4 rounded-2xl border border-slate-800/90 p-4 sm:p-5"
        >
          <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            单词音形 X-Ray 透视
          </h3>

          {xrayWord ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div lang="en-US" className="text-3xl font-bold text-slate-50">
                    {xrayWord.word}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-ipa text-base text-amber-300">
                      {getDisplayWordIpa(xrayWord.id, xrayWord.ipa, accent)}
                    </span>
                    <span className="text-slate-400">{xrayWord.zh}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void soundEngine.playUsVsUkWord(xrayWord.word, 0.95)}
                  className="rounded-lg border border-sky-400/40 bg-sky-400/12 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 hover:bg-sky-400/20"
                >
                  🇺🇸/🇬🇧 双腔对照
                </button>
              </div>

              {UK_WORD_IPA_MAP[xrayWord.id] && (
                <div className="rounded-xl border border-sky-500/30 bg-sky-500/8 p-3 text-xs">
                  <div className="font-medium text-sky-200">
                    美音 <span className="font-ipa">{xrayWord.ipa}</span> vs 英音{' '}
                    <span className="font-ipa">{UK_WORD_IPA_MAP[xrayWord.id].ukIpa}</span>
                  </div>
                  <p className="mt-1 text-slate-300">
                    {UK_WORD_IPA_MAP[xrayWord.id].diffNote}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {xrayWord.segments.map((seg, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      if (seg.phonemeId) {
                        void soundEngine.playPhoneme(seg.phonemeId, 1.0, true, accent);
                      }
                    }}
                    className="flex flex-col items-center rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 hover:border-amber-400/60"
                  >
                    <span
                      lang="en-US"
                      className={`text-lg font-bold ${
                        seg.isSilent ? 'text-slate-500 line-through' : 'text-amber-300'
                      }`}
                    >
                      {seg.grapheme}
                    </span>
                    <span className="font-ipa text-xs text-sky-300">
                      {seg.phonemeId ? PHONEME_MAP[seg.phonemeId]?.ipa : '∅'}
                    </span>
                    <span className="mt-0.5 text-[10px] text-slate-400">
                      {seg.ruleLabel}
                    </span>
                  </button>
                ))}
              </div>

              {xrayWord.tip && (
                <p className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-relaxed text-slate-300">
                  {xrayWord.tip}
                </p>
              )}
            </div>
          ) : (
            <p className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-400">
              点击左侧故事中任意带虚线下划线的单词，立即透视它的自然拼读砖块与英美音差异。
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
