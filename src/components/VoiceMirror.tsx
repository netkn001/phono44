import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Play,
  Volume2,
  Turtle,
  Waves,
  AlertCircle,
  Sparkles,
  KeyRound,
  Eye,
  EyeOff,
  Activity,
} from 'lucide-react';
import { MINIMAL_PAIR_GROUPS } from '../data/minimalPairs.us';
import { PHONEME_MAP } from '../data/phonemes.us';
import { soundEngine } from '../lib/audio';
import {
  analyzeLocalAcoustics,
  assessWithAzure,
  transcodeBlobTo16kWav,
} from '../lib/pronunciationApi';
import { ArticulationDiagram } from './ArticulationDiagram';
import type { ResolvedTheme } from '../lib/theme';
import type {
  Accent,
  AzureSpeechConfig,
  PronunciationAssessmentResult,
} from '../types/phonetics';

interface VoiceMirrorProps {
  accent: Accent;
  theme: ResolvedTheme;
  onRecordedPractice: (phonemeIds: string[]) => void;
}

const WAVEFORM_COLORS: Record<ResolvedTheme, { bg: string; stroke: string }> = {
  dark: { bg: '#0a0f1a', stroke: '#f5b841' },
  light: { bg: '#f4f4f1', stroke: '#b45309' },
  verdant: { bg: '#f1f9f3', stroke: '#1a7f39' },
};

const AZURE_STORAGE_KEY = 'phono44_azure_speech_v1';

