import type {
  Accent,
  AzureSpeechConfig,
  PhonemeScoreResult,
  PronunciationAssessmentResult,
} from '../types/phonetics';

/**
 * 纯 TypeScript 16-bit Mono PCM WAV 编码器（零外部依赖）
 * 用于将浏览器录音精确转码为 Azure Pronunciation Assessment 要求的 16kHz PCM WAV。
 */
export function encodeFloat32ToWav(
  samples: Float32Array,
  sampleRate = 16000,
): Uint8Array {
  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      offset,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true,
    );
    offset += 2;
  }

  return new Uint8Array(buffer);
}

/** 将浏览器录制的 Blob (webm/mp4) 解码并重采样为 16kHz 单声道 WAV */
export async function transcodeBlobTo16kWav(blob: Blob): Promise<{
  wavBlob: Blob;
  samples: Float32Array;
  durationSec: number;
}> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const decodeCtx = new AudioCtx();
  try {
    const decoded = await decodeCtx.decodeAudioData(arrayBuffer);
    const targetRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offline = new OfflineAudioContext(1, frameCount, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    const samples = rendered.getChannelData(0);
    const wavBytes = encodeFloat32ToWav(samples, targetRate);
    const copy = new Uint8Array(wavBytes.byteLength);
    copy.set(wavBytes);
    const wavBlob = new Blob([copy.buffer], { type: 'audio/wav' });
    return { wavBlob, samples, durationSec: rendered.duration };
  } finally {
    await decodeCtx.close();
  }
}

/**
 * 浏览器本地物理声学分析（零后端、零误判）：
 * 计算有效发声时长、相对参考原声的时长比、有效浊音占比与高频过零率（摩擦音能量特征）。
 */
export function analyzeLocalAcoustics(
  samples: Float32Array,
  sampleRate = 16000,
  refDurationSec?: number,
): PronunciationAssessmentResult {
  const frameSize = Math.floor(sampleRate * 0.02); // 20ms frames
  let activeFrames = 0;
  let voicedFrames = 0;
  let highZcrFrames = 0;
  let firstActive = -1;
  let lastActive = -1;

  const totalFrames = Math.floor(samples.length / frameSize);
  for (let f = 0; f < totalFrames; f += 1) {
    const start = f * frameSize;
    let sumSq = 0;
    let zcr = 0;
    for (let i = 1; i < frameSize; i += 1) {
      const cur = samples[start + i];
      const prev = samples[start + i - 1];
      sumSq += cur * cur;
      if ((cur >= 0 && prev < 0) || (cur < 0 && prev >= 0)) zcr += 1;
    }
    const rms = Math.sqrt(sumSq / frameSize);
    const zcrRate = zcr / frameSize;
    if (rms > 0.015) {
      activeFrames += 1;
      if (firstActive === -1) firstActive = f;
      lastActive = f;
      if (zcrRate < 0.16) voicedFrames += 1;
      if (zcrRate >= 0.22) highZcrFrames += 1;
    }
  }

  const activeDurationSec =
    firstActive >= 0 && lastActive >= firstActive
      ? ((lastActive - firstActive + 1) * frameSize) / sampleRate
      : 0;
  const voicedRatio = activeFrames > 0 ? voicedFrames / activeFrames : 0;
  const highFreqEnergyRatio = activeFrames > 0 ? highZcrFrames / activeFrames : 0;

  let paceScore = 80;
  let paceHint = '录音有效音量清晰。';
  if (activeDurationSec < 0.12) {
    paceScore = 35;
    paceHint = '未检测到足够响亮的发声，请贴近麦克风重试。';
  } else if (refDurationSec && refDurationSec > 0) {
    const ratio = activeDurationSec / refDurationSec;
    const diff = Math.abs(1 - ratio);
    paceScore = Math.max(45, Math.min(98, Math.round(100 - diff * 55)));
    if (ratio > 1.38) {
      paceHint = `你的发声时长（${activeDurationSec.toFixed(2)}s）明显长于原声参考（${refDurationSec.toFixed(2)}s），注意短元音与词尾收音别拖尾。`;
    } else if (ratio < 0.68) {
      paceHint = `你的发声时长（${activeDurationSec.toFixed(2)}s）偏短于原声参考（${refDurationSec.toFixed(2)}s），长元音与双元音可以更饱满舒展。`;
    } else {
      paceHint = `节奏时长（${activeDurationSec.toFixed(2)}s）与原声参考（${refDurationSec.toFixed(2)}s）非常贴合！`;
    }
  }

  const completeness = activeDurationSec >= 0.18 ? 92 : 40;
  const overall = Math.round(paceScore * 0.6 + completeness * 0.4);

  return {
    provider: 'local-acoustics',
    overallScore: overall,
    accuracyScore: paceScore,
    fluencyScore: paceScore,
    completenessScore: completeness,
    phonemes: [],
    summary: `本地物理声学参考：${paceHint}`,
    acousticMetrics: {
      userDurationSec: Number(activeDurationSec.toFixed(2)),
      refDurationSec: refDurationSec ? Number(refDurationSec.toFixed(2)) : undefined,
      voicedRatio: Number((voicedRatio * 100).toFixed(0)),
      highFreqEnergyRatio: Number((highFreqEnergyRatio * 100).toFixed(0)),
    },
  };
}

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * 商用级音素打分：直连 Azure Speech Pronunciation Assessment REST API (BYOK)
 * 密钥仅保存在用户本地浏览器，直接请求 Azure 区域节点，不经过任何中间服务器。
 */
