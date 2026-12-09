import type { SyllableType, WordEntry, WordSegment } from '../types/phonetics';

type CompactSeg = [
  grapheme: string,
  phonemeId: string | null,
  ruleLabel: string,
  syllableIndex?: number,
  flags?: 'S' | 'W' | 'X', // S=Stressed, W=Schwa, X=Silent
];

interface CompactWord {
  word: string;
  ipa: string;
  zh: string;
  world: 1 | 2 | 3 | 4 | 5 | 6;
  syllables: string[];
  syllableTypes?: SyllableType[];
  stress: number[];
  segments: CompactSeg[];
  focus: string[];
  tip?: string;
  usFeature?: string;
}

function buildWord(c: CompactWord): WordEntry {
  const id = c.word.toLowerCase();
  const segments: WordSegment[] = c.segments.map(([g, pid, label, syl = 0, flag]) => ({
    grapheme: g,
    phonemeId: pid,
    ruleLabel: label,
    syllableIndex: syl,
    ...(flag === 'S' ? { isStressed: true } : {}),
    ...(flag === 'W' ? { isSchwa: true } : {}),
    ...(flag === 'X' || pid === null ? { isSilent: true } : {}),
  }));
  return {
    id,
    word: c.word,
    accent: 'us',
    ipa: c.ipa,
    zh: c.zh,
    world: c.world,
    syllables: c.syllables,
    syllableTypes: c.syllableTypes,
    stress: c.stress,
    segments,
    focusPhonemeIds: c.focus,
    audioFile: `/audio/us/words/${id}.mp3`,
    tip: c.tip,
    usFeature: c.usFeature,
  };
}

/**
 * Phono44 · 128 个覆盖全部 44 美语音素 × 6 大世界的无损 Grapheme ↔ Phoneme 对齐词库
 */
