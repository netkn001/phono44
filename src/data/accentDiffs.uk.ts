import type { Accent, Phoneme, UkPhonemeOverride } from '../types/phonetics';

/**
 * 英音（Received Pronunciation, RP）与美音（General American, GA）核心音系对照表：
 * 聚焦 5 大决定口音辨识度的底层差异：
 * 1. 非卷舌化（Non-rhoticity）：/ɝː ɚ ɑr ɔr ɛr/ → /ɜː ə ɑː ɔː eə/
 * 2. LOT 短圆唇：美音 /ɑː/ (cot/hot) → 英音 /ɒ/ (cot/hot)
 * 3. BATH-TRAP 分裂：美音 /æ/ (path/glass/laugh) → 英音 /ɑː/
 * 4. GOAT 起点差异：美音 /oʊ/ → 英音 /əʊ/
 * 5. Flap T 差异：美音元音间闪音 t → 英音清脆 /t/
 */
export const UK_PHONEME_OVERRIDES: Record<string, UkPhonemeOverride> = {
  aa: {
    phonemeId: 'aa',
    ukIpa: '/ɒ/',
    ukAnchorWord: 'cot',
    ukAnchorIpa: '/kɒt/',
    ukAnchorZh: '行军床',
    diffSummary: '美音短 o 读大开口不圆唇 /ɑː/，英音 RP 读短促收圆的 /ɒ/（hot / not / cot）。',
  },
  ae: {
    phonemeId: 'ae',
    ukIpa: '/æ/',
    ukAnchorWord: 'bad',
    ukAnchorIpa: '/bæd/',
    ukAnchorZh: '坏的',
    diffSummary: 'BATH-TRAP 分裂：path / pass / glass / grass / laugh 在美音读 /æ/，在英音 RP 变为长后元音 /ɑː/。',
  },
  ow: {
    phonemeId: 'ow',
    ukIpa: '/əʊ/',
    ukAnchorWord: 'go',
    ukAnchorIpa: '/ɡəʊ/',
    ukAnchorZh: '去',
    diffSummary: '美音起音圆唇 /oʊ/，英音 RP 从央元音轻起滑向 /ʊ/，写作 /əʊ/（标志性“英伦腔”来源之一）。',
  },
  er: {
    phonemeId: 'er',
    ukIpa: '/ɜː/',
    ukAnchorWord: 'bird',
    ukAnchorIpa: '/bɜːd/',
    ukAnchorZh: '鸟',
    diffSummary: '美音全程明显卷舌 /ɝː/，英音 RP 不卷舌，发平直饱满的长央元音 /ɜː/。',
  },
  axr: {
    phonemeId: 'axr',
    ukIpa: '/ə/',
    ukAnchorWord: 'teacher',
    ukAnchorIpa: '/ˈtiːtʃə/',
    ukAnchorZh: '老师',
    diffSummary: '词尾 -er / -or / -ar 在美音带轻卷舌 /ɚ/，在英音 RP 完全不卷舌直接弱化为纯净 /ə/。',
  },
  ar: {
    phonemeId: 'ar',
    ukIpa: '/ɑː/',
    ukAnchorWord: 'car',
    ukAnchorIpa: '/kɑː/',
    ukAnchorZh: '汽车',
    diffSummary: '美音 car / star 清晰发卷舌 /ɑr/，英音 RP 丢掉词尾 r，拖长发深沉的 /ɑː/。',
  },
  or: {
    phonemeId: 'or',
    ukIpa: '/ɔː/',
    ukAnchorWord: 'fork',
    ukAnchorIpa: '/fɔːk/',
    ukAnchorZh: '叉子',
    diffSummary: '美音 fork / storm 卷舌读 /ɔr/，英音 RP 非卷舌读圆唇长音 /ɔː/。',
  },
  air: {
    phonemeId: 'air',
    ukIpa: '/eə/',
    ukAnchorWord: 'care',
    ukAnchorIpa: '/keə/',
    ukAnchorZh: '关心',
    diffSummary: '美音卷舌 /ɛr/，英音 RP 发集中双元音 /eə/（由 /e/ 轻滑向 /ə/，不卷舌）。',
  },
  t: {
    phonemeId: 't',
    ukIpa: '/t/',
    ukAnchorWord: 'water',
    ukAnchorIpa: '/ˈwɔːtə/',
    ukAnchorZh: '水',
    diffSummary: '美音两元音间非重读 t 常闪音化近似 /d/（water / better），英音 RP 保持清脆爆破 /t/。',
  },
  r: {
    phonemeId: 'r',
    ukIpa: '/r/',
    ukAnchorWord: 'right',
    ukAnchorIpa: '/raɪt/',
    ukAnchorZh: '正确 / 右边',
    diffSummary: '英音只在元音前发 /r/（right / read），元音后及词尾（car / bird）的 r 均不发音。',
  },
};

