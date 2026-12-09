# Phono44 发音评测三档引擎架构说明

Phono44 坚持 **「宁可诚实反馈，绝不做假 AI 瞎打分」** 的原则，提供三档可渐进开启的语音评测架构：

## L1 · 零后端录音波形对比（默认）
- 使用浏览器原生 `MediaRecorder` + Web Audio `AnalyserNode` 绘制实时声波。
- 即录即放，一键切换「标准美/英原声」与「自己的录音」，零延迟、零误判。

## L2 · 商用级音素打分：Azure Speech Pronunciation Assessment（BYOK 已内置）
- 实现位于 [src/lib/pronunciationApi.ts](../src/lib/pronunciationApi.ts)。
- 浏览器内通过纯 TypeScript 编码器 `encodeFloat32ToWav` 将录音重采样为 **16kHz 16-bit Mono PCM WAV**。
- 直连微软区域节点（`https://{region}.stt.speech.microsoft.com/...`），携带 `Granularity: "Phoneme"` 与 `PhonemeAlphabet: "IPA"`，实时返回综合分、准确度、流利度、完整度以及**逐音素 IPA 热力打分**。
- 密钥仅存放在本地浏览器 `localStorage`，不经过任何第三方服务器。

## L3 · 本地物理声学参考 & 端侧 ONNX 扩展位
- **已内置离线物理声学参考（`analyzeLocalAcoustics`）**：基于短时帧能量（RMS）与过零率（ZCR）实时估算有效发声时长比（对比标准原声时长，及时发现短元音拖长或长元音过短）、浊音基频占比与高频摩擦能量。
- **可选端侧神经网络扩展（`onnxruntime-web`）**：如需完全离线的神经网络 GOP（Goodness of Pronunciation）打分，可按以下步骤按需接入：
  1. 安装 `onnxruntime-web`；
  2. 托管量化 INT8 版 `facebook/wav2vec2-lv-60-espeak-cv-ft`（或轻量 20MB CTC 声学模型）至 CDN；
  3. 直接复用 `transcodeBlobTo16kWav` 输出的 16kHz `Float32Array` 喂入 ONNX 会话，基于 CTC 帧级后验概率计算目标音素序列的 GOP 对数似然分，并通过 `PronunciationAssessmentResult` 接口无缝呈现到声镜 UI。
