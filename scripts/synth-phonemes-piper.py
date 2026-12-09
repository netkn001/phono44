#!/usr/bin/env python3
"""
Phono44 · Piper TTS 无拖音纯单音素干声合成管线（可选升级管线）
------------------------------------------------------------
为什么使用 Piper 音素直输？
公开真人单音标录音往往把辅音念成「辅音 + /ə/」拖音（1.4~2s），
而 Piper 允许通过 [[ IPA ]] 语法只向声学模型喂入单个音素符号，
将清/浊辅音时长压缩回 0.03~0.15s，使拼读 /k/-/æ/-/t/ 更贴近自然语速。

用法：
  pip install piper-tts
  # 下载美音模型 en_US-amy-medium.onnx(.json) 至 .models/
  python3 scripts/synth-phonemes-piper.py --model .models/en_US-amy-medium.onnx
"""
import argparse
import subprocess
from pathlib import Path

# GA 44 教学音素 -> Piper / eSpeak IPA 直输映射
GA_PIPER_IPA = {
    "iy": "iː", "ih": "ɪ", "eh": "ɛ", "ae": "æ", "uw": "uː", "uh": "ʊ",
    "aa": "ɑː", "ao": "ɔː", "ah": "ʌ", "schwa": "ə",
    "ey": "eɪ", "ay": "aɪ", "oy": "ɔɪ", "ow": "oʊ", "aw": "aʊ",
    "er": "ɜːɹ", "axr": "ɚ", "ar": "ɑɹ", "or": "ɔɹ", "air": "ɛɹ",
    "p": "p", "b": "b", "t": "t", "d": "d", "k": "k", "g": "ɡ",
    "f": "f", "v": "v", "th_unvoiced": "θ", "th_voiced": "ð",
    "s": "s", "z": "z", "sh": "ʃ", "zh": "ʒ", "h": "h",
    "ch": "tʃ", "jh": "dʒ", "m": "m", "n": "n", "ng": "ŋ",
    "l": "l", "r": "ɹ", "w": "w", "y": "j",
}


def main():
    parser = argparse.ArgumentParser(description="Synthesize schwa-free GA 44 phonemes with Piper TTS")
    parser.add_argument("--model", required=True, help="Path to Piper en_US .onnx voice model")
    parser.add_argument("--out", default="public/audio/us/phonemes", help="Output MP3 directory")
    args = parser.parse_args()

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    for pid, ipa in GA_PIPER_IPA.items():
        wav_path = out_dir / f"{pid}.wav"
        mp3_path = out_dir / f"{pid}.mp3"
        # Piper --raw-phonemes / [[ ipa ]] 输入
        proc = subprocess.run(
            ["piper", "--model", args.model, "--output_file", str(wav_path)],
            input=f"[[ {ipa} ]]\n".encode("utf-8"),
            check=True,
        )
        _ = proc
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error", "-i", str(wav_path),
                "-af", "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_threshold=-45dB,loudnorm=I=-16:TP=-1.5",
                "-ar", "24000", "-ac", "1", "-b:a", "64k", str(mp3_path),
            ],
            check=True,
        )
        wav_path.unlink(missing_ok=True)
        print(f"✓ {pid} ({ipa}) -> {mp3_path}")


if __name__ == "__main__":
    main()
