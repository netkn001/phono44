export type Accent = 'us' | 'uk';

export type PhonemeGroup =
  | 'vowel_monophthong'
  | 'vowel_diphthong'
  | 'vowel_r_controlled'
  | 'consonant_plosive'
  | 'consonant_fricative'
  | 'consonant_affricate'
  | 'consonant_nasal'
  | 'consonant_approximant';

export type AirflowType =
  | 'vowel'
  | 'plosive'
  | 'fricative'
  | 'affricate'
  | 'nasal'
  | 'approximant';

export type PlaceOfArticulation =
  | 'bilabial'
  | 'labiodental'
  | 'dental'
  | 'alveolar'
  | 'postalveolar'
  | 'palatal'
  | 'velar'
  | 'glottal'
  | 'front'
  | 'central'
  | 'back';

export type SyllableType =
  | 'closed'
  | 'open'
  | 'magic_e'
  | 'vowel_team'
  | 'r_controlled'
  | 'consonant_le'
  | 'schwa';

export interface ArticulationPose {
  /** 舌尖水平位置: 0(最靠前/伸出齿间) ~ 100(靠后卷舌) */
  tongueTipX: number;
  /** 舌尖垂直位置: 0(贴近上颚/齿龈) ~ 100(贴近口腔底部) */
  tongueTipY: number;
  /** 舌背水平位置: 0(前元音/硬腭) ~ 100(后元音/软腭) */
  tongueBodyX: number;
  /** 舌背垂直高度: 0(高拱) ~ 100(低平) */
  tongueBodyY: number;
  /** 下颌张开度: 0(闭合) ~ 100(大张) */
  jawOpen: number;
  /** 嘴唇圆润突出度: 0(扁平拉展) ~ 100(圆唇前突) */
  lipRound: number;
  /** 是否双唇闭合或唇齿轻咬 */
  lipContact?: 'none' | 'bilabial' | 'labiodental';
  /** 舌尖是否轻抵上下齿间 */
  dentalContact?: boolean;
  /** 舌尖是否卷起 (美音 r 化特征) */
  retroflex?: boolean;
  /** 软腭是否下垂打开鼻腔通道 (鼻音) */
  velumOpen?: boolean;
  /** 声带是否震动 */
  voiced: boolean;
  /** 气流类型 */
  airflow: AirflowType;
}

export interface GraphemePattern {
  pattern: string;
  frequency: 'core' | 'common' | 'rare';
  examples: string[];
  note?: string;
}

export interface Phoneme {
  id: string;
  accent: Accent;
  ipa: string;
  label: string;
  group: PhonemeGroup;
  isVowel: boolean;
  voiced: boolean;
  world: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  place: PlaceOfArticulation;
  /** 元音舌位梯形图坐标 (0-100) */
  vowelCoord?: { x: number; y: number };
  /** 辅音发音部位列索引 (0-7) 与 方式行索引 (0-4) */
  consonantCoord?: { col: number; row: number };
  /** 最容易混淆的搭档音素 ID */
  confusableWith?: string;
  /** 标杆例词 */
  anchorWord: string;
  anchorIpa: string;
  anchorZh: string;
  /** 简短中文标签 */
  shortDesc: string;
  /** 口腔三步动作要领 */
  articulationSteps: string[];
  /** 中文母语者最常踩的坑 */
  cnTrap: string;
  /** 挂接的自然拼读拼写皮肤 */
  graphemes: GraphemePattern[];
  /** 参数化口腔剖面姿态 */
  pose: ArticulationPose;
  /** 仅用于孤立音素 Web Audio 辅助合成的参考共振峰 (Hz) */
  formants?: [number, number, number];
}

export interface PhonicsRule {
  id: string;
  accent: Accent;
  phonemeId: string | null;
  grapheme: string;
  world: 1 | 2 | 3 | 4 | 5 | 6;
  category:
    | 'short_vowel'
    | 'long_vowel'
    | 'vowel_team'
    | 'r_controlled'
    | 'diphthong'
    | 'schwa_weak'
    | 'single_consonant'
    | 'consonant_digraph'
    | 'silent_letter'
    | 'syllable_pattern';
  frequency: 'core' | 'common' | 'special';
  summary: string;
  examples: string[];
}

export interface WordSegment {
  grapheme: string;
  /** null 表示静音字母 (如 Magic-E 或不发音辅音) */
  phonemeId: string | null;
  ruleLabel: string;
  syllableIndex: number;
  isStressed?: boolean;
  isSchwa?: boolean;
  isSilent?: boolean;
}

export interface WordEntry {
  id: string;
  word: string;
  accent: Accent;
  ipa: string;
  zh: string;
  world: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  syllables: string[];
  syllableTypes?: SyllableType[];
  stress: number[];
  segments: WordSegment[];
  focusPhonemeIds: string[];
  audioFile: string;
  tip?: string;
  /** 美音特有语音现象标注，例如 Flap T / Dark L */
  usFeature?: string;
}