/** 典型 BATH-TRAP / 非卷舌 / LOT 词级英美音标对照 */
export const UK_WORD_IPA_MAP: Record<string, { ukIpa: string; diffNote: string }> = {
  cot: { ukIpa: '/kɒt/', diffNote: '美音不圆唇 /ɑː/ → 英音短圆唇 /ɒ/' },
  not: { ukIpa: '/nɒt/', diffNote: '美音不圆唇 /ɑː/ → 英音短圆唇 /ɒ/' },
  top: { ukIpa: '/tɒp/', diffNote: '美音 /ɑː/ → 英音 /ɒ/' },
  dog: { ukIpa: '/dɒɡ/', diffNote: '美音 /ɔː/ → 英音短圆唇 /ɒ/' },
  pond: { ukIpa: '/pɒnd/', diffNote: '美音 /ɑː/ → 英音 /ɒ/' },
  path: { ukIpa: '/pɑːθ/', diffNote: 'BATH-TRAP 分裂：美音 /æ/ → 英音长后音 /ɑː/' },
  pass: { ukIpa: '/pɑːs/', diffNote: 'BATH-TRAP 分裂：美音 /æ/ → 英音 /ɑː/' },
  glass: { ukIpa: '/ɡlɑːs/', diffNote: 'BATH-TRAP 分裂：美音 /æ/ → 英音 /ɑː/' },
  grass: { ukIpa: '/ɡrɑːs/', diffNote: 'BATH-TRAP 分裂：美音 /æ/ → 英音 /ɑː/' },
  laugh: { ukIpa: '/lɑːf/', diffNote: 'BATH-TRAP 分裂：美音 /æ/ → 英音 /ɑː/' },
  craft: { ukIpa: '/krɑːft/', diffNote: 'BATH-TRAP 分裂：美音 /æ/ → 英音 /ɑː/' },
  go: { ukIpa: '/ɡəʊ/', diffNote: '美音 /oʊ/ → 英音 /əʊ/' },
  home: { ukIpa: '/həʊm/', diffNote: '美音 /oʊ/ → 英音 /əʊ/' },
  boat: { ukIpa: '/bəʊt/', diffNote: '美音 /oʊ/ → 英音 /əʊ/' },
  snow: { ukIpa: '/snəʊ/', diffNote: '美音 /oʊ/ → 英音 /əʊ/' },
  stone: { ukIpa: '/stəʊn/', diffNote: '美音 /oʊ/ → 英音 /əʊ/' },
  phone: { ukIpa: '/fəʊn/', diffNote: '美音 /oʊ/ → 英音 /əʊ/' },
  bird: { ukIpa: '/bɜːd/', diffNote: '美音卷舌 /ɝː/ → 英音平长 /ɜː/' },
  turn: { ukIpa: '/tɜːn/', diffNote: '美音卷舌 /ɝː/ → 英音平长 /ɜː/' },
  work: { ukIpa: '/wɜːk/', diffNote: '美音卷舌 /ɝː/ → 英音平长 /ɜː/' },
  learn: { ukIpa: '/lɜːn/', diffNote: '美音卷舌 /ɝː/ → 英音平长 /ɜː/' },
  first: { ukIpa: '/fɜːst/', diffNote: '美音卷舌 /ɝː/ → 英音平长 /ɜː/' },
  teacher: { ukIpa: '/ˈtiːtʃə/', diffNote: '词尾美音 /ɚ/ → 英音非卷舌 /ə/' },
  water: { ukIpa: '/ˈwɔːtə/', diffNote: '英音清脆 /t/ + 词尾非卷舌 /ə/' },
  doctor: { ukIpa: '/ˈdɒktə/', diffNote: '英音 /ɒ/ + 词尾非卷舌 /ə/' },
  dollar: { ukIpa: '/ˈdɒlə/', diffNote: '英音 /ɒ/ + 词尾非卷舌 /ə/' },
  car: { ukIpa: '/kɑː/', diffNote: '英音词尾不卷舌 /ɑː/' },
  star: { ukIpa: '/stɑː/', diffNote: '英音词尾不卷舌 /ɑː/' },
  market: { ukIpa: '/ˈmɑːkɪt/', diffNote: '英音非卷舌 /ɑː/' },
  fork: { ukIpa: '/fɔːk/', diffNote: '英音非卷舌 /ɔː/' },
  storm: { ukIpa: '/stɔːm/', diffNote: '英音非卷舌 /ɔː/' },
  store: { ukIpa: '/stɔː/', diffNote: '英音非卷舌 /ɔː/' },
  care: { ukIpa: '/keə/', diffNote: '英音集中双元音 /eə/' },
  chair: { ukIpa: '/tʃeə/', diffNote: '英音集中双元音 /eə/' },
  photographer: { ukIpa: '/fəˈtɒɡrəfə/', diffNote: '英音主重音 /ɒ/ + 词尾 /ə/' },
  computer: { ukIpa: '/kəmˈpjuːtə/', diffNote: '英音清脆 /t/ + 词尾 /ə/' },
  hospital: { ukIpa: '/ˈhɒspɪtəl/', diffNote: '英音 /ɒ/ + 清脆 /t/' },
  tomorrow: { ukIpa: '/təˈmɒrəʊ/', diffNote: '英音 /ɒ/ + 词尾 /əʊ/' },
  information: { ukIpa: '/ˌɪnfəˈmeɪʃən/', diffNote: '英音第二音节非卷舌 /ə/' },
  together: { ukIpa: '/təˈɡeðə/', diffNote: '英音词尾非卷舌 /ə/' },
  remember: { ukIpa: '/rɪˈmembə/', diffNote: '英音词尾非卷舌 /ə/' },
  important: { ukIpa: '/ɪmˈpɔːtənt/', diffNote: '英音非卷舌 /ɔː/ + 清晰 /t/' },
};

export function getDisplayPhonemeIpa(phoneme: Phoneme, accent: Accent): string {
  if (accent === 'uk') {
    return UK_PHONEME_OVERRIDES[phoneme.id]?.ukIpa ?? phoneme.ipa;
  }
  return phoneme.ipa;
}

export function getDisplayWordIpa(
  wordId: string,
  usIpa: string,
  accent: Accent,
): string {
  if (accent === 'uk') {
    return UK_WORD_IPA_MAP[wordId.toLowerCase()]?.ukIpa ?? usIpa;
  }
  return usIpa;
}
