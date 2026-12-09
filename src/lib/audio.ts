import { PHONEME_MAP } from '../data/phonemes.us';
import type { Accent } from '../types/phonetics';

/**
 * 将站内静态资源路径规范化为适配任意部署子路径（如 `/` 或 GitHub Pages `/phono44/`）的 URL。
 */
export function resolveAssetUrl(path: string, baseOverride?: string): string {
  if (!path || /^(https?:|blob:|data:)/i.test(path)) return path;
  const rawBase =
    baseOverride ??
    (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : '/');
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  if (base !== '/' && path.startsWith(base)) {
    return path;
  }
  return `${base}${path.replace(/^\/+/, '')}`;
}

/**
 * Phono44 多口音（US GA / UK RP）音频与交互声学引擎
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer | null>();
  private activeSource: AudioBufferSourceNode | null = null;
  private playSeq = 0;
  private sfxEnabled = true;
  private accent: Accent = 'us';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setAccent(accent: Accent): void {
    this.accent = accent;
  }

  getAccent(): Accent {
    return this.accent;
  }

  setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  getSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  private async loadBuffer(url: string): Promise<AudioBuffer | null> {
    const resolvedUrl = resolveAssetUrl(url);
    if (this.bufferCache.has(resolvedUrl)) {
      return this.bufferCache.get(resolvedUrl) ?? null;
    }
    const ctx = this.ensureContext();
    if (!ctx) return null;
    try {
      const res = await fetch(resolvedUrl);
      if (!res.ok) {
        this.bufferCache.set(resolvedUrl, null);
        return null;
      }
      const arr = await res.arrayBuffer();
      const buf = await ctx.decodeAudioData(arr);
      this.bufferCache.set(resolvedUrl, buf);
      return buf;
    } catch {
      this.bufferCache.set(resolvedUrl, null);
      return null;
    }
  }

  async getAudioDuration(url: string): Promise<number | undefined> {
    const buf = await this.loadBuffer(url);
    return buf ? buf.duration : undefined;
  }

  private stopActive(): void {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
      } catch {
        // already stopped
      }
      this.activeSource = null;
    }
  }

  private async playBuffer(
    url: string,
    playbackRate = 1.0,
    interrupt = true,
  ): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const seq = interrupt ? ++this.playSeq : this.playSeq;
    const buf = await this.loadBuffer(url);
    if (!buf) return false;
    if (interrupt && seq !== this.playSeq) return true;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // ignore autoplay policy error
      }
    }
    if (interrupt && seq !== this.playSeq) return true;

    if (interrupt) this.stopActive();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = playbackRate;
    const gain = ctx.createGain();
    gain.gain.value = 0.95;
    src.connect(gain);
    gain.connect(ctx.destination);
    if (interrupt) this.activeSource = src;
    src.start();
    return true;
  }

  /** 播放指定 URL 音频（用于语流短语、微故事整句等） */
  async playAudioUrl(
    url: string,
    rate = 1.0,
    fallbackText?: string,
    accentOverride?: Accent,
  ): Promise<void> {
    const ok = await this.playBuffer(url, rate, true);
    if (ok) return;
    if (fallbackText) {
      this.speakFallback(fallbackText, rate, accentOverride ?? this.accent);
    }
  }

  /** 播放单词（按当前 US/UK 口音路由，缺英音时优雅回退美音或浏览器朗读） */
  async playWord(
    word: string,
    rate = 1.0,
    accentOverride?: Accent,
  ): Promise<void> {
    const acc = accentOverride ?? this.accent;
    const slug = word.toLowerCase().replace(/[^a-z0-9]/g, '');
    const ok = await this.playBuffer(`/audio/${acc}/words/${slug}.mp3`, rate, true);
    if (ok) return;
    if (acc === 'uk') {
      const okUs = await this.playBuffer(`/audio/us/words/${slug}.mp3`, rate, true);
      if (okUs) return;
    }
    this.speakFallback(word, rate, acc);
  }

  /** 播放孤立单音素（支持 US/UK 切换） */
  async playPhoneme(
    phonemeId: string,
    rate = 1.0,
    interrupt = true,
    accentOverride?: Accent,
  ): Promise<void> {
    const acc = accentOverride ?? this.accent;
    const ok = await this.playBuffer(
      `/audio/${acc}/phonemes/${phonemeId}.mp3`,
      rate,
      interrupt,
    );
    if (ok) return;
    if (acc === 'uk') {
      const okUs = await this.playBuffer(
        `/audio/us/phonemes/${phonemeId}.mp3`,
        rate,
        interrupt,
      );
      if (okUs) return;
    }
    const phoneme = PHONEME_MAP[phonemeId];
    if (phoneme?.formants) {
      this.playFormantSynth(phoneme.formants, 0.24);
      return;
    }
    if (phoneme) {
      this.speakFallback(phoneme.anchorWord, rate, acc);
    }
  }

  /** 播放合法假词精准合成音 */
  async playNonsenseWord(id: string, fallbackWord: string, rate = 1.0): Promise<void> {
    const slug = id.toLowerCase().replace(/[^a-z0-9]/g, '');
    const ok = await this.playBuffer(`/audio/us/nonsense/${slug}.mp3`, rate, true);
    if (ok) return;
    this.speakFallback(fallbackWord, rate, 'us');
  }

  /** 按顺序平滑拼播一组音素（用于自由假词炼金合成台） */
  async playPhonemeSequence(phonemeIds: string[], stepMs = 210): Promise<void> {
    for (let i = 0; i < phonemeIds.length; i += 1) {
      const pid = phonemeIds[i];
      this.playSfx('pluck', i * 2);
      void this.playPhoneme(pid, 1.05, false);
      await new Promise((r) => setTimeout(r, stepMs));
    }
  }

  /** 连续播报两个对比词 */
  async playContrastPair(
    wordA: string,
    wordB: string,
    rate = 1.0,
    accentOverride?: Accent,
  ): Promise<void> {
    await this.playWord(wordA, rate, accentOverride);
    await new Promise((r) => setTimeout(r, rate < 1 ? 1050 : 780));
    await this.playWord(wordB, rate, accentOverride);
  }

  /** 连续播报同一单词的美音 vs 英音对比 */
  async playUsVsUkWord(word: string, rate = 1.0): Promise<void> {
    await this.playWord(word, rate, 'us');
    await new Promise((r) => setTimeout(r, rate < 1 ? 1050 : 800));
    await this.playWord(word, rate, 'uk');
  }

  private speakFallback(text: string, rate = 1.0, acc: Accent = 'us'): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const targetLang = acc === 'uk' ? 'en-GB' : 'en-US';
    const u = new SpeechSynthesisUtterance(text);
    u.lang = targetLang;
    u.rate = Math.max(0.6, Math.min(1.2, rate));
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find(
        (v) =>
          v.lang === targetLang &&
          (acc === 'uk' ? /Daniel|Martha|Google UK/i : /Samantha|Ava|Google US/i).test(
            v.name,
          ),
      ) || voices.find((v) => v.lang.startsWith(targetLang));
    if (preferred) u.voice = preferred;
    window.speechSynthesis.speak(u);
  }

  private playFormantSynth(formants: [number, number, number], duration = 0.22): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
    master.gain.exponentialRampToValueAtTime(0.001, now + duration);

    formants.forEach((freq, idx) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = idx === 0 ? 6 : 9;
      osc.connect(filter);
      filter.connect(master);
    });

    master.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSfx(type: 'pluck' | 'correct' | 'wrong' | 'light' | 'streak', pitchShift = 0): void {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'pluck') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const freq = 330 * Math.pow(2, pitchShift / 12);
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    if (type === 'correct' || type === 'streak') {
      const notes = type === 'streak' ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
      return;
    }

    if (type === 'light') {
      [440, 554.37, 659.25, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.07;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.38);
      });
      return;
    }

    if (type === 'wrong') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }
  }
}

export const soundEngine = new SoundEngine();