export interface MinimalPairItem {
  id: string;
  groupId: string;
  phonemeA: string;
  phonemeB: string;
  wordA: string;
  ipaA: string;
  zhA: string;
  wordB: string;
  ipaB: string;
  zhB: string;
  hint: string;
}

export interface MinimalPairGroup {
  id: string;
  world: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  subtitle: string;
  phonemeA: string;
  phonemeB: string;
  cnWhyHard: string;
  items: MinimalPairItem[];
}

export interface NonsenseWordEntry {
  id: string;
  word: string;
  accent: Accent;
  ipa: string;
  /** Apple Speech Synthesis PHON 精确音标串，供音频脚本合成 */
  applePhon: string;
  world: 1 | 2 | 3 | 4 | 5 | 6;
  syllables: string[];
  segments: WordSegment[];
  distractorIpas: [string, string, string];
  audioFile: string;
  decodeExplain: string;
}

export type MasteryLevel = 'unseen' | 'learning' | 'familiar' | 'mastered';

export interface PhonemeProgress {
  phonemeId: string;
  /** ts-fsrs Card 序列化字段 */
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: string;
  /** 业务统计 */
  duelCorrect: number;
  duelTotal: number;
  synthPracticed: number;
  boxesSolved: number;
  slicerSolved: number;
  nonsenseSolved: number;
  mirrorRecorded: number;
  manuallyLit?: boolean;
}

export interface DailyActivity {
  /** YYYY-MM-DD 本地日期 */
  date: string;
  duelCount: number;
  drillCount: number;
  contextCount: number;
}

export interface DiagnosticSummary {
  completedAt: string;
  /** 8 组 World 1 致命音对摸底结果（groupId -> 1 通过 / 0 需优先修复） */
  groupResults: Record<string, number>;
  weakGroupIds: string[];
  score: number;
}

export interface UserState {
  version: 1;
  accent: Accent;
  progress: Record<string, PhonemeProgress>;
  bestStreak: number;
  totalDuels: number;
  totalCorrect: number;
  totalBoxesSolved: number;
  totalSlicerSolved: number;
  totalNonsenseSolved: number;
  totalSpeechSolved: number;
  totalStoriesRead: number;
  diagnostic?: DiagnosticSummary;
  diagnosticSkipped?: boolean;
  daily: DailyActivity;
  streakDays: number;
  completedDates: string[];
  updatedAt: string;
}

export type ConnectedSpeechType =
  | 'linking_cv'
  | 'weak_form'
  | 'elision_assimilation'
  | 'intrusion_vv';

export interface ConnectedSpeechToken {
  text: string;
  /** 词典孤立标准音 */
  citationIpa: string;
  /** 真实语流音 */
  connectedIpa: string;
  /** 是否在语流中发生弱读 (Schwa/缩减) */
  isWeak?: boolean;
  /** 末尾是否失爆/脱落 */
  hasElision?: boolean;
  /** 与下一词之间是否存在连读/融合/加音 */
  linkToNext?: {
    kind: 'catenation' | 'assimilation' | 'intrusion_w' | 'intrusion_j' | 'gemination';
    symbol: string;
    note: string;
  };
}

export interface ConnectedSpeechPhrase {
  id: string;
  type: ConnectedSpeechType;
  phrase: string;
  zh: string;
  citationIpa: string;
  connectedIpa: string;
  /** 拟声直观连读拼写（帮助大脑瞬间开窍，如 loo·ka·tit） */
  soundLike: string;
  tokens: ConnectedSpeechToken[];
  explanation: string;
  distractorPhrases: [string, string];
  slowAudioFile: string;
  fastAudioFile: string;
}

export interface StorySentence {
  id: string;
  en: string;
  zh: string;
  /** 句中可点击 X-Ray 透视的目标单词 ID（来自 US_WORDS） */
  highlightWordIds: string[];
  audioUs: string;
  audioUk: string;
}

export interface DecodableStory {
  id: string;
  world: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  titleZh: string;
  themeTag: string;
  targetPhonemeIds: string[];
  decodabilityNote: string;
  sentences: StorySentence[];
}

export interface UkPhonemeOverride {
  phonemeId: string;
  ukIpa: string;
  ukAnchorWord: string;
  ukAnchorIpa: string;
  ukAnchorZh: string;
  diffSummary?: string;
}

export interface AzureSpeechConfig {
  region: string;
  subscriptionKey: string;
}

export interface LlmByokConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface PhonemeScoreResult {
  phoneme: string;
  accuracyScore: number;
}

export interface PronunciationAssessmentResult {
  provider: 'azure' | 'local-acoustics';
  overallScore: number;
  accuracyScore: number;
  fluencyScore: number;
  completenessScore: number;
  phonemes: PhonemeScoreResult[];
  summary: string;
  acousticMetrics?: {
    userDurationSec: number;
    refDurationSec?: number;
    voicedRatio: number;
    highFreqEnergyRatio: number;
  };
}