const COMPACT_WORDS: CompactWord[] = [
  // ======================== WORLD 1 · 耳朵唤醒 (32 词) ========================
  { word: 'sheep', ipa: '/ʃiːp/', zh: '绵羊', world: 1, syllables: ['sheep'], syllableTypes: ['vowel_team'], stress: [0], segments: [['sh', 'sh', '辅音组合 sh'], ['ee', 'iy', '长元音 ee', 0, 'S'], ['p', 'p', '清爆破 p']], focus: ['iy'], tip: '嘴角紧绷拉开发 /iː/，词尾 /p/ 干脆收气不拖音。' },
  { word: 'ship', ipa: '/ʃɪp/', zh: '轮船', world: 1, syllables: ['ship'], syllableTypes: ['closed'], stress: [0], segments: [['sh', 'sh', '辅音组合 sh'], ['i', 'ih', '闭音节短 i', 0, 'S'], ['p', 'p', '清爆破 p']], focus: ['ih'], tip: '嘴唇彻底放松、短促下沉发出 /ɪ/。' },
  { word: 'leave', ipa: '/liːv/', zh: '离开', world: 1, syllables: ['leave'], syllableTypes: ['vowel_team'], stress: [0], segments: [['l', 'l', '清晰边音 l'], ['ea', 'iy', '元音战队 ea', 0, 'S'], ['v', 'v', '咬下唇浊擦音 v'], ['e', null, '词尾静音 e', 0, 'X']], focus: ['iy', 'l', 'v'] },
  { word: 'live', ipa: '/lɪv/', zh: '居住', world: 1, syllables: ['live'], syllableTypes: ['closed'], stress: [0], segments: [['l', 'l', '清晰边音 l'], ['i', 'ih', '短松元音 i', 0, 'S'], ['v', 'v', '咬下唇浊擦音 v'], ['e', null, 'v 尾补位静音 e', 0, 'X']], focus: ['ih', 'l', 'v'], tip: '英语拼写习惯不在词尾裸写 v，e 仅补位不拉长 i。' },
  { word: 'bad', ipa: '/bæd/', zh: '坏的', world: 1, syllables: ['bad'], syllableTypes: ['closed'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['a', 'ae', '闭音节梅花音 a', 0, 'S'], ['d', 'd', '浊爆破 d']], focus: ['ae'], tip: '下巴张大两指压平舌前部，词尾 /d/ 拉长元音。' },
  { word: 'bed', ipa: '/bɛd/', zh: '床', world: 1, syllables: ['bed'], syllableTypes: ['closed'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['e', 'eh', '闭音节短 e', 0, 'S'], ['d', 'd', '浊爆破 d']], focus: ['eh'] },
  { word: 'flash', ipa: '/flæʃ/', zh: '闪光', world: 1, syllables: ['flash'], syllableTypes: ['closed'], stress: [0], segments: [['f', 'f', '唇齿清擦 f'], ['l', 'l', '辅音丛边音 l'], ['a', 'ae', '闭音节梅花音 a', 0, 'S'], ['sh', 'sh', '辅音组合 sh']], focus: ['ae', 'l'] },
  { word: 'flesh', ipa: '/flɛʃ/', zh: '果肉 / 肉体', world: 1, syllables: ['flesh'], syllableTypes: ['closed'], stress: [0], segments: [['f', 'f', '唇齿清擦 f'], ['l', 'l', '辅音丛边音 l'], ['e', 'eh', '闭音节短 e', 0, 'S'], ['sh', 'sh', '辅音组合 sh']], focus: ['eh', 'l'] },
  { word: 'fool', ipa: '/fuːl/', zh: '傻瓜', world: 1, syllables: ['fool'], syllableTypes: ['vowel_team'], stress: [0], segments: [['f', 'f', '唇齿清擦 f'], ['oo', 'uw', '长元音组合 oo', 0, 'S'], ['l', 'l', '词尾 Dark L']], focus: ['uw', 'l'], usFeature: 'Dark L' },
  { word: 'full', ipa: '/fʊl/', zh: '满的', world: 1, syllables: ['full'], syllableTypes: ['closed'], stress: [0], segments: [['f', 'f', '唇齿清擦 f'], ['u', 'uh', '松圆元音 u', 0, 'S'], ['ll', 'l', '双写 Dark L']], focus: ['uh', 'l'], usFeature: 'Dark L' },
  { word: 'pool', ipa: '/puːl/', zh: '泳池', world: 1, syllables: ['pool'], syllableTypes: ['vowel_team'], stress: [0], segments: [['p', 'p', '清爆破 p'], ['oo', 'uw', '长元音组合 oo', 0, 'S'], ['l', 'l', '词尾 Dark L']], focus: ['uw', 'l'] },
  { word: 'pull', ipa: '/pʊl/', zh: '拉', world: 1, syllables: ['pull'], syllableTypes: ['closed'], stress: [0], segments: [['p', 'p', '清爆破 p'], ['u', 'uh', '松圆元音 u', 0, 'S'], ['ll', 'l', '双写 Dark L']], focus: ['uh', 'l'] },
  { word: 'cot', ipa: '/kɑːt/', zh: '行军床', world: 1, syllables: ['cot'], syllableTypes: ['closed'], stress: [0], segments: [['c', 'k', '硬音 c'], ['o', 'aa', '美音短 o /ɑː/', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['aa'] },
  { word: 'caught', ipa: '/kɔːt/', zh: '抓住', world: 1, syllables: ['caught'], syllableTypes: ['vowel_team'], stress: [0], segments: [['c', 'k', '硬音 c'], ['au', 'ao', '圆唇组合 au', 0, 'S'], ['gh', null, '静音组合 gh', 0, 'X'], ['t', 't', '清爆破 t']], focus: ['ao'], tip: '6 个字母只有 3 个音素：gh 完全静音。' },
  { word: 'not', ipa: '/nɑːt/', zh: '不', world: 1, syllables: ['not'], syllableTypes: ['closed'], stress: [0], segments: [['n', 'n', '前鼻音 n'], ['o', 'aa', '美音短 o /ɑː/', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['aa'] },
  { word: 'walk', ipa: '/wɔːk/', zh: '散步', world: 1, syllables: ['walk'], syllableTypes: ['vowel_team'], stress: [0], segments: [['w', 'w', '圆唇近音 w'], ['a', 'ao', 'al 组合圆唇 /ɔː/', 0, 'S'], ['l', null, '静音字母 l', 0, 'X'], ['k', 'k', '清爆破 k']], focus: ['ao', 'w'] },
  { word: 'think', ipa: '/θɪŋk/', zh: '思考', world: 1, syllables: ['think'], syllableTypes: ['closed'], stress: [0], segments: [['th', 'th_unvoiced', '清齿间音 th'], ['i', 'ih', '闭音节短 i', 0, 'S'], ['n', 'ng', 'k 前后鼻音 /ŋ/'], ['k', 'k', '清爆破 k']], focus: ['th_unvoiced', 'ih', 'ng'] },
  { word: 'sink', ipa: '/sɪŋk/', zh: '下沉 / 水槽', world: 1, syllables: ['sink'], syllableTypes: ['closed'], stress: [0], segments: [['s', 's', '齿龈清擦 s'], ['i', 'ih', '闭音节短 i', 0, 'S'], ['n', 'ng', 'k 前后鼻音 /ŋ/'], ['k', 'k', '清爆破 k']], focus: ['s', 'ih', 'ng'] },
  { word: 'path', ipa: '/pæθ/', zh: '路径', world: 1, syllables: ['path'], syllableTypes: ['closed'], stress: [0], segments: [['p', 'p', '清爆破 p'], ['a', 'ae', '美音梅花音 /æ/', 0, 'S'], ['th', 'th_unvoiced', '词尾清齿间 th']], focus: ['th_unvoiced', 'ae'] },
  { word: 'pass', ipa: '/pæs/', zh: '通过', world: 1, syllables: ['pass'], syllableTypes: ['closed'], stress: [0], segments: [['p', 'p', '清爆破 p'], ['a', 'ae', '美音梅花音 /æ/', 0, 'S'], ['ss', 's', '双写词尾 s']], focus: ['s', 'ae'] },
  { word: 'breathe', ipa: '/bɹiːð/', zh: '呼吸(动词)', world: 1, syllables: ['breathe'], syllableTypes: ['vowel_team'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['r', 'r', '美式悬空 R'], ['ea', 'iy', '元音战队 ea', 0, 'S'], ['th', 'th_voiced', '浊齿间音 th'], ['e', null, '标示浊音静音 e', 0, 'X']], focus: ['th_voiced', 'iy', 'r'] },
  { word: 'breeze', ipa: '/bɹiːz/', zh: '微风', world: 1, syllables: ['breeze'], syllableTypes: ['vowel_team'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['r', 'r', '美式悬空 R'], ['ee', 'iy', '长元音 ee', 0, 'S'], ['z', 'z', '齿龈浊擦 z'], ['e', null, '词尾静音 e', 0, 'X']], focus: ['z', 'iy', 'r'] },
  { word: 'they', ipa: '/ðeɪ/', zh: '他们', world: 1, syllables: ['they'], syllableTypes: ['vowel_team'], stress: [0], segments: [['th', 'th_voiced', '高频浊齿间 th'], ['ey', 'ey', '双元音 ey', 0, 'S']], focus: ['th_voiced', 'ey'] },
  { word: 'zebra', ipa: '/ˈziːbɹə/', zh: '斑马', world: 1, syllables: ['ze', 'bra'], syllableTypes: ['open', 'schwa'], stress: [0], segments: [['z', 'z', '齿龈浊擦 z', 0], ['e', 'iy', '开音节长 e', 0, 'S'], ['b', 'b', '浊爆破 b', 1], ['r', 'r', '美式悬空 R', 1], ['a', 'schwa', '词尾弱化 Schwa', 1, 'W']], focus: ['z', 'iy', 'schwa'] },
  { word: 'vine', ipa: '/vaɪn/', zh: '藤蔓', world: 1, syllables: ['vine'], syllableTypes: ['magic_e'], stress: [0], segments: [['v', 'v', '咬下唇浊擦 v'], ['i', 'ay', 'Magic-E 长 i', 0, 'S'], ['n', 'n', '前鼻音 n'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['v', 'ay'] },
  { word: 'wine', ipa: '/waɪn/', zh: '葡萄酒', world: 1, syllables: ['wine'], syllableTypes: ['magic_e'], stress: [0], segments: [['w', 'w', '圆唇滑音 w'], ['i', 'ay', 'Magic-E 长 i', 0, 'S'], ['n', 'n', '前鼻音 n'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['w', 'ay'] },
  { word: 'vest', ipa: '/vɛst/', zh: '背心', world: 1, syllables: ['vest'], syllableTypes: ['closed'], stress: [0], segments: [['v', 'v', '咬下唇浊擦 v'], ['e', 'eh', '闭音节短 e', 0, 'S'], ['s', 's', '清擦音 s'], ['t', 't', '清爆破 t']], focus: ['v', 'eh'] },
  { word: 'west', ipa: '/wɛst/', zh: '西方', world: 1, syllables: ['west'], syllableTypes: ['closed'], stress: [0], segments: [['w', 'w', '圆唇滑音 w'], ['e', 'eh', '闭音节短 e', 0, 'S'], ['s', 's', '清擦音 s'], ['t', 't', '清爆破 t']], focus: ['w', 'eh'] },
  { word: 'light', ipa: '/laɪt/', zh: '光线', world: 1, syllables: ['light'], syllableTypes: ['vowel_team'], stress: [0], segments: [['l', 'l', '清晰边音 l'], ['igh', 'ay', '三字母长 i igh', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['l', 'ay'] },
  { word: 'right', ipa: '/ɹaɪt/', zh: '正确 / 右边', world: 1, syllables: ['right'], syllableTypes: ['vowel_team'], stress: [0], segments: [['r', 'r', '美式悬空 R'], ['igh', 'ay', '三字母长 i igh', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['r', 'ay'] },
  { word: 'lead', ipa: '/liːd/', zh: '带领', world: 1, syllables: ['lead'], syllableTypes: ['vowel_team'], stress: [0], segments: [['l', 'l', '清晰边音 l'], ['ea', 'iy', '元音战队 ea', 0, 'S'], ['d', 'd', '浊爆破 d']], focus: ['l', 'iy'] },
  { word: 'read', ipa: '/ɹiːd/', zh: '阅读', world: 1, syllables: ['read'], syllableTypes: ['vowel_team'], stress: [0], segments: [['r', 'r', '美式悬空 R'], ['ea', 'iy', '元音战队 ea', 0, 'S'], ['d', 'd', '浊爆破 d']], focus: ['r', 'iy'] },

  // ======================== WORLD 2 · 闭音节地基 (18 词) ========================
  { word: 'cup', ipa: '/kʌp/', zh: '杯子', world: 2, syllables: ['cup'], syllableTypes: ['closed'], stress: [0], segments: [['c', 'k', '硬音 c'], ['u', 'ah', '闭音节短 u /ʌ/', 0, 'S'], ['p', 'p', '词尾无拖音 p']], focus: ['ah', 'k', 'p'] },
  { word: 'bus', ipa: '/bʌs/', zh: '公交车', world: 2, syllables: ['bus'], syllableTypes: ['closed'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['u', 'ah', '闭音节短 u /ʌ/', 0, 'S'], ['s', 's', '清擦音 s']], focus: ['ah', 'b'] },
  { word: 'sun', ipa: '/sʌn/', zh: '太阳', world: 2, syllables: ['sun'], syllableTypes: ['closed'], stress: [0], segments: [['s', 's', '清擦音 s'], ['u', 'ah', '闭音节短 u /ʌ/', 0, 'S'], ['n', 'n', '前鼻音 n']], focus: ['ah', 'n'] },
  { word: 'map', ipa: '/mæp/', zh: '地图', world: 2, syllables: ['map'], syllableTypes: ['closed'], stress: [0], segments: [['m', 'm', '双唇鼻音 m'], ['a', 'ae', '梅花音 a', 0, 'S'], ['p', 'p', '清爆破 p']], focus: ['m', 'p'] },
  { word: 'bat', ipa: '/bæt/', zh: '蝙蝠 / 球棒', world: 2, syllables: ['bat'], syllableTypes: ['closed'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['a', 'ae', '梅花音 a', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['b', 't'] },
  { word: 'cat', ipa: '/kæt/', zh: '猫', world: 2, syllables: ['cat'], syllableTypes: ['closed'], stress: [0], segments: [['c', 'k', '硬音 c'], ['a', 'ae', '梅花音 a', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['k', 't'] },
  { word: 'dog', ipa: '/dɔːɡ/', zh: '狗', world: 2, syllables: ['dog'], syllableTypes: ['closed'], stress: [0], segments: [['d', 'd', '浊爆破 d'], ['o', 'ao', '圆唇 /ɔː/', 0, 'S'], ['g', 'g', '软腭浊爆破 g']], focus: ['d', 'g'] },
  { word: 'top', ipa: '/tɑːp/', zh: '顶部', world: 2, syllables: ['top'], syllableTypes: ['closed'], stress: [0], segments: [['t', 't', '清爆破 t'], ['o', 'aa', '美音短 o', 0, 'S'], ['p', 'p', '清爆破 p']], focus: ['t', 'p'] },
  { word: 'hat', ipa: '/hæt/', zh: '帽子', world: 2, syllables: ['hat'], syllableTypes: ['closed'], stress: [0], segments: [['h', 'h', '声门轻呼气 h'], ['a', 'ae', '梅花音 a', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['h', 't'] },
  { word: 'fan', ipa: '/fæn/', zh: '风扇 / 粉丝', world: 2, syllables: ['fan'], syllableTypes: ['closed'], stress: [0], segments: [['f', 'f', '唇齿清擦 f'], ['a', 'ae', '梅花音 a', 0, 'S'], ['n', 'n', '前鼻音 n']], focus: ['f', 'n'] },
  { word: 'net', ipa: '/nɛt/', zh: '网', world: 2, syllables: ['net'], syllableTypes: ['closed'], stress: [0], segments: [['n', 'n', '前鼻音 n'], ['e', 'eh', '短 e', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['n', 't'] },
  { word: 'yes', ipa: '/jɛs/', zh: '是的', world: 2, syllables: ['yes'], syllableTypes: ['closed'], stress: [0], segments: [['y', 'y', '硬腭近音 /j/'], ['e', 'eh', '短 e', 0, 'S'], ['s', 's', '清擦音 s']], focus: ['y'] },
  { word: 'duck', ipa: '/dʌk/', zh: '鸭子', world: 2, syllables: ['duck'], syllableTypes: ['closed'], stress: [0], segments: [['d', 'd', '浊爆破 d'], ['u', 'ah', '短 u /ʌ/', 0, 'S'], ['ck', 'k', '短元音后 ck 拼 /k/']], focus: ['d', 'ah', 'k'] },
  { word: 'brick', ipa: '/bɹɪk/', zh: '砖块', world: 2, syllables: ['brick'], syllableTypes: ['closed'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['r', 'r', '辅音丛 R'], ['i', 'ih', '短 i', 0, 'S'], ['ck', 'k', '短元音后 ck']], focus: ['b', 'k'] },
  { word: 'stamp', ipa: '/stæmp/', zh: '邮票 / 跺脚', world: 2, syllables: ['stamp'], syllableTypes: ['closed'], stress: [0], segments: [['s', 's', '清擦音 s'], ['t', 't', 's 后不送气 t'], ['a', 'ae', '梅花音 a', 0, 'S'], ['m', 'm', '闭唇鼻音 m'], ['p', 'p', '清爆破 p']], focus: ['m', 'p', 't'], tip: 's 后的清爆破音 t 不送气，词尾 m 务必先闭双唇！' },
  { word: 'pond', ipa: '/pɑːnd/', zh: '池塘', world: 2, syllables: ['pond'], syllableTypes: ['closed'], stress: [0], segments: [['p', 'p', '清爆破 p'], ['o', 'aa', '美音短 o', 0, 'S'], ['n', 'n', '前鼻音 n'], ['d', 'd', '浊爆破 d']], focus: ['p', 'n', 'd'] },
  { word: 'craft', ipa: '/kɹæft/', zh: '工艺', world: 2, syllables: ['craft'], syllableTypes: ['closed'], stress: [0], segments: [['c', 'k', '硬音 c'], ['r', 'r', '美式 R'], ['a', 'ae', '美音梅花音 a', 0, 'S'], ['f', 'f', '唇齿清擦 f'], ['t', 't', '清爆破 t']], focus: ['k', 'f', 't'] },
  { word: 'trust', ipa: '/tɹʌst/', zh: '信任', world: 2, syllables: ['trust'], syllableTypes: ['closed'], stress: [0], segments: [['t', 't', '清爆破 t'], ['r', 'r', '美式 R'], ['u', 'ah', '短 u /ʌ/', 0, 'S'], ['s', 's', '清擦 s'], ['t', 't', '清爆破 t']], focus: ['t', 'ah'] },

  // ======================== WORLD 3 · 长元音战队 (18 词) ========================
  { word: 'cake', ipa: '/keɪk/', zh: '蛋糕', world: 3, syllables: ['cake'], syllableTypes: ['magic_e'], stress: [0], segments: [['c', 'k', '硬音 c'], ['a', 'ey', 'Magic-E 长 a /eɪ/', 0, 'S'], ['k', 'k', '清爆破 k'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['ey'] },
  { word: 'rain', ipa: '/ɹeɪn/', zh: '雨', world: 3, syllables: ['rain'], syllableTypes: ['vowel_team'], stress: [0], segments: [['r', 'r', '美式 R'], ['ai', 'ey', '词中元音战队 ai', 0, 'S'], ['n', 'n', '前鼻音 n']], focus: ['ey'] },
  { word: 'play', ipa: '/pleɪ/', zh: '玩 / 演奏', world: 3, syllables: ['play'], syllableTypes: ['vowel_team'], stress: [0], segments: [['p', 'p', '清爆破 p'], ['l', 'l', '边音 l'], ['ay', 'ey', '词尾元音战队 ay', 0, 'S']], focus: ['ey'] },
  { word: 'safe', ipa: '/seɪf/', zh: '安全的', world: 3, syllables: ['safe'], syllableTypes: ['magic_e'], stress: [0], segments: [['s', 's', '清擦 s'], ['a', 'ey', 'Magic-E 长 a', 0, 'S'], ['f', 'f', '清擦 f'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['ey', 'f'] },
  { word: 'bike', ipa: '/baɪk/', zh: '自行车', world: 3, syllables: ['bike'], syllableTypes: ['magic_e'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['i', 'ay', 'Magic-E 长 i /aɪ/', 0, 'S'], ['k', 'k', '清爆破 k'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['ay'] },
  { word: 'time', ipa: '/taɪm/', zh: '时间', world: 3, syllables: ['time'], syllableTypes: ['magic_e'], stress: [0], segments: [['t', 't', '清爆破 t'], ['i', 'ay', 'Magic-E 长 i', 0, 'S'], ['m', 'm', '词尾闭唇鼻音 m'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['ay', 'm'], tip: '结尾一定要闭紧双唇发出 /m/，切勿念成 tin！' },
  { word: 'sky', ipa: '/skaɪ/', zh: '天空', world: 3, syllables: ['sky'], syllableTypes: ['open'], stress: [0], segments: [['s', 's', '清擦 s'], ['k', 'k', 's 后不送气 k'], ['y', 'ay', '单音节词尾 y 发 /aɪ/', 0, 'S']], focus: ['ay'] },
  { word: 'pie', ipa: '/paɪ/', zh: '馅饼', world: 3, syllables: ['pie'], syllableTypes: ['vowel_team'], stress: [0], segments: [['p', 'p', '清爆破 p'], ['ie', 'ay', '词尾 ie 发 /aɪ/', 0, 'S']], focus: ['ay'] },
  { word: 'go', ipa: '/ɡoʊ/', zh: '去', world: 3, syllables: ['go'], syllableTypes: ['open'], stress: [0], segments: [['g', 'g', '浊爆破 g'], ['o', 'ow', '开音节长 o /oʊ/', 0, 'S']], focus: ['ow', 'g'] },
  { word: 'home', ipa: '/hoʊm/', zh: '家', world: 3, syllables: ['home'], syllableTypes: ['magic_e'], stress: [0], segments: [['h', 'h', '声门呼气 h'], ['o', 'ow', 'Magic-E 长 o /oʊ/', 0, 'S'], ['m', 'm', '闭唇鼻音 m'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['ow', 'm'] },
  { word: 'boat', ipa: '/boʊt/', zh: '小船', world: 3, syllables: ['boat'], syllableTypes: ['vowel_team'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['oa', 'ow', '词中 oa 发 /oʊ/', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['ow'] },
  { word: 'snow', ipa: '/snoʊ/', zh: '雪', world: 3, syllables: ['snow'], syllableTypes: ['vowel_team'], stress: [0], segments: [['s', 's', '清擦 s'], ['n', 'n', '前鼻音 n'], ['ow', 'ow', '词尾 ow 发 /oʊ/', 0, 'S']], focus: ['ow'] },
  { word: 'stone', ipa: '/stoʊn/', zh: '石头', world: 3, syllables: ['stone'], syllableTypes: ['magic_e'], stress: [0], segments: [['s', 's', '清擦 s'], ['t', 't', '清爆破 t'], ['o', 'ow', 'Magic-E 长 o', 0, 'S'], ['n', 'n', '前鼻音 n'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['ow'] },
  { word: 'rule', ipa: '/ɹuːl/', zh: '规则', world: 3, syllables: ['rule'], syllableTypes: ['magic_e'], stress: [0], segments: [['r', 'r', '美式 R'], ['u', 'uw', 'Magic-E 长 u /uː/', 0, 'S'], ['l', 'l', '词尾 Dark L'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['uw'] },
  { word: 'blue', ipa: '/bluː/', zh: '蓝色', world: 3, syllables: ['blue'], syllableTypes: ['vowel_team'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['l', 'l', '边音 l'], ['ue', 'uw', '词尾 ue 发 /uː/', 0, 'S']], focus: ['uw'] },
  { word: 'fruit', ipa: '/fɹuːt/', zh: '水果', world: 3, syllables: ['fruit'], syllableTypes: ['vowel_team'], stress: [0], segments: [['f', 'f', '清擦 f'], ['r', 'r', '美式 R'], ['ui', 'uw', '组合 ui 发 /uː/', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['uw'] },
  { word: 'theme', ipa: '/θiːm/', zh: '主题', world: 3, syllables: ['theme'], syllableTypes: ['magic_e'], stress: [0], segments: [['th', 'th_unvoiced', '清齿间 th'], ['e', 'iy', 'Magic-E 长 e /iː/', 0, 'S'], ['m', 'm', '闭唇鼻音 m'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['iy', 'th_unvoiced'] },
  { word: 'piece', ipa: '/piːs/', zh: '一片 / 一块', world: 3, syllables: ['piece'], syllableTypes: ['vowel_team'], stress: [0], segments: [['p', 'p', '清爆破 p'], ['ie', 'iy', '词中 ie 发 /iː/', 0, 'S'], ['c', 's', 'e 前软音 c /s/'], ['e', null, '软化 c 的静音 e', 0, 'X']], focus: ['iy', 's'] },

  // ======================== WORLD 4 · 美音灵魂 R控与双元音 (22 词) ========================
  { word: 'bird', ipa: '/bɝːd/', zh: '鸟', world: 4, syllables: ['bird'], syllableTypes: ['r_controlled'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['ir', 'er', '重读 R 控 ir /ɝː/', 0, 'S'], ['d', 'd', '浊爆破 d']], focus: ['er'] },
  { word: 'turn', ipa: '/tɝːn/', zh: '转动', world: 4, syllables: ['turn'], syllableTypes: ['r_controlled'], stress: [0], segments: [['t', 't', '清爆破 t'], ['ur', 'er', '重读 R 控 ur /ɝː/', 0, 'S'], ['n', 'n', '前鼻音 n']], focus: ['er'] },
  { word: 'work', ipa: '/wɝːk/', zh: '工作', world: 4, syllables: ['work'], syllableTypes: ['r_controlled'], stress: [0], segments: [['w', 'w', '圆唇 w'], ['or', 'er', 'w 后 or 读 /ɝː/', 0, 'S'], ['k', 'k', '清爆破 k']], focus: ['er', 'w'], tip: 'w 后的 or 变为卷舌 /ɝː/，不要念成“沃克”！' },
  { word: 'learn', ipa: '/lɝːn/', zh: '学习', world: 4, syllables: ['learn'], syllableTypes: ['r_controlled'], stress: [0], segments: [['l', 'l', '边音 l'], ['ear', 'er', '辅音前 ear 读 /ɝː/', 0, 'S'], ['n', 'n', '前鼻音 n']], focus: ['er'] },
  { word: 'first', ipa: '/fɝːst/', zh: '第一', world: 4, syllables: ['first'], syllableTypes: ['r_controlled'], stress: [0], segments: [['f', 'f', '清擦 f'], ['ir', 'er', '重读 R 控 ir', 0, 'S'], ['s', 's', '清擦 s'], ['t', 't', '清爆破 t']], focus: ['er'] },
  { word: 'teacher', ipa: '/ˈtiːtʃɚ/', zh: '老师', world: 4, syllables: ['tea', 'cher'], syllableTypes: ['vowel_team', 'r_controlled'], stress: [0], segments: [['t', 't', '清爆破 t', 0], ['ea', 'iy', '长元音 ea', 0, 'S'], ['ch', 'ch', '清破擦 ch', 1], ['er', 'axr', '词尾弱读 /ɚ/', 1, 'W']], focus: ['axr', 'ch'] },
  { word: 'water', ipa: '/ˈwɔːtɚ/', zh: '水', world: 4, syllables: ['wa', 'ter'], syllableTypes: ['open', 'r_controlled'], stress: [0], segments: [['w', 'w', '圆唇 w', 0], ['a', 'ao', 'w 后圆唇 /ɔː/', 0, 'S'], ['t', 't', '美音闪音 Flap T', 1], ['er', 'axr', '词尾弱读 /ɚ/', 1, 'W']], focus: ['axr', 'ao'], usFeature: 'Flap T (美音闪音近似轻快 d)' },
  { word: 'doctor', ipa: '/ˈdɑːktɚ/', zh: '医生', world: 4, syllables: ['doc', 'tor'], syllableTypes: ['closed', 'r_controlled'], stress: [0], segments: [['d', 'd', '浊爆破 d', 0], ['o', 'aa', '美音短 o', 0, 'S'], ['c', 'k', '硬音 c', 0], ['t', 't', '清爆破 t', 1], ['or', 'axr', '词尾 -or 弱化 /ɚ/', 1, 'W']], focus: ['axr', 'aa'] },
  { word: 'dollar', ipa: '/ˈdɑːlɚ/', zh: '美元', world: 4, syllables: ['dol', 'lar'], syllableTypes: ['closed', 'r_controlled'], stress: [0], segments: [['d', 'd', '浊爆破 d', 0], ['o', 'aa', '美音短 o', 0, 'S'], ['l', 'l', '边音 l', 0], ['l', null, '双写辅音合并', 1, 'X'], ['ar', 'axr', '词尾 -ar 弱化 /ɚ/', 1, 'W']], focus: ['axr'] },
  { word: 'car', ipa: '/kɑr/', zh: '汽车', world: 4, syllables: ['car'], syllableTypes: ['r_controlled'], stress: [0], segments: [['c', 'k', '硬音 c'], ['ar', 'ar', '美式 R 控 /ɑr/', 0, 'S']], focus: ['ar'] },
  { word: 'star', ipa: '/stɑr/', zh: '星星', world: 4, syllables: ['star'], syllableTypes: ['r_controlled'], stress: [0], segments: [['s', 's', '清擦 s'], ['t', 't', '不送气 t'], ['ar', 'ar', '美式 R 控 /ɑr/', 0, 'S']], focus: ['ar'] },
  { word: 'market', ipa: '/ˈmɑrkɪt/', zh: '市场', world: 4, syllables: ['mar', 'ket'], syllableTypes: ['r_controlled', 'closed'], stress: [0], segments: [['m', 'm', '双唇鼻音 m', 0], ['ar', 'ar', '美式 R 控 /ɑr/', 0, 'S'], ['k', 'k', '清爆破 k', 1], ['e', 'ih', '弱读短 i', 1], ['t', 't', '清爆破 t', 1]], focus: ['ar'] },
  { word: 'fork', ipa: '/fɔrk/', zh: '叉子', world: 4, syllables: ['fork'], syllableTypes: ['r_controlled'], stress: [0], segments: [['f', 'f', '清擦 f'], ['or', 'or', '圆唇 R 控 /ɔr/', 0, 'S'], ['k', 'k', '清爆破 k']], focus: ['or'] },
  { word: 'storm', ipa: '/stɔrm/', zh: '风暴', world: 4, syllables: ['storm'], syllableTypes: ['r_controlled'], stress: [0], segments: [['s', 's', '清擦 s'], ['t', 't', '清爆破 t'], ['or', 'or', '圆唇 R 控 /ɔr/', 0, 'S'], ['m', 'm', '闭唇鼻音 m']], focus: ['or', 'm'] },
  { word: 'store', ipa: '/stɔr/', zh: '商店', world: 4, syllables: ['store'], syllableTypes: ['r_controlled'], stress: [0], segments: [['s', 's', '清擦 s'], ['t', 't', '清爆破 t'], ['ore', 'or', '词尾 ore 读 /ɔr/', 0, 'S']], focus: ['or'] },
  { word: 'care', ipa: '/kɛr/', zh: '关心', world: 4, syllables: ['care'], syllableTypes: ['r_controlled'], stress: [0], segments: [['c', 'k', '硬音 c'], ['are', 'air', 'R 控组合 are /ɛr/', 0, 'S']], focus: ['air'] },
  { word: 'chair', ipa: '/tʃɛr/', zh: '椅子', world: 4, syllables: ['chair'], syllableTypes: ['r_controlled'], stress: [0], segments: [['ch', 'ch', '清破擦 ch'], ['air', 'air', 'R 控组合 air /ɛr/', 0, 'S']], focus: ['air', 'ch'] },
  { word: 'coin', ipa: '/kɔɪn/', zh: '硬币', world: 4, syllables: ['coin'], syllableTypes: ['vowel_team'], stress: [0], segments: [['c', 'k', '硬音 c'], ['oi', 'oy', '双元音 oi /ɔɪ/', 0, 'S'], ['n', 'n', '前鼻音 n']], focus: ['oy'] },
  { word: 'boy', ipa: '/bɔɪ/', zh: '男孩', world: 4, syllables: ['boy'], syllableTypes: ['vowel_team'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['oy', 'oy', '词尾双元音 oy /ɔɪ/', 0, 'S']], focus: ['oy'] },
  { word: 'voice', ipa: '/vɔɪs/', zh: '声音', world: 4, syllables: ['voice'], syllableTypes: ['vowel_team'], stress: [0], segments: [['v', 'v', '咬下唇浊擦 v'], ['oi', 'oy', '双元音 oi /ɔɪ/', 0, 'S'], ['c', 's', '软音 c /s/'], ['e', null, '软化 c 静音 e', 0, 'X']], focus: ['oy', 'v'] },
  { word: 'now', ipa: '/naʊ/', zh: '现在', world: 4, syllables: ['now'], syllableTypes: ['vowel_team'], stress: [0], segments: [['n', 'n', '前鼻音 n'], ['ow', 'aw', '词尾双元音 ow /aʊ/', 0, 'S']], focus: ['aw'] },
  { word: 'cloud', ipa: '/klaʊd/', zh: '云', world: 4, syllables: ['cloud'], syllableTypes: ['vowel_team'], stress: [0], segments: [['c', 'k', '硬音 c'], ['l', 'l', '边音 l'], ['ou', 'aw', '词中双元音 ou /aʊ/', 0, 'S'], ['d', 'd', '浊爆破 d']], focus: ['aw'] },

  // ======================== WORLD 5 · 辅音组合与静音字母 (18 词) ========================
  { word: 'she', ipa: '/ʃiː/', zh: '她', world: 5, syllables: ['she'], syllableTypes: ['open'], stress: [0], segments: [['sh', 'sh', '圆唇清嘘 sh'], ['e', 'iy', '开音节长 e', 0, 'S']], focus: ['sh'] },
  { word: 'shadow', ipa: '/ˈʃædoʊ/', zh: '影子', world: 5, syllables: ['sha', 'dow'], syllableTypes: ['closed', 'vowel_team'], stress: [0], segments: [['sh', 'sh', '圆唇清嘘 sh', 0], ['a', 'ae', '梅花音 a', 0, 'S'], ['d', 'd', '浊爆破 d', 1], ['ow', 'ow', '词尾 ow /oʊ/', 1]], focus: ['sh', 'ow'] },
  { word: 'vision', ipa: '/ˈvɪʒən/', zh: '愿景 / 视力', world: 5, syllables: ['vi', 'sion'], syllableTypes: ['closed', 'schwa'], stress: [0], segments: [['v', 'v', '咬下唇浊擦 v', 0], ['i', 'ih', '短松 i', 0, 'S'], ['s', 'zh', '元音间 s 浊化 /ʒ/', 1], ['io', 'schwa', '弱读 Schwa', 1, 'W'], ['n', 'n', '前鼻音 n', 1]], focus: ['zh', 'schwa'] },
  { word: 'measure', ipa: '/ˈmɛʒɚ/', zh: '测量 / 措施', world: 5, syllables: ['mea', 'sure'], syllableTypes: ['closed', 'r_controlled'], stress: [0], segments: [['m', 'm', '双唇鼻音 m', 0], ['ea', 'eh', '短化 ea /ɛ/', 0, 'S'], ['s', 'zh', '-sure 腭化 /ʒ/', 1], ['ure', 'axr', '弱读卷舌 /ɚ/', 1, 'W']], focus: ['zh', 'axr'] },
  { word: 'watch', ipa: '/wɑːtʃ/', zh: '观看 / 手表', world: 5, syllables: ['watch'], syllableTypes: ['closed'], stress: [0], segments: [['w', 'w', '圆唇 w'], ['a', 'aa', 'w 后 a 读 /ɑː/', 0, 'S'], ['tch', 'ch', '短元音后 tch 拼 /tʃ/']], focus: ['ch'] },
  { word: 'jump', ipa: '/dʒʌmp/', zh: '跳跃', world: 5, syllables: ['jump'], syllableTypes: ['closed'], stress: [0], segments: [['j', 'jh', '浊破擦 /dʒ/'], ['u', 'ah', '短 u /ʌ/', 0, 'S'], ['m', 'm', '闭唇鼻音 m'], ['p', 'p', '清爆破 p']], focus: ['jh', 'ah'] },
  { word: 'bridge', ipa: '/bɹɪdʒ/', zh: '桥梁', world: 5, syllables: ['bridge'], syllableTypes: ['closed'], stress: [0], segments: [['b', 'b', '浊爆破 b'], ['r', 'r', '美式 R'], ['i', 'ih', '短 i', 0, 'S'], ['dge', 'jh', '短元音后 dge 拼 /dʒ/']], focus: ['jh'] },
  { word: 'jungle', ipa: '/ˈdʒʌŋɡəl/', zh: '丛林', world: 5, syllables: ['jun', 'gle'], syllableTypes: ['closed', 'consonant_le'], stress: [0], segments: [['j', 'jh', '浊破擦 /dʒ/', 0], ['u', 'ah', '短 u /ʌ/', 0, 'S'], ['n', 'ng', 'g 前后鼻音 /ŋ/', 0], ['g', 'g', '软腭浊音 g', 1], ['le', 'l', '辅音+le 音节 /əl/', 1, 'W']], focus: ['jh', 'ng'] },
  { word: 'sing', ipa: '/sɪŋ/', zh: '唱歌', world: 5, syllables: ['sing'], syllableTypes: ['closed'], stress: [0], segments: [['s', 's', '清擦 s'], ['i', 'ih', '短 i', 0, 'S'], ['ng', 'ng', '纯后鼻音 /ŋ/（不蹦 g）']], focus: ['ng'] },
  { word: 'strong', ipa: '/stɹɔːŋ/', zh: '强壮的', world: 5, syllables: ['strong'], syllableTypes: ['closed'], stress: [0], segments: [['s', 's', '清擦 s'], ['t', 't', '清爆破 t'], ['r', 'r', '美式 R'], ['o', 'ao', '圆唇 /ɔː/', 0, 'S'], ['ng', 'ng', '纯后鼻音 /ŋ/']], focus: ['ng', 'ao'] },
  { word: 'knight', ipa: '/naɪt/', zh: '骑士', world: 5, syllables: ['knight'], syllableTypes: ['vowel_team'], stress: [0], segments: [['kn', 'n', '静音 k 组合 kn'], ['igh', 'ay', '三字母长 i igh', 0, 'S'], ['t', 't', '清爆破 t']], focus: ['n', 'ay'], tip: '6 个字母只有 3 个音素：kn 发 /n/，igh 发 /aɪ/！' },
  { word: 'know', ipa: '/noʊ/', zh: '知道', world: 5, syllables: ['know'], syllableTypes: ['vowel_team'], stress: [0], segments: [['kn', 'n', '静音 k 组合 kn'], ['ow', 'ow', '词尾双元音 ow', 0, 'S']], focus: ['n', 'ow'] },
  { word: 'write', ipa: '/ɹaɪt/', zh: '写作', world: 5, syllables: ['write'], syllableTypes: ['magic_e'], stress: [0], segments: [['wr', 'r', '静音 w 组合 wr'], ['i', 'ay', 'Magic-E 长 i', 0, 'S'], ['t', 't', '清爆破 t'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['r', 'ay'] },
  { word: 'wrong', ipa: '/ɹɔːŋ/', zh: '错误的', world: 5, syllables: ['wrong'], syllableTypes: ['closed'], stress: [0], segments: [['wr', 'r', '静音 w 组合 wr'], ['o', 'ao', '圆唇 /ɔː/', 0, 'S'], ['ng', 'ng', '纯后鼻音 /ŋ/']], focus: ['r', 'ng'] },
  { word: 'thumb', ipa: '/θʌm/', zh: '大拇指', world: 5, syllables: ['thumb'], syllableTypes: ['closed'], stress: [0], segments: [['th', 'th_unvoiced', '清齿间 th'], ['u', 'ah', '短 u /ʌ/', 0, 'S'], ['mb', 'm', '词尾静音 b 组合 mb']], focus: ['th_unvoiced', 'm'] },
  { word: 'phone', ipa: '/foʊn/', zh: '电话', world: 5, syllables: ['phone'], syllableTypes: ['magic_e'], stress: [0], segments: [['ph', 'f', '希腊源组合 ph 发 /f/'], ['o', 'ow', 'Magic-E 长 o', 0, 'S'], ['n', 'n', '前鼻音 n'], ['e', null, 'Magic-E (静音)', 0, 'X']], focus: ['f', 'ow'] },
  { word: 'laugh', ipa: '/læf/', zh: '大笑', world: 5, syllables: ['laugh'], syllableTypes: ['closed'], stress: [0], segments: [['l', 'l', '清晰边音 l'], ['au', 'ae', '美音特例梅花音 /æ/', 0, 'S'], ['gh', 'f', '词尾 gh 发 /f/']], focus: ['f', 'ae'] },
  { word: 'echo', ipa: '/ˈɛkoʊ/', zh: '回声', world: 5, syllables: ['ech', 'o'], syllableTypes: ['closed', 'open'], stress: [0], segments: [['e', 'eh', '短 e', 0, 'S'], ['ch', 'k', '希腊词源 ch 发 /k/', 0], ['o', 'ow', '开音节长 o', 1]], focus: ['k', 'ow'] },

  // ======================== WORLD 6 · 多音节与 Schwa 革命 (24 词) ========================
  { word: 'about', ipa: '/əˈbaʊt/', zh: '关于', world: 6, syllables: ['a', 'bout'], syllableTypes: ['schwa', 'vowel_team'], stress: [1], segments: [['a', 'schwa', '词首弱化 Schwa /ə/', 0, 'W'], ['b', 'b', '浊爆破 b', 1], ['ou', 'aw', '重读双元音 ou', 1, 'S'], ['t', 't', '清爆破 t', 1]], focus: ['schwa', 'aw'], tip: '第一音节极轻一掠而过，把全部力量砸在 bout 上！' },
  { word: 'banana', ipa: '/bəˈnænə/', zh: '香蕉', world: 6, syllables: ['ba', 'na', 'na'], syllableTypes: ['schwa', 'closed', 'schwa'], stress: [1], segments: [['b', 'b', '浊爆破 b', 0], ['a', 'schwa', '弱化 Schwa /ə/', 0, 'W'], ['n', 'n', '前鼻音 n', 1], ['a', 'ae', '主重音梅花音 /æ/', 1, 'S'], ['n', 'n', '前鼻音 n', 2], ['a', 'schwa', '词尾弱化 Schwa /ə/', 2, 'W']], focus: ['schwa', 'ae'], tip: '三个字母 a 只有中间重读发 /æ/，首尾全弱化为 /ə/：da-DUM-da！' },
  { word: 'photographer', ipa: '/fəˈtɑːɡɹəfɚ/', zh: '摄影师', world: 6, syllables: ['pho', 'tog', 'ra', 'pher'], syllableTypes: ['schwa', 'closed', 'schwa', 'r_controlled'], stress: [1], segments: [['ph', 'f', '希腊组合 ph', 0], ['o', 'schwa', '弱化 Schwa /ə/', 0, 'W'], ['t', 't', '清爆破 t', 1], ['o', 'aa', '主重音美式 /ɑː/', 1, 'S'], ['g', 'g', '软腭浊音 g', 1], ['r', 'r', '美式 R', 2], ['a', 'schwa', '弱化 Schwa /ə/', 2, 'W'], ['ph', 'f', '希腊组合 ph', 3], ['er', 'axr', '词尾弱读 /ɚ/', 3, 'W']], focus: ['schwa', 'aa', 'axr'], tip: '4 个音节里有 3 个弱读音节，主重音落在第 2 音节 tog！' },
  { word: 'computer', ipa: '/kəmˈpjuːtɚ/', zh: '电脑', world: 6, syllables: ['com', 'pu', 'ter'], syllableTypes: ['schwa', 'open', 'r_controlled'], stress: [1], segments: [['c', 'k', '硬音 c', 0], ['o', 'schwa', '弱化 Schwa /ə/', 0, 'W'], ['m', 'm', '闭唇鼻音 m', 0], ['p', 'p', '清爆破 p', 1], ['u', 'uw', '开音节长 u /juː/', 1, 'S'], ['t', 't', '美音闪音 Flap T', 2], ['er', 'axr', '词尾弱读 /ɚ/', 2, 'W']], focus: ['schwa', 'uw', 'axr'], usFeature: 'Flap T' },
  { word: 'memory', ipa: '/ˈmɛməɹiː/', zh: '记忆', world: 6, syllables: ['mem', 'o', 'ry'], syllableTypes: ['closed', 'schwa', 'open'], stress: [0], segments: [['m', 'm', '双唇鼻音 m', 0], ['e', 'eh', '主重音短 e', 0, 'S'], ['m', 'm', '双唇鼻音 m', 0], ['o', 'schwa', '词中弱化 Schwa /ə/', 1, 'W'], ['r', 'r', '美式 R', 2], ['y', 'iy', '词尾 y 发 /iː/', 2]], focus: ['schwa', 'eh'] },
  { word: 'family', ipa: '/ˈfæməliː/', zh: '家庭', world: 6, syllables: ['fam', 'i', 'ly'], syllableTypes: ['closed', 'schwa', 'open'], stress: [0], segments: [['f', 'f', '清擦 f', 0], ['a', 'ae', '主重音梅花音', 0, 'S'], ['m', 'm', '双唇鼻音 m', 0], ['i', 'schwa', '弱化 Schwa /ə/', 1, 'W'], ['l', 'l', '边音 l', 2], ['y', 'iy', '词尾 y 发 /iː/', 2]], focus: ['schwa', 'ae'], tip: '美式口语极快时中间 Schwa 甚至近乎吞掉，读成两音节 fam-ly。' },
  { word: 'chocolate', ipa: '/ˈtʃɑːklət/', zh: '巧克力', world: 6, syllables: ['choc', 'o', 'late'], syllableTypes: ['closed', 'schwa', 'schwa'], stress: [0], segments: [['ch', 'ch', '清破擦 ch', 0], ['o', 'aa', '主重音美式 /ɑː/', 0, 'S'], ['c', 'k', '硬音 c', 0], ['o', null, '美音常吞掉中间 o', 1, 'X'], ['l', 'l', '边音 l', 2], ['a', 'schwa', '弱化 Schwa /ə/', 2, 'W'], ['t', 't', '清爆破 t', 2], ['e', null, '词尾静音 e', 2, 'X']], focus: ['schwa', 'ch'], tip: '千万别念成“巧-克-雷特”！词尾 -late 在这里弱化为 /lət/。' },
  { word: 'hospital', ipa: '/ˈhɑːspɪtəl/', zh: '医院', world: 6, syllables: ['hos', 'pi', 'tal'], syllableTypes: ['closed', 'closed', 'schwa'], stress: [0], segments: [['h', 'h', '轻呼气 h', 0], ['o', 'aa', '主重音美式 /ɑː/', 0, 'S'], ['s', 's', '清擦 s', 0], ['p', 'p', '不送气 p', 1], ['i', 'ih', '短松 i', 1], ['t', 't', '美音闪音 Flap T', 2], ['a', 'schwa', '弱化 Schwa /ə/', 2, 'W'], ['l', 'l', '词尾 Dark L', 2]], focus: ['schwa', 'aa'], usFeature: 'Flap T + Dark L' },
  { word: 'develop', ipa: '/dɪˈvɛləp/', zh: '发展 / 开发', world: 6, syllables: ['de', 'vel', 'op'], syllableTypes: ['open', 'closed', 'schwa'], stress: [1], segments: [['d', 'd', '浊爆破 d', 0], ['e', 'ih', '非重读弱化 /ɪ/', 0], ['v', 'v', '咬下唇浊擦 v', 1], ['e', 'eh', '主重音短 e', 1, 'S'], ['l', 'l', '边音 l', 1], ['o', 'schwa', '弱化 Schwa /ə/', 2, 'W'], ['p', 'p', '清爆破 p', 2]], focus: ['schwa', 'v'] },
  { word: 'tomorrow', ipa: '/təˈmɑːɹoʊ/', zh: '明天', world: 6, syllables: ['to', 'mor', 'row'], syllableTypes: ['schwa', 'r_controlled', 'vowel_team'], stress: [1], segments: [['t', 't', '清爆破 t', 0], ['o', 'schwa', '词首弱化 Schwa /ə/', 0, 'W'], ['m', 'm', '双唇鼻音 m', 1], ['o', 'aa', '主重音美式 /ɑː/', 1, 'S'], ['r', 'r', '美式 R', 1], ['r', null, '双写 r 合并', 2, 'X'], ['ow', 'ow', '词尾 ow /oʊ/', 2]], focus: ['schwa', 'ow'] },
  { word: 'umbrella', ipa: '/ʌmˈbɹɛlə/', zh: '雨伞', world: 6, syllables: ['um', 'brel', 'la'], syllableTypes: ['closed', 'closed', 'schwa'], stress: [1], segments: [['u', 'ah', '短 u /ʌ/', 0], ['m', 'm', '闭唇鼻音 m', 0], ['b', 'b', '浊爆破 b', 1], ['r', 'r', '美式 R', 1], ['e', 'eh', '主重音短 e', 1, 'S'], ['l', 'l', '边音 l', 1], ['l', null, '双写 l 合并', 2, 'X'], ['a', 'schwa', '词尾弱化 Schwa /ə/', 2, 'W']], focus: ['schwa', 'ah'] },
  { word: 'calendar', ipa: '/ˈkæləndɚ/', zh: '日历', world: 6, syllables: ['cal', 'en', 'dar'], syllableTypes: ['closed', 'schwa', 'r_controlled'], stress: [0], segments: [['c', 'k', '硬音 c', 0], ['a', 'ae', '主重音梅花音', 0, 'S'], ['l', 'l', '边音 l', 0], ['e', 'schwa', '弱化 Schwa /ə/', 1, 'W'], ['n', 'n', '前鼻音 n', 1], ['d', 'd', '浊爆破 d', 2], ['ar', 'axr', '词尾 -ar 弱化 /ɚ/', 2, 'W']], focus: ['schwa', 'axr'] },
  { word: 'adventure', ipa: '/ædˈvɛntʃɚ/', zh: '冒险', world: 6, syllables: ['ad', 'ven', 'ture'], syllableTypes: ['closed', 'closed', 'r_controlled'], stress: [1], segments: [['a', 'ae', '梅花音 a', 0], ['d', 'd', '浊爆破 d', 0], ['v', 'v', '咬下唇 v', 1], ['e', 'eh', '主重音短 e', 1, 'S'], ['n', 'n', '前鼻音 n', 1], ['t', 'ch', '-ture 腭化 /tʃ/', 2], ['ure', 'axr', '弱读卷舌 /ɚ/', 2, 'W']], focus: ['ch', 'axr', 'v'] },
  { word: 'decision', ipa: '/dɪˈsɪʒən/', zh: '决定', world: 6, syllables: ['de', 'ci', 'sion'], syllableTypes: ['open', 'closed', 'schwa'], stress: [1], segments: [['d', 'd', '浊爆破 d', 0], ['e', 'ih', '非重读短 i', 0], ['c', 's', 'i 前软音 c /s/', 1], ['i', 'ih', '主重音短 i', 1, 'S'], ['s', 'zh', '-sion 浊化 /ʒ/', 2], ['io', 'schwa', '弱化 Schwa /ə/', 2, 'W'], ['n', 'n', '前鼻音 n', 2]], focus: ['zh', 'schwa'] },
  { word: 'station', ipa: '/ˈsteɪʃən/', zh: '车站', world: 6, syllables: ['sta', 'tion'], syllableTypes: ['open', 'schwa'], stress: [0], segments: [['s', 's', '清擦 s', 0], ['t', 't', '不送气 t', 0], ['a', 'ey', '开音节长 a /eɪ/', 0, 'S'], ['ti', 'sh', '-tion 中 ti 读 /ʃ/', 1], ['o', 'schwa', '弱化 Schwa /ə/', 1, 'W'], ['n', 'n', '前鼻音 n', 1]], focus: ['sh', 'schwa', 'ey'] },
  { word: 'information', ipa: '/ˌɪnfɚˈmeɪʃən/', zh: '信息', world: 6, syllables: ['in', 'for', 'ma', 'tion'], syllableTypes: ['closed', 'r_controlled', 'open', 'schwa'], stress: [2], segments: [['i', 'ih', '短 i', 0], ['n', 'n', '前鼻音 n', 0], ['f', 'f', '清擦 f', 1], ['or', 'axr', '非重读弱化 /ɚ/', 1, 'W'], ['m', 'm', '双唇鼻音 m', 2], ['a', 'ey', '-tion 前主重音 /eɪ/', 2, 'S'], ['ti', 'sh', 'ti 读 /ʃ/', 3], ['o', 'schwa', '弱化 Schwa /ə/', 3, 'W'], ['n', 'n', '前鼻音 n', 3]], focus: ['schwa', 'axr', 'sh'], tip: '黄金定律：所有 -tion 结尾长词，主重音恒落在 -tion 前面那个音节！' },
  { word: 'condition', ipa: '/kənˈdɪʃən/', zh: '条件 / 状态', world: 6, syllables: ['con', 'di', 'tion'], syllableTypes: ['schwa', 'closed', 'schwa'], stress: [1], segments: [['c', 'k', '硬音 c', 0], ['o', 'schwa', '前缀 con- 弱化 /ə/', 0, 'W'], ['n', 'n', '前鼻音 n', 0], ['d', 'd', '浊爆破 d', 1], ['i', 'ih', '-tion 前主重音 /ɪ/', 1, 'S'], ['ti', 'sh', 'ti 读 /ʃ/', 2], ['o', 'schwa', '弱化 Schwa /ə/', 2, 'W'], ['n', 'n', '前鼻音 n', 2]], focus: ['schwa', 'sh'] },
  { word: 'together', ipa: '/təˈɡɛðɚ/', zh: '一起', world: 6, syllables: ['to', 'ge', 'ther'], syllableTypes: ['schwa', 'closed', 'r_controlled'], stress: [1], segments: [['t', 't', '清爆破 t', 0], ['o', 'schwa', '词首弱化 Schwa /ə/', 0, 'W'], ['g', 'g', '硬音 g', 1], ['e', 'eh', '主重音短 e', 1, 'S'], ['th', 'th_voiced', '词中浊齿间 /ð/', 2], ['er', 'axr', '词尾弱读 /ɚ/', 2, 'W']], focus: ['schwa', 'th_voiced', 'axr'] },
  { word: 'remember', ipa: '/ɹɪˈmɛmbɚ/', zh: '记得', world: 6, syllables: ['re', 'mem', 'ber'], syllableTypes: ['open', 'closed', 'r_controlled'], stress: [1], segments: [['r', 'r', '美式 R', 0], ['e', 'ih', '前缀 re- 弱读 /ɪ/', 0], ['m', 'm', '双唇鼻音 m', 1], ['e', 'eh', '主重音短 e', 1, 'S'], ['m', 'm', '闭唇鼻音 m', 1], ['b', 'b', '浊爆破 b', 2], ['er', 'axr', '词尾弱读 /ɚ/', 2, 'W']], focus: ['axr', 'eh'] },
  { word: 'important', ipa: '/ɪmˈpɔrtənt/', zh: '重要的', world: 6, syllables: ['im', 'por', 'tant'], syllableTypes: ['closed', 'r_controlled', 'schwa'], stress: [1], segments: [['i', 'ih', '短 i', 0], ['m', 'm', '闭唇鼻音 m', 0], ['p', 'p', '清爆破 p', 1], ['or', 'or', '主重音 R 控 /ɔr/', 1, 'S'], ['t', 't', '美音常喉塞化 t', 2], ['a', 'schwa', '弱化 Schwa /ə/', 2, 'W'], ['n', 'n', '前鼻音 n', 2], ['t', 't', '词尾轻 t', 2]], focus: ['schwa', 'or'], usFeature: 'Glottal Stop T' },
  { word: 'problem', ipa: '/ˈpɹɑːbləm/', zh: '问题', world: 6, syllables: ['prob', 'lem'], syllableTypes: ['closed', 'schwa'], stress: [0], segments: [['p', 'p', '清爆破 p', 0], ['r', 'r', '美式 R', 0], ['o', 'aa', '主重音美式 /ɑː/', 0, 'S'], ['b', 'b', '浊爆破 b', 0], ['l', 'l', '边音 l', 1], ['e', 'schwa', '弱化 Schwa /ə/', 1, 'W'], ['m', 'm', '词尾闭唇 m', 1]], focus: ['schwa', 'aa'] },
  { word: 'table', ipa: '/ˈteɪbəl/', zh: '桌子', world: 6, syllables: ['ta', 'ble'], syllableTypes: ['open', 'consonant_le'], stress: [0], segments: [['t', 't', '清爆破 t', 0], ['a', 'ey', '开音节长 a /eɪ/', 0, 'S'], ['b', 'b', '浊爆破 b', 1], ['l', 'l', '辅音+le 暗音节 /əl/', 1, 'W'], ['e', null, '辅音+le 静音 e', 1, 'X']], focus: ['ey', 'l'], tip: '遇到词尾“辅音+le”，从倒数第三个字母前直接切开！' },
  { word: 'apple', ipa: '/ˈæpəl/', zh: '苹果', world: 6, syllables: ['ap', 'ple'], syllableTypes: ['closed', 'consonant_le'], stress: [0], segments: [['a', 'ae', '闭音节梅花音', 0, 'S'], ['p', 'p', '双写保留前音节短音', 0], ['p', null, '双写 p 合并', 1, 'X'], ['l', 'l', '辅音+le 音节 /əl/', 1, 'W'], ['e', null, '辅音+le 静音 e', 1, 'X']], focus: ['ae', 'l'] },
  { word: 'animal', ipa: '/ˈænəməl/', zh: '动物', world: 6, syllables: ['an', 'i', 'mal'], syllableTypes: ['closed', 'schwa', 'schwa'], stress: [0], segments: [['a', 'ae', '主重音梅花音', 0, 'S'], ['n', 'n', '前鼻音 n', 0], ['i', 'schwa', '弱化 Schwa /ə/', 1, 'W'], ['m', 'm', '双唇鼻音 m', 2], ['a', 'schwa', '弱化 Schwa /ə/', 2, 'W'], ['l', 'l', '词尾 Dark L', 2]], focus: ['schwa', 'ae'] },
];

export const US_WORDS: WordEntry[] = COMPACT_WORDS.map(buildWord);

export const MULTISYLLABLE_WORDS: WordEntry[] = US_WORDS.filter(
  (w) => w.syllables.length >= 2,
);
