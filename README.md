# Phono44 · 音素44

[![CI](https://github.com/netkn001/phono44/actions/workflows/ci.yml/badge.svg)](https://github.com/netkn001/phono44/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/netkn001/phono44/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/netkn001/phono44/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)

**用 44 个美语音素，重塑你的英语语音地基。**

🚀 **在线体验（Live Demo）**：[https://netkn001.github.io/phono44/](https://netkn001.github.io/phono44/)

一款面向成人与青少年的游戏化美音音标（IPA）与自然拼读（Phonics）交互式实验室——基于现代阅读科学 **Speech-to-Print（由音及形）**，把抽象的发音位置、拼读规则、多音节节奏与听辨训练，做成看得见、拨得动、练上头的本地优先开源 Web 应用。

> 本地优先 · 零登录离线 PWA · 深色星空 / 标准浅色 / Verdant Light 三主题 · MIT 开源 · 详见 [数据集说明](docs/dataset.md) 与 [发音评测架构](docs/pronunciation-engine.md)

---

## 为什么叫 Phono44？

- **`Phono`**：同时是 **Phon**eme（音素）、**Phon**etics（语音学）与 **Phon**ics（自然拼读）的共同词根。传统英语学习把“国际音标”和“自然拼读”割裂成两套互不连通的系统，而 **Phono44** 从声音本质出发，将两者融为一体：**以音素为骨架，以自然拼读规则为血肉**。
- **`44`**：对应美式英语（General American, GA）完整的 **44 个核心教学音素体系**（24 个辅音 + 20 个元音与 R 控元音）。与无止境的背单词不同，英语的底层语音是一个**有限、封闭、可通关的系统**——点亮这 44 把声音钥匙，就能真正建立「听得清、发得准、见词能读、听音能拼」的英语底层操作系统。

---

## 为什么要「重塑语音地基」？

很多中文母语学习者学了十年英语、背过几千单词，依然卡在“听不懂真实语流、开口带中式腔、遇到长词全靠蒙”。根源往往不是词汇量不够，而是**语音地基从一开始就是松动的**：

1. **耳朵盲（最小对立对混淆）**：听不出 `sheep / ship`（`/iː/ vs /ɪ/`）、`bad / bed`（`/æ/ vs /ɛ/`）、`think / sink`（`/θ/ vs /s/`）的差别——听不出，就不可能发得准。
2. **中式拖音与吞尾音**：习惯把清/浊辅音拖出 `/ə/`（把 `/p/ /b/` 念成 `/pə/ /bə/`），或词尾辅音直接吞掉/乱加元音。
3. **忽略英语节奏的灵魂——Schwa `/ə/`**：`/ə/` 是英语中出现频率最高的元音，却最常被念得字字饱满，导致口语生硬、听力脱节。
4. **音形分离与长词恐惧**：市面自然拼读应用偏低龄卡通，传统音标表又枯燥如辞典，缺一款为成人与青少年打造的精密声学训练场。

---

## 核心体验

| 模块 | 解决什么问题 | 核心互动亮点 |
| :--- | :--- | :--- |
| **今日 5 分钟旅程 & 60 秒耳朵摸底** | 新手打开即有清晰路径，不再迷失于工具海洋 | 8 组致命音对盲听生成 **8 轴声学薄弱雷达**，每日由 FSRS 动态编排三步微任务 + SVG 进度环 + 连续打卡 |
| **44 音素星图（Sound Map）** | 建立空间声学心智模型 | IPA 元音舌位梯形星图 + 辅音清/浊双子星矩阵 + **6 大进阶世界进度条** + **🇺🇸美音 GA / 🇬🇧英音 RP 实时切换** |
| **动态口腔剖面 & 双腔对比** | 看清舌头、嘴唇、声带与气流 | 参数化 SVG 矢状面口腔动画、双音同屏叠图对比 + **英美五大音系差异卡片与双腔连播** |
| **声波拼读台（Phonics Synth）** | 打通孤立音素到单词的 Blending 拼读 | 按住横向滑过 `Grapheme ↔ Phoneme` 积木逐音拼合连读，右侧口腔实时联动变形（覆盖全部 44 音素 / 132 词） |
| **最小对立对快打（Minimal Pair Duel）** | 专治中文学习者“耳朵盲” | **16 组 64 对**美音致命易混词，支持 `A/D` 或 `←/→` 极速抢答、Combo 连击与 `ts-fsrs` 智能加权复现 |
| **正字法声槽（Elkonin Sound Boxes）** | 打破死背字母，建立 Orthographic Mapping | 先盲听数出真实音素数（如 `knight` = 3 音非 6 字母），再将拼写砖块焊入对应声槽 |
| **音节手术刀 & Schwa 猎手** | 攻克多音节长词与强弱节奏 | 35 个多音节长词三步解剖：**落刀切音节 → 点亮主重音 → 抓出隐身 `/ə/` 与 `/ɚ/`**，标注美音 Flap T / Dark L |
| **假词炼金炉（Nonsense Lab）** | 检验真拼读解码力，拒绝“眼熟蒙对” | **30 个合法假词**解码挑战（Piper Neural IPA 精准合成）+ **字首×音核×字尾自由炼金合成台** |
| **World 7 · 真实语流实战** | 解决“听懂单词却听不懂句子” | **24 组**高频短语覆盖辅元连读、虚词弱读、失爆融合与元元加音，支持逐词慢读 vs 流利连读 A/B 对照与盲听挑战 |
| **可解码微故事剧场** | 把规则放回真实成年人阅读语境 | **6 篇成人向微故事**（美/英双腔同步朗读 + 单词点击 X-Ray 透视 + 可选 BYOK LLM 薄弱音定制生成） |
| **声镜 2.0 & 星图战绩分享卡** | 三档诚实纠音与打卡传播 | 实时波形对照 + 本地物理时长/清浊分析 + 可选 **Azure 音素级 GOP 纠音（BYOK）** + 1200×675 高清 PNG 星图战绩卡 |

---

## 开放数据集

| 资产 | 规模 | 入口 |
| :--- | :--- | :--- |
| 美音 44 教学音素（含口腔参数与坐标） | **44** 音素（20 元音/R控 + 24 辅音） | [data/phonemes-us.json](data/phonemes-us.json) |
| 美式自然拼读（GPC）与音节规则 | **108** 条规则 | [data/rules-us.json](data/rules-us.json) |
| 无损 `Grapheme ↔ Phoneme` 对齐词库 | **132** 词（100% 覆盖 44 音素，含 35 长词） | [data/words-us.json](data/words-us.json) |
| 美音最小对立对库 | **16** 组 / **64** 对 | [data/minimal-pairs-us.json](data/minimal-pairs-us.json) |
| 合法假词测试集 | **30** 假词 | [data/nonsense-words-us.json](data/nonsense-words-us.json) |
| 英音 RP 音系差异对照 | **10** 音素规则 + **42** 词级对照 | [data/accent-diffs-uk.json](data/accent-diffs-uk.json) |
| World 7 真实语流短语 | **24** 组（4 大连读/弱读/失爆/加音类别） | [data/connected-speech-us.json](data/connected-speech-us.json) |
| 可解码微故事（双语） | **6** 篇 / **24** 句（美/英双腔） | [data/stories-bilingual.json](data/stories-bilingual.json) |
| 离线美/英双腔 MP3 音频资产 | **946** 份（Piper Neural US GA / UK RP） | `public/audio/{us,uk}/` |

完整字段说明与代码示例见 [docs/dataset.md](docs/dataset.md)。

---

## 路线图（Roadmap）

- [x] **44 音素星图与动态口腔引擎**：GA 44 教学音素、IPA 舌位梯形图、清/浊辅音双子星、参数化 SVG 口腔剖面与双音叠图对比
- [x] **自然拼读与核心训练场**：108 条规则、132 词无损 `Grapheme ↔ Phoneme` 对齐词库、声波拼读台、16 组 64 对最小对立对快打、正字法声槽、音节手术刀 & Schwa 猎手、30 词假词炼金炉
- [x] **美/英双口音与真实语境实战**：US GA ↔ UK RP 全局切换与 5 大音系差异对照、World 7 真实语流（24 组连读/弱读/失爆/加音）、6 篇成人向可解码微故事（单词 X-Ray 透视 + BYOK LLM 定制）与声镜 2.0（本地物理声学分析 + Azure 音素级 GOP BYOK）
- [x] **每日留存闭环与离线 PWA**：60 秒耳朵摸底雷达、今日 5 分钟旅程、4 大主入口极简导航、`React.lazy` 分包加载、44 星图高清战绩分享卡、三主题切换（深色星空 / 标准浅色 / Verdant Light）与可安装离线 PWA
- [x] **Piper 神经语音全量升级与 CI/CD**：US GA（`en_US-amy-medium`）与 UK RP（`en_GB-cori-medium`）946 份离线纯正单音素/词库/假词/语流/微故事音频，配合 GitHub Actions 自动校验并发布至 GitHub Pages
- [ ] **后续规划**：千词级无损对齐词库扩充、一键导出 Anki 牌组与更多语流场景

---

## 本地运行

需要 **Node.js 20+** 与 **pnpm**（或 npm）。

```bash
pnpm install
pnpm dev
```

常用命令：

```bash
pnpm test           # 运行全量单元测试（44 音素/132 词对齐/946 双腔音频完整性/主题/数据集/FSRS/PWA 校验）
pnpm build:dataset  # 校验并重新导出 data/*.json 开放数据集
pnpm gen:audio      # 使用 Piper Neural TTS 增量生成离线美/英双腔 MP3（依赖 uv + ffmpeg）
pnpm build          # TypeScript 类型检查 + 生产构建
pnpm preview        # 预览构建产物
```

**技术栈**：React 19 · TypeScript · Vite · Tailwind CSS v4 · `ts-fsrs` · Web Audio API · SVG 参数化口腔引擎

---

## 协议

本项目基于 [MIT License](LICENSE) 开源。