function loadAzureConfig(): AzureSpeechConfig {
  try {
    const raw = window.localStorage.getItem(AZURE_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AzureSpeechConfig;
  } catch {
    // ignore
  }
  return { region: 'eastus', subscriptionKey: '' };
}

export function VoiceMirror({ accent, theme, onRecordedPractice }: VoiceMirrorProps) {
  const [groupIdx, setGroupIdx] = useState(0);
  const [itemIdx, setItemIdx] = useState(0);
  const [slowMode, setSlowMode] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedWav, setRecordedWav] = useState<Blob | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState(0);

  // 评测结果 + Azure BYOK 配置
  const [assessment, setAssessment] = useState<PronunciationAssessmentResult | null>(
    null,
  );
  const [showAzurePanel, setShowAzurePanel] = useState(false);
  const [azureConfig, setAzureConfig] = useState<AzureSpeechConfig>(() =>
    loadAzureConfig(),
  );
  const [showAzureKey, setShowAzureKey] = useState(false);
  const [azureLoading, setAzureLoading] = useState(false);
  const [azureSavedToast, setAzureSavedToast] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const playbackRef = useRef<HTMLAudioElement | null>(null);
  const startTimeRef = useRef<number>(0);
  const themeRef = useRef<ResolvedTheme>(theme);
  themeRef.current = theme;

  const group = MINIMAL_PAIR_GROUPS[groupIdx];
  const item = group.items[itemIdx % group.items.length];
  const phonemeA = PHONEME_MAP[group.phonemeA];
  const phonemeB = PHONEME_MAP[group.phonemeB];

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      void audioCtxRef.current?.close();
    };
  }, [recordedUrl]);

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);
  };

  const startRecording = async () => {
    setErrorMsg(null);
    setAssessment(null);
    setRecordedWav(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(
        '当前浏览器环境不支持麦克风录音，请使用现代 Chrome / Safari / Edge 并在 localhost 或 HTTPS 下打开。',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const c2d = canvas.getContext('2d');
        if (!c2d) return;

        analyser.getByteTimeDomainData(dataArray);
        const palette = WAVEFORM_COLORS[themeRef.current];
        c2d.fillStyle = palette.bg;
        c2d.fillRect(0, 0, canvas.width, canvas.height);

        c2d.lineWidth = 2.2;
        c2d.strokeStyle = palette.stroke;
        c2d.beginPath();
        const sliceWidth = canvas.width / dataArray.length;
        let x = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const v = dataArray[i] / 128.0;
          const y = (v * canvas.height) / 2;
          if (i === 0) c2d.moveTo(x, y);
          else c2d.lineTo(x, y);
          x += sliceWidth;
        }
        c2d.lineTo(canvas.width, canvas.height / 2);
        c2d.stroke();

        setDurationSec((Date.now() - startTimeRef.current) / 1000);
        rafRef.current = requestAnimationFrame(draw);
      };

      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const nextUrl = URL.createObjectURL(blob);
        setRecordedUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        onRecordedPractice([group.phonemeA, group.phonemeB]);

        // 自动执行 16kHz WAV 转码 + 本地物理声学分析（零延迟、零 API 依赖）
        void (async () => {
          try {
            const { wavBlob, samples } = await transcodeBlobTo16kWav(blob);
            setRecordedWav(wavBlob);
            const durA = await soundEngine.getAudioDuration(
              `/audio/${accent}/words/${item.wordA.toLowerCase()}.mp3`,
            );
            const durB = await soundEngine.getAudioDuration(
              `/audio/${accent}/words/${item.wordB.toLowerCase()}.mp3`,
            );
            const refTotal =
              durA && durB ? durA + durB + 0.35 : undefined;
            const localRes = analyzeLocalAcoustics(samples, 16000, refTotal);
            setAssessment(localRes);
          } catch {
            // 编码失败时不影响基础回放
          }
        })();
      };

      startTimeRef.current = Date.now();
      recorder.start();
      setRecording(true);
      rafRef.current = requestAnimationFrame(draw);
    } catch {
      setErrorMsg('无法访问麦克风，请检查浏览器麦克风权限设置。');
    }
  };

  const playUserRecording = () => {
    if (!recordedUrl) return;
    if (!playbackRef.current) {
      playbackRef.current = new Audio();
    }
    playbackRef.current.src = recordedUrl;
    playbackRef.current.playbackRate = slowMode ? 0.8 : 1.0;
    void playbackRef.current.play();
  };

  const handleSaveAzure = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      window.localStorage.setItem(AZURE_STORAGE_KEY, JSON.stringify(azureConfig));
      setAzureSavedToast('Azure Speech 密钥已保存在本地浏览器');
      setTimeout(() => setAzureSavedToast(null), 2400);
    } catch {
      setAzureSavedToast('本地存储不可用，密钥仅在本次会话有效');
    }
  };

  const handleRunAzureGop = async () => {
    if (!recordedWav) return;
    setErrorMsg(null);
    setAzureLoading(true);
    try {
      const refText = `${item.wordA} ${item.wordB}`;
      const res = await assessWithAzure(recordedWav, refText, accent, azureConfig);
      setAssessment(res);
      soundEngine.playSfx(res.overallScore >= 80 ? 'streak' : 'correct');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Azure 评测请求失败');
    } finally {
      setAzureLoading(false);
    }
  };

  const hasAzureKey = Boolean(azureConfig.subscriptionKey.trim() && azureConfig.region.trim());

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="min-w-0 space-y-5 rounded-2xl border border-slate-800/90 bg-slate-950/80 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
              <Waves className="h-4 w-4 text-amber-400" aria-hidden="true" />
              声镜 2.0 · 录音波形 + 声学分析 + Azure 音素级纠音
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              默认零后端：实时波形对照 + 本地物理时长/清浊分析；可选接入 Azure BYOK 获得 IPA 逐音素 GOP 打分。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAzurePanel((s) => !s)}
              aria-expanded={showAzurePanel}
              aria-controls="azure-byok-panel"
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                hasAzureKey
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-sky-400/60'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              {hasAzureKey ? 'Azure 音素纠音：已配置' : '配置 Azure 音素级打分'}
            </button>
            <button
              type="button"
              onClick={() => setSlowMode((s) => !s)}
              aria-pressed={slowMode}
              className={`inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs ${
                slowMode
                  ? 'border-sky-400/60 bg-sky-400/15 text-sky-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Turtle className="h-3.5 w-3.5" aria-hidden="true" />
              0.75×
            </button>
          </div>
        </div>

        {/* 可选 Azure BYOK 表单面板 */}
        {showAzurePanel && (
          <form
            id="azure-byok-panel"
            onSubmit={handleSaveAzure}
            className="theme-info-panel space-y-3 rounded-2xl border border-sky-500/30 p-4"
          >
            <div className="text-xs text-slate-300">
              <strong className="text-sky-300">Azure Speech Pronunciation Assessment (BYOK)</strong>
              ：密钥仅保存在你的本地浏览器 `localStorage`，音频转 16kHz PCM WAV 后直连微软区域节点，不经任何中转。
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="azure-region" className="text-xs font-medium text-slate-300">
                  Azure Region（如 eastus / japaneast）
                </label>
                <input
                  id="azure-region"
                  name="region"
                  type="text"
                  value={azureConfig.region}
                  onChange={(e) =>
                    setAzureConfig((c) => ({ ...c, region: e.target.value }))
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
                  <label htmlFor="azure-key" className="text-xs font-medium text-slate-300">
                    Subscription Key
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAzureKey((v) => !v)}
                    aria-pressed={showAzureKey}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
                  >
                    {showAzureKey ? (
                      <EyeOff className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3 w-3" aria-hidden="true" />
                    )}
                    {showAzureKey ? '隐藏' : '显示'}
                  </button>
                </div>
                <input
                  id="azure-key"
                  name="subscriptionKey"
                  type={showAzureKey ? 'text' : 'password'}
                  value={azureConfig.subscriptionKey}
                  onChange={(e) =>
                    setAzureConfig((c) => ({ ...c, subscriptionKey: e.target.value }))
                  }
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="min-h-11 rounded-xl border border-slate-700 bg-slate-950 px-3 text-base text-slate-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {azureSavedToast ? (
                <span role="status" className="text-xs text-emerald-300">
                  ✓ {azureSavedToast}
                </span>
              ) : (
                <span className="text-[11px] text-slate-500">
                  免费额度：Azure Speech 每月提供 5 小时免费标准语音识别与发音评测。
                </span>
              )}
              <button
                type="submit"
                className="min-h-9 rounded-xl bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                保存本地配置
              </button>
            </div>
          </form>
        )}

        {/* 16 组最小对立对切换（移动端单行横滑，释放首屏操作空间） */}
        <div
          className="h-scroll-strip flex flex-nowrap gap-1.5 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          role="group"
          aria-label="最小对立对音组选择"
        >
          {MINIMAL_PAIR_GROUPS.map((g, idx) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setGroupIdx(idx);
                setItemIdx(0);
                setAssessment(null);
              }}
              aria-pressed={groupIdx === idx}
              className={`font-ipa min-h-9 shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                groupIdx === idx
                  ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/60'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              {g.title}
            </button>
          ))}
        </div>

        {/* 目标跟读对立词卡片 */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/8 p-4">
            <div className="flex items-center justify-between">
              <span className="font-ipa text-xs font-semibold text-amber-300">
                {phonemeA?.ipa}
              </span>
              <button
                type="button"
                onClick={() =>
                  void soundEngine.playWord(item.wordA, slowMode ? 0.75 : 1.0, accent)
                }
                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-amber-400/20 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-400/30"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                听原声
              </button>
            </div>
            <div lang="en-US" className="mt-2 text-3xl font-bold text-slate-50">
              {item.wordA}
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
              <span className="font-ipa text-amber-200/90">{item.ipaA}</span>
              <span>{item.zhA}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-sky-400/30 bg-sky-400/8 p-4">
            <div className="flex items-center justify-between">
              <span className="font-ipa text-xs font-semibold text-sky-300">
                {phonemeB?.ipa}
              </span>
              <button
                type="button"
                onClick={() =>
                  void soundEngine.playWord(item.wordB, slowMode ? 0.75 : 1.0, accent)
                }
                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-sky-400/20 px-2.5 py-1 text-xs text-sky-200 hover:bg-sky-400/30"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                听原声
              </button>
            </div>
            <div lang="en-US" className="mt-2 text-3xl font-bold text-slate-50">
              {item.wordB}
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
              <span className="font-ipa text-sky-200/90">{item.ipaB}</span>
              <span>{item.zhB}</span>
            </div>
          </div>
        </div>

        {/* 实时波形与录音控制区 */}
        <div className="theme-well rounded-2xl border border-slate-800/90 p-4">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              {recording
                ? `正在录制：请连读 "${item.wordA} ... ${item.wordB}"`
                : '按下录音，清晰连读这对词，松开即自动输出物理声学分析'}
            </span>
            <span className="shrink-0 font-mono whitespace-nowrap text-amber-300">
              {recording ? `${durationSec.toFixed(1)}s` : recordedUrl ? '已录制' : '待录制'}
            </span>
          </div>

          <canvas
            ref={canvasRef}
            width={640}
            height={110}
            aria-label="实时录音声音波形图"
            className="theme-well h-28 w-full rounded-xl border border-slate-800/80"
          />

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                void soundEngine.playContrastPair(
                  item.wordA,
                  item.wordB,
                  slowMode ? 0.78 : 1.0,
                  accent,
                )
              }
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500"
            >
              <Volume2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
              听标准连播
            </button>

            <button
              type="button"
              onClick={recording ? stopRecording : () => void startRecording()}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold transition-colors ${
                recording
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
              }`}
            >
              {recording ? (
                <>
                  <Square className="h-4 w-4" aria-hidden="true" />
                  停止录音
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  开始跟读录音
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!recordedUrl || recording}
              onClick={playUserRecording}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              回放我的声音
            </button>

            {hasAzureKey && (
              <button
                type="button"
                disabled={!recordedWav || recording || azureLoading}
                onClick={() => void handleRunAzureGop()}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {azureLoading ? 'Azure 音素分析中…' : 'Azure 音素级打分'}
              </button>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* 声学分析 / Azure 逐音素热力打分结果卡片 */}
        {assessment && (
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                <Activity className="h-4 w-4 text-amber-400" aria-hidden="true" />
                {assessment.provider === 'azure'
                  ? 'Azure 商用音素级 GOP 评测报告'
                  : '实验性本地物理声学分析（零 API 离线参考）'}
              </span>
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 font-mono text-sm font-bold text-amber-300">
                综合 {assessment.overallScore} 分
              </span>
            </div>

            {assessment.acousticMetrics && (
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-slate-950/75 p-2.5">
                  <div className="text-[11px] text-slate-400">有效发声时长</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100">
                    {assessment.acousticMetrics.userDurationSec}s
                    {assessment.acousticMetrics.refDurationSec && (
                      <span className="ml-1 text-[11px] font-normal text-slate-500">
                        (原声 {assessment.acousticMetrics.refDurationSec}s)
                      </span>
                    )}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/75 p-2.5">
                  <div className="text-[11px] text-slate-400">浊音基频占比</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-300">
                    {assessment.acousticMetrics.voicedRatio}%
                  </div>
                </div>
                <div className="rounded-xl bg-slate-950/75 p-2.5">
                  <div className="text-[11px] text-slate-400">高频摩擦能量</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold text-sky-300">
                    {assessment.acousticMetrics.highFreqEnergyRatio}%
                  </div>
                </div>
              </div>
            )}

            {assessment.phonemes.length > 0 && (
              <div>
                <div className="mb-1.5 text-[11px] text-slate-400">
                  逐音素 IPA 准确度热力分布：
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {assessment.phonemes.map((p, idx) => (
                    <span
                      key={idx}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-ipa ${
                        p.accuracyScore >= 85
                          ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                          : p.accuracyScore >= 65
                            ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                            : 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                      }`}
                    >
                      <strong>{p.phoneme}</strong>
                      <span className="font-mono text-[10px]">{p.accuracyScore}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <p className="leading-relaxed text-slate-300">{assessment.summary}</p>
          </div>
        )}

        {/* 同组例词切换 */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">同组例词：</span>
          {group.items.map((it, idx) => (
            <button
              key={it.id}
              type="button"
              lang="en-US"
              onClick={() => {
                setItemIdx(idx);
                setAssessment(null);
              }}
              className={`rounded-lg border px-2.5 py-1 ${
                idx === itemIdx
                  ? 'border-amber-400/60 bg-amber-400/15 text-amber-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              {it.wordA} / {it.wordB}
            </button>
          ))}
        </div>
      </section>

      {/* 右侧口腔姿态对照 */}
      <aside className="theme-panel space-y-4 rounded-2xl border border-slate-800/90 p-4 sm:p-5">
        <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
          跟读前瞄一眼口腔位置
        </h3>
        {phonemeA && phonemeB && (
          <ArticulationDiagram primary={phonemeA} compare={phonemeB} slowMode={slowMode} />
        )}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs leading-relaxed text-slate-300">
          <strong className="text-amber-300">对比自检要点：</strong>
          <p className="mt-1">{item.hint}</p>
        </div>
      </aside>
    </div>
  );
}