export async function assessWithAzure(
  wavBlob: Blob,
  referenceText: string,
  accent: Accent,
  config: AzureSpeechConfig,
): Promise<PronunciationAssessmentResult> {
  const region = config.region.trim();
  const key = config.subscriptionKey.trim();
  if (!region || !key) {
    throw new Error('请先填写 Azure Speech Region 与 Subscription Key');
  }

  const lang = accent === 'uk' ? 'en-GB' : 'en-US';
  const paParams = {
    ReferenceText: referenceText,
    GradingSystem: 'HundredMark',
    Granularity: 'Phoneme',
    Dimension: 'Comprehensive',
    PhonemeAlphabet: 'IPA',
    EnableMiscue: true,
  };

  const url = `https://${encodeURIComponent(region)}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=${lang}&format=detailed`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'audio/wav; codecs=audio/pcm; samplerate=16000',
      Accept: 'application/json',
      'Pronunciation-Assessment': toBase64Utf8(JSON.stringify(paParams)),
    },
    body: wavBlob,
  });

  if (!res.ok) {
    throw new Error(`Azure 接口返回 HTTP ${res.status}，请检查 Region 与 Key 是否有效`);
  }

  const json = (await res.json()) as {
    RecognitionStatus?: string;
    NBest?: Array<{
      PronScore?: number;
      AccuracyScore?: number;
      FluencyScore?: number;
      CompletenessScore?: number;
      PronunciationAssessment?: {
        PronScore?: number;
        AccuracyScore?: number;
        FluencyScore?: number;
        CompletenessScore?: number;
      };
      Words?: Array<{
        Word?: string;
        Phonemes?: Array<{
          Phoneme?: string;
          AccuracyScore?: number;
          PronunciationAssessment?: { AccuracyScore?: number };
        }>;
      }>;
    }>;
  };

  const best = json.NBest?.[0];
  if (!best) {
    throw new Error(`未识别到有效语音（状态：${json.RecognitionStatus ?? 'Unknown'}），请大声清晰再录一次`);
  }

  const pa = best.PronunciationAssessment ?? best;
  const phonemes: PhonemeScoreResult[] = [];
  for (const w of best.Words ?? []) {
    for (const ph of w.Phonemes ?? []) {
      const score = ph.PronunciationAssessment?.AccuracyScore ?? ph.AccuracyScore ?? 0;
      if (ph.Phoneme) {
        phonemes.push({
          phoneme: `/${ph.Phoneme}/`,
          accuracyScore: Math.round(score),
        });
      }
    }
  }

  const overall = Math.round(pa.PronScore ?? pa.AccuracyScore ?? 0);
  const weak = phonemes.filter((p) => p.accuracyScore < 75);
  const summary =
    weak.length === 0
      ? 'Azure 音素级评估：全部目标音素均达高准确度！'
      : `Azure 音素级定位：建议重点打磨 ${weak
          .map((w) => `${w.phoneme} (${w.accuracyScore}分)`)
          .join('、')}`;

  return {
    provider: 'azure',
    overallScore: overall,
    accuracyScore: Math.round(pa.AccuracyScore ?? overall),
    fluencyScore: Math.round(pa.FluencyScore ?? overall),
    completenessScore: Math.round(pa.CompletenessScore ?? overall),
    phonemes,
    summary,
  };
}
