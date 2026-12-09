#!/usr/bin/env python3
"""
Phono44 · Piper Neural TTS 全量离线音频合成管线（US GA + UK RP）
------------------------------------------------------------
解决 macOS `say` 在现代语音（Samantha / Daniel）下无法解析 `[[inpt PHON]]`
（会直接逐字朗读 "inpt phon ... inpt text"）以及 ffmpeg `stop_periods=1`
误截断句中停顿的问题。

特性：
1. 美音 US GA 使用 `en_US-amy-medium`（en-us），英音 UK RP 使用 `en_GB-cori-medium`（en-gb-x-rp）
2. 单音素、假词与同形异音词通过 Piper 原生 `[[ IPA ]]` 直输声学模型，发音精准且无拖音
3. 真实语流慢读（slow）逐词独立合成并插入清晰 180ms 静音间隔，真正呈现孤立词典读音
4. 静音裁剪采用首尾双向裁剪（start + areverse start areverse），永不截断句中逗号停顿

用法：
  # 推荐通过 pnpm gen:audio 自动导出清单并调用：
  pnpm gen:audio --force
  # 或直接调用：
  uv run --with piper-tts python3 scripts/synth-phonemes-piper.py --manifest /tmp/manifest.json --force
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from piper_tts import PiperVoice, SynthesisConfig
from piper_tts.download_voices import download_voice

DEFAULT_VOICE_DIR = Path.home() / ".cache" / "piper-voices"
VOICE_MODELS = {
    "us": "en_US-amy-medium",
    "uk": "en_GB-cori-medium",
}

# 独立运行模式（不传 --manifest 时）的 44 音素表
US_PHONEME_IPA = {
    "iy": "ˈiː", "ih": "ˈɪ", "eh": "ˈɛ", "ae": "ˈæ", "uw": "ˈuː", "uh": "ˈʊ",
    "aa": "ˈɑː", "ao": "ˈɔː", "ah": "ˈʌ", "schwa": "ə",
    "ey": "ˈeɪ", "ay": "ˈaɪ", "oy": "ˈɔɪ", "ow": "ˈoʊ", "aw": "ˈaʊ",
    "er": "ˈɜː", "axr": "ɚ", "ar": "ˈɑːɹ", "or": "ˈɔːɹ", "air": "ˈɛɹ",
    "p": "p", "b": "b", "t": "t", "d": "d", "k": "k", "g": "ɡ",
    "f": "f", "v": "v", "th_unvoiced": "θ", "th_voiced": "ð",
    "s": "s", "z": "z", "sh": "ʃ", "zh": "ʒ", "h": "h",
    "ch": "tʃ", "jh": "dʒ", "m": "m", "n": "n", "ng": "ŋ",
    "l": "l", "r": "ɹ", "w": "w", "y": "j",
}

UK_PHONEME_IPA = {
    **US_PHONEME_IPA,
    "aa": "ˈɒ",
    "ow": "ˈəʊ",
    "er": "ˈɜː",
    "axr": "ɐ",
    "ar": "ˈɑː",
    "or": "ˈɔː",
    "air": "ˈeə",
}

# ---------------------------------------------------------------------------
# 单音素精细化合成策略（解决 Piper VITS 在孤立单音素输入下的三大声学缺陷）：
# 1. vowel_nucleus：从暗 /l/ 或闭音节载体词提取稳态浊音核，消除 /uː/、/ʊ/ 的句首腭化前移（"ew / 优"）
#    以及英音 /ɪ/ 拉长后偏紧的问题。
# 2. onset_voiceless / coda_voiceless / coda_nasal：从完整音节中零元音提取纯清塞音爆破、
#    纯清擦音气流、纯持续鼻音，杜绝英音单辅音坍缩为 60ms 杂音及美音 /ŋ/ 误读为 "i" 等问题。
# 3. medial_zh：英音词首极少出现 /ʒ/，从 "measure" ([[ mˈɛʒɐ. ]]) 提取地道浊擦音节。
# 4. direct：英音短元音/双元音补句末标点 "." 防止时长预测器截断；浊塞音/浊擦音/滑音配轻中性
#    央元音释放（[[ Cə. ]]），符合 BBC/牛津 44 音标教学范式。
# ---------------------------------------------------------------------------
PHONEME_RECIPES: dict[tuple[str, str], dict] = {
    # --- 元音修复（US/UK uw, uh + UK 短元音/双元音）---
    ("us", "uw"):    {"mode": "vowel_nucleus", "text": "[[ fˈuːl ]]",  "length_scale": 2.15, "start_frac": 0.16, "end_frac": 0.62},
    ("us", "uh"):    {"mode": "vowel_nucleus", "text": "[[ wˈʊlf ]]",  "length_scale": 2.25, "start_frac": 0.38, "end_frac": 0.68},
    ("uk", "uw"):    {"mode": "vowel_nucleus", "text": "[[ pˈuːl ]]",  "length_scale": 2.35, "start_frac": 0.16, "end_frac": 0.62},
    ("uk", "uh"):    {"mode": "vowel_nucleus", "text": "[[ bˈʊk ]]",   "length_scale": 2.05, "start_frac": 0.16, "end_frac": 0.84},
    ("uk", "ih"):    {"mode": "vowel_nucleus", "text": "[[ bˈɪt. ]]",  "length_scale": 2.25, "start_frac": 0.16, "end_frac": 0.80, "low_thresh": 0.0, "zcr_max": 0.20},
    ("uk", "ey"):    {"mode": "direct", "text": "[[ ˈeɪ. ]]", "length_scale": 1.25},
    ("uk", "oy"):    {"mode": "direct", "text": "[[ ˈɔɪ. ]]", "length_scale": 1.25},
    ("uk", "eh"):    {"mode": "direct", "text": "[[ ˈɛ. ]]",  "length_scale": 1.25},
    ("uk", "ae"):    {"mode": "direct", "text": "[[ ˈæ. ]]",  "length_scale": 1.25},
    ("uk", "ah"):    {"mode": "direct", "text": "[[ ˈʌ. ]]",  "length_scale": 1.20},
    ("uk", "schwa"): {"mode": "direct", "text": "[[ ə. ]]",   "length_scale": 1.35},
    ("uk", "axr"):   {"mode": "direct", "text": "[[ ɐ. ]]",   "length_scale": 1.30},
    # --- 纯清辅音（词首无元音提取：爆破/气流）---
    ("us", "p"):           {"mode": "onset_voiceless", "text": "[[ pˈɑː. ]]",  "length_scale": 1.65, "fade_in": 0.004, "fade_out": 0.015},
    ("us", "t"):           {"mode": "onset_voiceless", "text": "[[ tˈɑː. ]]",  "length_scale": 1.65, "fade_in": 0.004, "fade_out": 0.015},
    ("us", "k"):           {"mode": "onset_voiceless", "text": "[[ kˈɑː. ]]",  "length_scale": 1.65, "fade_in": 0.004, "fade_out": 0.015},
    ("us", "h"):           {"mode": "onset_voiceless", "text": "[[ hˈɑː. ]]",  "length_scale": 1.85, "fade_in": 0.008, "fade_out": 0.018},
    ("us", "ch"):          {"mode": "onset_voiceless", "text": "[[ tʃˈɑː. ]]", "length_scale": 1.65, "fade_in": 0.004, "fade_out": 0.015},
    ("us", "f"):           {"mode": "onset_voiceless", "text": "[[ fˈɑː. ]]",  "length_scale": 2.00, "fade_in": 0.012, "fade_out": 0.020},
    ("us", "th_unvoiced"): {"mode": "onset_voiceless", "text": "[[ θˈɑː. ]]",  "length_scale": 2.20, "fade_in": 0.012, "fade_out": 0.020},
    ("us", "s"):           {"mode": "onset_voiceless", "text": "[[ sˈɑː. ]]",  "length_scale": 1.80, "fade_in": 0.012, "fade_out": 0.020},
    ("us", "sh"):          {"mode": "onset_voiceless", "text": "[[ ʃˈɑː. ]]",  "length_scale": 1.80, "fade_in": 0.012, "fade_out": 0.020},
    ("uk", "p"):           {"mode": "onset_voiceless", "text": "[[ pˈɑː. ]]",  "length_scale": 1.75, "fade_in": 0.004, "fade_out": 0.015},
    ("uk", "t"):           {"mode": "onset_voiceless", "text": "[[ tˈɑː. ]]",  "length_scale": 1.75, "fade_in": 0.004, "fade_out": 0.015},
    ("uk", "k"):           {"mode": "onset_voiceless", "text": "[[ kˈɑː. ]]",  "length_scale": 1.75, "fade_in": 0.004, "fade_out": 0.015},
    ("uk", "h"):           {"mode": "onset_voiceless", "text": "[[ hˈɑː. ]]",  "length_scale": 2.40, "fade_in": 0.008, "fade_out": 0.018},
    ("uk", "ch"):          {"mode": "onset_voiceless", "text": "[[ tʃˈɑː. ]]", "length_scale": 1.75, "fade_in": 0.004, "fade_out": 0.015},
    ("uk", "f"):           {"mode": "onset_voiceless", "text": "[[ fˈɑː. ]]",  "length_scale": 2.20, "fade_in": 0.012, "fade_out": 0.020},
    ("uk", "th_unvoiced"): {"mode": "coda_voiceless",  "text": "[[ bˈɑːθ. ]]", "length_scale": 2.00, "fade_in": 0.015, "fade_out": 0.025},
    ("uk", "s"):           {"mode": "onset_voiceless", "text": "[[ sˈɑː. ]]",  "length_scale": 2.00, "fade_in": 0.012, "fade_out": 0.020},
    ("uk", "sh"):          {"mode": "onset_voiceless", "text": "[[ ʃˈɑː. ]]",  "length_scale": 2.00, "fade_in": 0.012, "fade_out": 0.020},
    # --- 纯持续鼻音（词尾零元音提取）---
    ("us", "m"):  {"mode": "coda_nasal", "text": "[[ ˈɑːm. ]]", "length_scale": 1.75},
    ("us", "n"):  {"mode": "coda_nasal", "text": "[[ ˈɑːn. ]]", "length_scale": 1.75},
    ("us", "ng"): {"mode": "coda_nasal", "text": "[[ ˈɑːŋ. ]]", "length_scale": 1.85},
    ("uk", "m"):  {"mode": "coda_nasal", "text": "[[ ˈɑːm. ]]", "length_scale": 1.75},
    ("uk", "n"):  {"mode": "coda_nasal", "text": "[[ ˈɑːn. ]]", "length_scale": 1.75},
    ("uk", "ng"): {"mode": "coda_nasal", "text": "[[ ˈɑːŋ. ]]", "length_scale": 1.85},
    # --- 浊塞音 / 浊擦音 / 浊破擦 / 边音 / 卷舌 / 半元音（轻中性央元音释放）---
    ("us", "b"):         {"mode": "direct", "text": "[[ bə. ]]",  "length_scale": 0.95},
    ("us", "d"):         {"mode": "direct", "text": "[[ də. ]]",  "length_scale": 0.95},
    ("us", "g"):         {"mode": "direct", "text": "[[ ɡə. ]]",  "length_scale": 0.95},
    ("us", "v"):         {"mode": "direct", "text": "[[ və. ]]",  "length_scale": 0.95},
    ("us", "th_voiced"): {"mode": "direct", "text": "[[ ðə. ]]",  "length_scale": 0.95},
    ("us", "z"):         {"mode": "direct", "text": "[[ zə. ]]",  "length_scale": 0.95},
    ("us", "zh"):        {"mode": "direct", "text": "[[ ʒə. ]]",  "length_scale": 0.95},
    ("us", "jh"):        {"mode": "direct", "text": "[[ dʒə. ]]", "length_scale": 0.95},
    ("us", "l"):         {"mode": "direct", "text": "[[ lə. ]]",  "length_scale": 0.95},
    ("us", "r"):         {"mode": "direct", "text": "[[ ɹə. ]]",  "length_scale": 0.95},
    ("us", "w"):         {"mode": "direct", "text": "[[ wə. ]]",  "length_scale": 0.95},
    ("us", "y"):         {"mode": "direct", "text": "[[ jə. ]]",  "length_scale": 0.95},
    ("uk", "b"):         {"mode": "direct", "text": "[[ bə. ]]",  "length_scale": 1.00},
    ("uk", "d"):         {"mode": "direct", "text": "[[ də. ]]",  "length_scale": 1.00},
    ("uk", "g"):         {"mode": "direct", "text": "[[ ɡə. ]]",  "length_scale": 1.05},
    ("uk", "v"):         {"mode": "direct", "text": "[[ və. ]]",  "length_scale": 1.00},
    ("uk", "th_voiced"): {"mode": "direct", "text": "[[ ðə. ]]",  "length_scale": 1.00},
    ("uk", "z"):         {"mode": "direct", "text": "[[ zə. ]]",  "length_scale": 1.00},
    ("uk", "zh"):        {"mode": "medial_zh", "text": "[[ mˈɛʒɐ. ]]", "length_scale": 1.35},
    ("uk", "jh"):        {"mode": "direct", "text": "[[ dʒə. ]]", "length_scale": 1.00},
    ("uk", "l"):         {"mode": "direct", "text": "[[ lə. ]]",  "length_scale": 1.00},
    ("uk", "r"):         {"mode": "direct", "text": "[[ ɹə. ]]",  "length_scale": 1.00},
    ("uk", "w"):         {"mode": "direct", "text": "[[ wə. ]]",  "length_scale": 1.00},
    ("uk", "y"):         {"mode": "direct", "text": "[[ jə. ]]",  "length_scale": 1.00},
}


def ensure_voice(voice_name: str, voice_dir: Path) -> Path:
    voice_dir.mkdir(parents=True, exist_ok=True)
    onnx_path = voice_dir / f"{voice_name}.onnx"
    json_path = voice_dir / f"{voice_name}.onnx.json"
    if not (onnx_path.exists() and json_path.exists()):
        print(f"Downloading Piper voice model: {voice_name} -> {voice_dir}", flush=True)
        download_voice(voice_name, voice_dir)
    return onnx_path


def synth_wav(
    voice: PiperVoice,
    text: str,
    wav_path: Path,
    length_scale: float = 1.0,
    noise_scale: float = 0.5,
    noise_w_scale: float = 0.6,
) -> None:
    cfg = SynthesisConfig(
        length_scale=length_scale,
        noise_scale=noise_scale,
        noise_w_scale=noise_w_scale,
    )
    with wave.open(str(wav_path), "wb") as wf:
        voice.synthesize_wav(text, wf, syn_config=cfg)


def _synth_float(
    voice: PiperVoice,
    text: str,
    length_scale: float,
    noise_scale: float = 0.30,
    noise_w_scale: float = 0.10,
) -> tuple[int, np.ndarray]:
    cfg = SynthesisConfig(
        length_scale=length_scale,
        noise_scale=noise_scale,
        noise_w_scale=noise_w_scale,
    )
    chunks = list(voice.synthesize(text, syn_config=cfg))
    sr = chunks[0].sample_rate
    audio = np.concatenate([c.audio_float_array for c in chunks]).astype(np.float32)
    return sr, audio


def _frame_features(sr: int, audio: np.ndarray) -> tuple[int, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    hop = int(sr * 0.005)
    win = int(sr * 0.020)
    n_frames = max(1, (len(audio) - win) // hop + 1)
    rms = np.zeros(n_frames, dtype=np.float64)
    zcr = np.zeros(n_frames, dtype=np.float64)
    low = np.zeros(n_frames, dtype=np.float64)
    mid = np.zeros(n_frames, dtype=np.float64)
    high = np.zeros(n_frames, dtype=np.float64)
    hann = np.hanning(win)
    freqs = np.fft.rfftfreq(win, 1.0 / sr)
    m_low = freqs < 700.0
    m_mid = (freqs >= 700.0) & (freqs < 2500.0)
    m_high = freqs >= 2500.0
    for i in range(n_frames):
        frame = audio[i * hop : i * hop + win]
        rms[i] = np.sqrt(np.mean(frame * frame) + 1e-12)
        zcr[i] = np.mean(np.abs(np.diff(np.signbit(frame))))
        p = np.abs(np.fft.rfft(frame * hann)) ** 2
        tot = np.sum(p) + 1e-12
        low[i] = np.sum(p[m_low]) / tot
        mid[i] = np.sum(p[m_mid]) / tot
        high[i] = np.sum(p[m_high]) / tot
    return hop, rms, zcr, low, mid, high


def _write_faded_wav(
    sr: int,
    seg: np.ndarray,
    wav_path: Path,
    fade_in: float = 0.015,
    fade_out: float = 0.025,
    normalize_peak: bool = True,
) -> None:
    seg = seg.astype(np.float32, copy=True)
    if normalize_peak and len(seg) > 0:
        peak = float(np.max(np.abs(seg)))
        if peak > 1e-6:
            seg *= 0.85 / peak
    fi = min(int(fade_in * sr), len(seg) // 4)
    fo = min(int(fade_out * sr), len(seg) // 3)
    if fi > 1:
        seg[:fi] *= (0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, fi)))).astype(np.float32)
    if fo > 1:
        seg[-fo:] *= (0.5 * (1.0 + np.cos(np.linspace(0.0, np.pi, fo)))).astype(np.float32)
    pcm = np.clip(seg * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def synth_carrier_vowel_wav(voice: PiperVoice, spec: dict, wav_path: Path) -> None:
    """从载体词中提取最长连续浊音元音稳态核，并施加余弦淡入淡出。"""
    sr, audio = _synth_float(voice, spec["text"], spec["length_scale"])
    hop = int(sr * 0.005)
    win = int(sr * 0.025)
    n_frames = max(0, (len(audio) - win) // hop + 1)
    rms = np.zeros(n_frames, dtype=np.float64)
    zcr = np.zeros(n_frames, dtype=np.float64)
    low_ratio = np.zeros(n_frames, dtype=np.float64)
    hann = np.hanning(win)
    freqs = np.fft.rfftfreq(win, 1.0 / sr)
    low_mask = freqs < 1200.0

    for i in range(n_frames):
        frame = audio[i * hop : i * hop + win]
        rms[i] = np.sqrt(np.mean(frame * frame) + 1e-12)
        zcr[i] = np.mean(np.abs(np.diff(np.signbit(frame))))
        spec_pow = np.abs(np.fft.rfft(frame * hann)) ** 2
        low_ratio[i] = np.sum(spec_pow[low_mask]) / (np.sum(spec_pow) + 1e-12)

    peak = float(np.max(rms)) if n_frames else 1e-12
    low_thresh = spec.get("low_thresh", 0.70)
    zcr_max = spec.get("zcr_max", 0.14)
    voiced = (rms > peak * 0.25) & (zcr < zcr_max) & (low_ratio >= low_thresh)

    best_s = best_e = 0
    cur_s: int | None = None
    for i, is_v in enumerate(voiced):
        if is_v and cur_s is None:
            cur_s = i
        elif not is_v and cur_s is not None:
            if i - cur_s > best_e - best_s:
                best_s, best_e = cur_s, i
            cur_s = None
    if cur_s is not None and n_frames - cur_s > best_e - best_s:
        best_s, best_e = cur_s, n_frames

    if best_e <= best_s:
        raise RuntimeError(f"Failed to locate voiced vowel nucleus for carrier {spec['text']}")

    vs = best_s * 0.005
    ve = best_e * 0.005 + 0.020
    t0 = vs + spec["start_frac"] * (ve - vs)
    t1 = vs + spec["end_frac"] * (ve - vs)
    seg = audio[max(0, int(t0 * sr)) : min(len(audio), int(t1 * sr))]
    _write_faded_wav(sr, seg, wav_path, fade_in=0.025, fade_out=0.040, normalize_peak=True)


def synth_onset_voiceless_wav(voice: PiperVoice, spec: dict, wav_path: Path) -> None:
    """从 [[ Cˈɑː. ]] 词首提取纯清辅音（紧贴元音浊音起点前切断，零元音泄漏）。"""
    sr, audio = _synth_float(voice, spec["text"], spec["length_scale"])
    hop, rms, zcr, low, mid, _ = _frame_features(sr, audio)
    peak = float(np.max(rms))
    vowel = (rms > peak * 0.30) & ((low + mid) > 0.82) & (zcr < 0.18)
    v_idx = np.where(vowel)[0]
    v_start = int(v_idx[0]) if len(v_idx) else len(rms) // 2
    pre = np.where(rms[:v_start] > peak * 0.015)[0]
    c_start = max(0, int(pre[0]) - 1) if len(pre) else max(0, v_start - 15)
    c_end = max(c_start + 6, v_start - 2)
    seg = audio[c_start * hop : c_end * hop]
    _write_faded_wav(
        sr, seg, wav_path,
        fade_in=spec.get("fade_in", 0.008),
        fade_out=spec.get("fade_out", 0.018),
        normalize_peak=True,
    )


def synth_coda_voiceless_wav(voice: PiperVoice, spec: dict, wav_path: Path) -> None:
    """从 [[ bˈɑːθ. ]] 词尾提取严格去元音后的纯清擦音气流。"""
    sr, audio = _synth_float(voice, spec["text"], spec["length_scale"])
    hop, rms, zcr, low, mid, _ = _frame_features(sr, audio)
    peak = float(np.max(rms))
    v_idx = np.where((rms > peak * 0.25) & ((low + mid) > 0.80) & (zcr < 0.18))[0]
    v_end = int(v_idx[-1]) if len(v_idx) else len(rms) // 2
    fric = np.where((np.arange(len(rms)) > v_end + 3) & (rms > peak * 0.012) & (zcr > 0.20))[0]
    if len(fric) > 4:
        seg = audio[int(fric[0]) * hop : (int(fric[-1]) + 2) * hop]
    else:
        seg = audio[(v_end + 5) * hop :]
    _write_faded_wav(
        sr, seg, wav_path,
        fade_in=spec.get("fade_in", 0.015),
        fade_out=spec.get("fade_out", 0.025),
        normalize_peak=True,
    )


def synth_coda_nasal_wav(voice: PiperVoice, spec: dict, wav_path: Path) -> None:
    """从 [[ ˈɑːm. / ˈɑːn. / ˈɑːŋ. ]] 词尾提取纯持续鼻音共鸣（零元音）。"""
    sr, audio = _synth_float(voice, spec["text"], spec["length_scale"])
    hop, rms, _, low, mid, _ = _frame_features(sr, audio)
    peak = float(np.max(rms))
    v_idx = np.where((rms > peak * 0.35) & (mid > 0.40))[0]
    v_end = int(v_idx[-1]) if len(v_idx) else len(rms) // 2
    nasal = np.where((np.arange(len(rms)) > v_end + 2) & (rms > peak * 0.08) & (low > 0.65))[0]
    if len(nasal) >= 4:
        c_start, c_end = int(nasal[0]) + 1, int(nasal[-1]) + 2
    else:
        c_start = v_end + 4
        post = np.where(rms[c_start:] > peak * 0.05)[0]
        c_end = c_start + (int(post[-1]) + 2 if len(post) else 25)
    seg = audio[c_start * hop : c_end * hop]
    _write_faded_wav(sr, seg, wav_path, fade_in=0.020, fade_out=0.035, normalize_peak=True)


def synth_medial_zh_wav(voice: PiperVoice, spec: dict, wav_path: Path) -> None:
    """从英音 [[ mˈɛʒɐ. ]] 中提取地道的浊擦音节 /ʒɐ/。"""
    sr, audio = _synth_float(voice, spec["text"], spec["length_scale"])
    hop, rms, _, _, _, high = _frame_features(sr, audio)
    peak = float(np.max(rms))
    zh_idx = np.where((rms > peak * 0.06) & (high > 0.22))[0]
    if len(zh_idx):
        s_i = max(0, int(zh_idx[0]) - 2)
        post = np.where(rms[s_i:] > peak * 0.04)[0]
        e_i = s_i + (int(post[-1]) + 2 if len(post) else 30)
        seg = audio[s_i * hop : e_i * hop]
    else:
        seg = audio[len(audio) // 2 :]
    _write_faded_wav(sr, seg, wav_path, fade_in=0.010, fade_out=0.025, normalize_peak=True)


def synth_phoneme_wav(voice: PiperVoice, item: dict, wav_path: Path) -> None:
    phoneme_id = item.get("phonemeId") or Path(item["out"]).stem
    recipe = PHONEME_RECIPES.get((item["accent"], phoneme_id))
    if recipe is None:
        synth_wav(
            voice,
            item["text"],
            wav_path,
            length_scale=item.get("lengthScale", 1.08),
            noise_scale=0.35,
            noise_w_scale=0.4,
        )
        return

    mode = recipe["mode"]
    if mode == "vowel_nucleus":
        synth_carrier_vowel_wav(voice, recipe, wav_path)
    elif mode == "onset_voiceless":
        synth_onset_voiceless_wav(voice, recipe, wav_path)
    elif mode == "coda_voiceless":
        synth_coda_voiceless_wav(voice, recipe, wav_path)
    elif mode == "coda_nasal":
        synth_coda_nasal_wav(voice, recipe, wav_path)
    elif mode == "medial_zh":
        synth_medial_zh_wav(voice, recipe, wav_path)
    else:
        synth_wav(
            voice,
            recipe["text"],
            wav_path,
            length_scale=recipe.get("length_scale", 1.08),
            noise_scale=0.35,
            noise_w_scale=0.15,
        )


def trim_wav_bytes(wav_path: Path, threshold_db: int = -42) -> tuple[bytes, int, int, int]:
    """裁剪单段 WAV 首尾静音并返回 PCM 字节与参数，用于慢速逐词拼接。"""
    trimmed = wav_path.with_suffix(".trim.wav")
    af = (
        f"silenceremove=start_periods=1:start_threshold={threshold_db}dB,"
        f"areverse,silenceremove=start_periods=1:start_threshold={threshold_db}dB,areverse"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav_path), "-af", af, str(trimmed)],
        check=True,
    )
    with wave.open(str(trimmed), "rb") as wf:
        params = (wf.getnchannels(), wf.getsampwidth(), wf.getframerate())
        frames = wf.readframes(wf.getnframes())
    trimmed.unlink(missing_ok=True)
    return frames, params[0], params[1], params[2]


def encode_mp3(
    wav_path: Path,
    mp3_path: Path,
    threshold_db: int = -44,
    pad_dur: float = 0.025,
) -> None:
    """仅裁剪首尾静音（绝不使用 stop_periods=1 破坏句中停顿）并做响度归一化。"""
    mp3_path.parent.mkdir(parents=True, exist_ok=True)
    af = (
        f"silenceremove=start_periods=1:start_threshold={threshold_db}dB,"
        f"areverse,silenceremove=start_periods=1:start_threshold={threshold_db}dB,areverse,"
        f"apad=pad_dur={pad_dur},loudnorm=I=-16:TP=-1.5"
    )
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(wav_path),
            "-af", af,
            "-ar", "24000", "-ac", "1", "-b:a", "64k",
            str(mp3_path),
        ],
        check=True,
    )


def render_item(
    item: dict,
    voices: dict[str, PiperVoice],
    force: bool,
    tmp_dir: Path,
) -> bool:
    out_path = Path(item["out"])
    if not force and out_path.exists() and out_path.stat().st_size > 500:
        return False

    accent = item["accent"]
    kind = item["kind"]
    voice = voices[accent]
    tmp_wav = tmp_dir / f"{os.getpid()}_{abs(hash(str(out_path)))}_{kind}.wav"

    try:
        if kind == "phoneme":
            synth_phoneme_wav(voice, item, tmp_wav)
            encode_mp3(tmp_wav, out_path, threshold_db=-42, pad_dur=0.02)
        elif kind == "slow_tokens":
            # 逐词独立合成并拼接 180ms 清晰停顿，真实体现「孤立词典读音」
            tokens: list[str] = item["tokens"]
            pcm_parts: list[bytes] = []
            nch = sw = fr = 0
            for idx, tok in enumerate(tokens):
                tok_wav = tmp_dir / f"{tmp_wav.stem}_tok{idx}.wav"
                try:
                    synth_wav(voice, tok, tok_wav, length_scale=1.08, noise_scale=0.45, noise_w_scale=0.55)
                    frames, nch, sw, fr = trim_wav_bytes(tok_wav, threshold_db=-44)
                    pcm_parts.append(frames)
                finally:
                    tok_wav.unlink(missing_ok=True)
            gap_bytes = b"\x00" * (int(fr * 0.18) * nch * sw)
            joined = gap_bytes.join(pcm_parts)
            with wave.open(str(tmp_wav), "wb") as wf:
                wf.setnchannels(nch)
                wf.setsampwidth(sw)
                wf.setframerate(fr)
                wf.writeframes(joined)
            encode_mp3(tmp_wav, out_path, threshold_db=-46, pad_dur=0.03)
        elif kind == "fast_speech":
            synth_wav(
                voice,
                item["text"],
                tmp_wav,
                length_scale=item.get("lengthScale", 0.86),
                noise_scale=0.55,
                noise_w_scale=0.65,
            )
            encode_mp3(tmp_wav, out_path, threshold_db=-45, pad_dur=0.03)
        elif kind == "story":
            synth_wav(
                voice,
                item["text"],
                tmp_wav,
                length_scale=item.get("lengthScale", 1.0),
                noise_scale=0.55,
                noise_w_scale=0.65,
            )
            encode_mp3(tmp_wav, out_path, threshold_db=-46, pad_dur=0.04)
        else:
            # word / nonsense
            synth_wav(
                voice,
                item["text"],
                tmp_wav,
                length_scale=item.get("lengthScale", 1.02),
                noise_scale=0.45,
                noise_w_scale=0.55,
            )
            encode_mp3(tmp_wav, out_path, threshold_db=-44, pad_dur=0.025)
        return True
    finally:
        tmp_wav.unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Synthesize Phono44 audio assets with Piper Neural TTS")
    parser.add_argument("--manifest", help="Path to JSON task manifest generated by scripts/gen-audio.mjs")
    parser.add_argument("--voice-dir", default=str(DEFAULT_VOICE_DIR), help="Directory for Piper .onnx models")
    parser.add_argument("--force", action="store_true", help="Overwrite existing MP3 files")
    parser.add_argument("--only", help="Optional comma-separated kind filter (phoneme,word,nonsense,slow_tokens,fast_speech,story)")
    parser.add_argument("--accents", help="Optional comma-separated accent filter (us,uk)")
    parser.add_argument("--phonemes", help="Optional comma-separated phoneme IDs to synthesize (e.g. uw,uh)")
    parser.add_argument("--workers", type=int, default=4, help="Parallel ffmpeg encode workers")
    args = parser.parse_args()

    voice_dir = Path(args.voice_dir)

    if args.manifest:
        items = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    else:
        # 独立运行模式：仅重生成 44×2 单音素
        root = Path(__file__).resolve().parent.parent
        items = []
        for pid, ipa in US_PHONEME_IPA.items():
            items.append({
                "accent": "us",
                "kind": "phoneme",
                "phonemeId": pid,
                "text": f"[[ {ipa} ]]",
                "out": str(root / f"public/audio/us/phonemes/{pid}.mp3"),
            })
        for pid, ipa in UK_PHONEME_IPA.items():
            items.append({
                "accent": "uk",
                "kind": "phoneme",
                "phonemeId": pid,
                "text": f"[[ {ipa} ]]",
                "out": str(root / f"public/audio/uk/phonemes/{pid}.mp3"),
            })

    if args.only:
        allowed = {x.strip() for x in args.only.split(",") if x.strip()}
        items = [it for it in items if it["kind"] in allowed]

    if args.accents:
        allowed_acc = {x.strip() for x in args.accents.split(",") if x.strip()}
        items = [it for it in items if it["accent"] in allowed_acc]

    if args.phonemes:
        allowed_pids = {x.strip() for x in args.phonemes.split(",") if x.strip()}
        items = [
            it for it in items
            if it["kind"] == "phoneme" and (it.get("phonemeId") or Path(it["out"]).stem) in allowed_pids
        ]

    needed_accents = sorted({it["accent"] for it in items})
    voices: dict[str, PiperVoice] = {}
    for acc in needed_accents:
        onnx_path = ensure_voice(VOICE_MODELS[acc], voice_dir)
        voices[acc] = PiperVoice.load(str(onnx_path))

    generated = 0
    skipped = 0
    total = len(items)
    print(f"Piper synthesis targets: {total} (accents={needed_accents}, force={args.force})", flush=True)

    with tempfile.TemporaryDirectory(prefix="phono44-piper-") as td:
        tmp_dir = Path(td)
        # Piper ONNX + espeak 锁顺序合成 WAV，多线程并发 ffmpeg 编码不会争抢 espeak 状态
        # 为保证绝对线程安全且速度够快（全量 ~900 条仅需约 35s），采用分批处理：
        # 先主线程合成全部 WAV，再线程池并发 ffmpeg 转码！
        pending_encode: list[tuple[dict, Path]] = []

        for idx, item in enumerate(items, 1):
            out_path = Path(item["out"])
            if not args.force and out_path.exists() and out_path.stat().st_size > 500:
                skipped += 1
                continue

            accent = item["accent"]
            kind = item["kind"]
            voice = voices[accent]
            tmp_wav = tmp_dir / f"item_{idx:04d}.wav"

            if kind == "phoneme":
                synth_phoneme_wav(voice, item, tmp_wav)
                pending_encode.append((item, tmp_wav))
            elif kind == "slow_tokens":
                pcm_parts: list[bytes] = []
                nch = sw = fr = 0
                for t_idx, tok in enumerate(item["tokens"]):
                    tok_wav = tmp_dir / f"item_{idx:04d}_tok{t_idx}.wav"
                    synth_wav(voice, tok, tok_wav, length_scale=1.08, noise_scale=0.45, noise_w_scale=0.55)
                    frames, nch, sw, fr = trim_wav_bytes(tok_wav, threshold_db=-44)
                    tok_wav.unlink(missing_ok=True)
                    pcm_parts.append(frames)
                gap_bytes = b"\x00" * (int(fr * 0.18) * nch * sw)
                with wave.open(str(tmp_wav), "wb") as wf:
                    wf.setnchannels(nch)
                    wf.setsampwidth(sw)
                    wf.setframerate(fr)
                    wf.writeframes(gap_bytes.join(pcm_parts))
                pending_encode.append((item, tmp_wav))
            elif kind == "fast_speech":
                synth_wav(voice, item["text"], tmp_wav, length_scale=item.get("lengthScale", 0.86), noise_scale=0.55, noise_w_scale=0.65)
                pending_encode.append((item, tmp_wav))
            elif kind == "story":
                synth_wav(voice, item["text"], tmp_wav, length_scale=item.get("lengthScale", 1.0), noise_scale=0.55, noise_w_scale=0.65)
                pending_encode.append((item, tmp_wav))
            else:
                synth_wav(voice, item["text"], tmp_wav, length_scale=item.get("lengthScale", 1.02), noise_scale=0.45, noise_w_scale=0.55)
                pending_encode.append((item, tmp_wav))

        def _encode_one(pair: tuple[dict, Path]) -> None:
            it, wav_p = pair
            k = it["kind"]
            out_p = Path(it["out"])
            if k == "phoneme":
                encode_mp3(wav_p, out_p, threshold_db=-48, pad_dur=0.025)
            elif k == "slow_tokens":
                encode_mp3(wav_p, out_p, threshold_db=-52, pad_dur=0.03)
            elif k == "fast_speech":
                encode_mp3(wav_p, out_p, threshold_db=-52, pad_dur=0.03)
            elif k == "story":
                encode_mp3(wav_p, out_p, threshold_db=-52, pad_dur=0.04)
            else:
                encode_mp3(wav_p, out_p, threshold_db=-52, pad_dur=0.03)
            wav_p.unlink(missing_ok=True)

        with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
            list(pool.map(_encode_one, pending_encode))
        generated = len(pending_encode)

    print(f"Done! Generated {generated} new MP3s, skipped {skipped} existing MP3s.", flush=True)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
