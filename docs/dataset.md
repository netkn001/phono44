# Phono44 开放数据集说明

Phono44 不仅是一款交互式语音学习应用，还提供一套结构化、经过自动化无损校验的英语（美音 GA + 英音 RP 对照）**音素 × 自然拼读 × 真实语流数据集**，位于仓库的 `data/` 目录，随项目统一基于 [MIT License](../LICENSE) 开源。

## 数据清单

| 文件 | 数量 | 核心字段 |
| :--- | :---: | :--- |
| `data/phonemes-us.json` | **44** 音素 | `id`, `ipa`, `accent`, `world`, `vowelCoord / consonantCoord`, `pose`（参数化口腔姿态）, `graphemes`, `cnTrap` |
| `data/rules-us.json` | **108** 规则 | `id`, `phonemeId`, `grapheme`, `world`, `category`, `frequency`, `summary`, `examples` |
| `data/words-us.json` | **132** 词条 | `word`, `ipa`, `syllables`, `syllableTypes`, `stress`, `segments`（无损 `grapheme ↔ phonemeId` 对齐）, `usFeature` |
| `data/minimal-pairs-us.json` | **16** 组 / **64** 对 | `phonemeA`, `phonemeB`, `wordA/B`, `ipaA/B`, `cnWhyHard`, `hint` |
| `data/nonsense-words-us.json` | **30** 假词 | `word`, `ipa`, `applePhon`, `segments`, `distractorIpas`, `decodeExplain` |
| `data/accent-diffs-uk.json` | **10** 音素规则 + **42** 词级对照 | `phonemeOverrides`（英美音系差异规则）, `wordIpaMap`（常见词英音 RP 对照） |
| `data/connected-speech-us.json` | **24** 组短语 | `phrase`, `category`（连读/弱读/失爆/加音）, `slowIpa`, `fastIpa`, `tokens`, `links`, `explain` |
| `data/stories-bilingual.json` | **6** 篇 / **24** 句 | `title`, `targetPhonemes`, `sentences`（美/英双腔音频路径、重点词 X-Ray 标注与中文翻译） |
| `data/MANIFEST.json` | 1 份 | 版本、统计量与协议元数据 |

## 校验保证

每次运行 `pnpm build:dataset` 与 `pnpm test` 都会强制校验：
1. 精确包含 **20 个美音元音/R控 + 24 个辅音 = 44 个教学音素**；
2. 44 个音素在 `words-us.json` 中 **100% 全覆盖**；
3. 每个词条的 `segments` 拼接结果 100% 等于原词 `word`（无丢字母、静音字母显式标注 `phonemeId: null`）；
4. 每个词条的 `syllables` 拼接结果 100% 等于原词 `word`；
5. UK 音素差异、World 7 真实语流与可解码微故事引用完整性校验全部通过；
6. 全部 **564** 份美/英双腔离线 MP3 音频均存在且非空（`public/audio/{us,uk}/`）。

## 快速使用示例（Python）

```python
import json
from pathlib import Path

words = json.loads(Path("data/words-us.json").read_text(encoding="utf-8"))
schwa_words = [
    w["word"] for w in words
    if any(seg.get("isSchwa") for seg in w["segments"])
]
print("含 Schwa 弱读的精选词：", schwa_words)
```

## 音频生成与升级管线

仓库已内置全部 **564** 份开箱即用的离线美/英双腔 MP3（位于 `public/audio/{us,uk}/`）。如需重新生成或扩展音频：
- **默认增量合成**：运行 `pnpm gen:audio`（仅 macOS，使用系统 `Samantha` 美音与 `Daniel` 英音 + Apple PHON + `ffmpeg`，3 并发安全调度）；
- **Piper 无拖音纯音素精修**：可使用 [scripts/synth-phonemes-piper.py](../scripts/synth-phonemes-piper.py)，通过 **Piper TTS 音素直输模式**将 44 个孤立辅音时长进一步压缩到 0.03–0.15 秒无拖音干声。
