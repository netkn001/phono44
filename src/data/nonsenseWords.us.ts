import type { NonsenseWordEntry, WordSegment } from '../types/phonetics';

type CompactSeg = [string, string | null, string, number?, ('S' | 'W' | 'X')?];

interface CompactNonsense {
  word: string;
  ipa: string;
  applePhon: string;
  world: 1 | 2 | 3 | 4 | 5 | 6;
  syllables: string[];
  segments: CompactSeg[];
  distractors: [string, string, string];
  explain: string;
}

function makeNonsense(c: CompactNonsense): NonsenseWordEntry {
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
    applePhon: c.applePhon,
    world: c.world,
    syllables: c.syllables,
    segments,
    distractorIpas: c.distractors,
    audioFile: `/audio/us/nonsense/${id}.mp3`,
    decodeExplain: c.explain,
  };
}

/**
 * Phono44 · 30 个符合英语音系合法性（Phonotactics）的假词库
 * 专门用于检验学习者是否真正掌握了自然拼读解码规则，而非靠“眼熟”死记硬背。
 */
const COMPACT_NONSENSE: CompactNonsense[] = [
  // World 1
  { word: 'sheeb', ipa: '/ʃiːb/', applePhon: 'S1IYb', world: 1, syllables: ['sheeb'], segments: [['sh', 'sh', '组合 sh'], ['ee', 'iy', '长元音 ee', 0, 'S'], ['b', 'b', '浊爆破 b']], distractors: ['/ʃɪb/', '/tʃiːb/', '/siːb/'], explain: 'sh 发 /ʃ/，ee 稳定发长紧元音 /iː/，词尾浊音 b 发 /b/。' },
  { word: 'shib', ipa: '/ʃɪb/', applePhon: 'S1IHb', world: 1, syllables: ['shib'], segments: [['sh', 'sh', '组合 sh'], ['i', 'ih', '闭音节短 i', 0, 'S'], ['b', 'b', '浊爆破 b']], distractors: ['/ʃiːb/', '/ʃaɪb/', '/tʃɪb/'], explain: '单个 i 夹在辅音闭音节内，发放松短音 /ɪ/。' },
  { word: 'thip', ipa: '/θɪp/', applePhon: 'T1IHp', world: 1, syllables: ['thip'], segments: [['th', 'th_unvoiced', '清齿间 th'], ['i', 'ih', '闭音节短 i', 0, 'S'], ['p', 'p', '清爆破 p']], distractors: ['/sɪp/', '/θiːp/', '/ðɪp/'], explain: '词首实词模式 th 发清齿间 /θ/，闭音节 i 发 /ɪ/。' },
  { word: 'vash', ipa: '/væʃ/', applePhon: 'v1AES', world: 1, syllables: ['vash'], segments: [['v', 'v', '咬下唇 v'], ['a', 'ae', '闭音节梅花音 a', 0, 'S'], ['sh', 'sh', '词尾 sh']], distractors: ['/wæʃ/', '/vɛʃ/', '/veɪʃ/'], explain: 'v 咬下唇发 /v/，闭音节单字母 a 发大开口 /æ/。' },
  { word: 'wesh', ipa: '/wɛʃ/', applePhon: 'w1EHS', world: 1, syllables: ['wesh'], segments: [['w', 'w', '圆唇 w'], ['e', 'eh', '闭音节短 e', 0, 'S'], ['sh', 'sh', '词尾 sh']], distractors: ['/vɛʃ/', '/wæʃ/', '/wiːʃ/'], explain: 'w 圆唇发 /w/，闭音节单字母 e 发自然短音 /ɛ/。' },
  { word: 'roop', ipa: '/ruːp/', applePhon: 'r1UWp', world: 1, syllables: ['roop'], segments: [['r', 'r', '美式悬空 R'], ['oo', 'uw', '长元音 oo', 0, 'S'], ['p', 'p', '清爆破 p']], distractors: ['/luːp/', '/rʊp/', '/roʊp/'], explain: '词首 r 撅嘴悬空发 /r/，oo 在 p 前典型发紧圆长音 /uː/。' },

  // World 2
  { word: 'brip', ipa: '/brɪp/', applePhon: 'br1IHp', world: 2, syllables: ['brip'], segments: [['b', 'b', '浊爆破 b'], ['r', 'r', '辅音丛 R'], ['i', 'ih', '闭音节短 i', 0, 'S'], ['p', 'p', '清爆破 p']], distractors: ['/blɪp/', '/briːp/', '/prɪp/'], explain: '辅音丛 br 紧连不加元音，闭音节 i 发 /ɪ/。' },
  { word: 'crump', ipa: '/krʌmp/', applePhon: 'kr1UXmp', world: 2, syllables: ['crump'], segments: [['c', 'k', '硬音 c'], ['r', 'r', '辅音丛 R'], ['u', 'ah', '闭音节短 u', 0, 'S'], ['m', 'm', '鼻音 m'], ['p', 'p', '清爆破 p']], distractors: ['/kruːmp/', '/krʊmp/', '/ɡrʌmp/'], explain: 'c 在辅音前发 /k/，闭音节短 u 发 /ʌ/，收尾 mp 闭唇轻爆。' },
  { word: 'glast', ipa: '/ɡlæst/', applePhon: 'gl1AEst', world: 2, syllables: ['glast'], segments: [['g', 'g', '硬音 g'], ['l', 'l', '边音 l'], ['a', 'ae', '美音闭音节梅花音', 0, 'S'], ['s', 's', '清擦 s'], ['t', 't', '清爆破 t']], distractors: ['/ɡræst/', '/ɡlɛst/', '/ɡleɪst/'], explain: '美音在 st 辅音丛前字母 a 仍保持地道梅花音 /æ/。' },
  { word: 'plond', ipa: '/plɑːnd/', applePhon: 'pl1AAnd', world: 2, syllables: ['plond'], segments: [['p', 'p', '清爆破 p'], ['l', 'l', '边音 l'], ['o', 'aa', '美音短 o /ɑː/', 0, 'S'], ['n', 'n', '前鼻音 n'], ['d', 'd', '浊爆破 d']], distractors: ['/ploʊnd/', '/plʌnd/', '/blɑːnd/'], explain: '美音闭音节短 o 发大开口不圆唇 /ɑː/。' },
  { word: 'frent', ipa: '/frɛnt/', applePhon: 'fr1EHnt', world: 2, syllables: ['frent'], segments: [['f', 'f', '清擦 f'], ['r', 'r', '辅音丛 R'], ['e', 'eh', '闭音节短 e', 0, 'S'], ['n', 'n', '前鼻音 n'], ['t', 't', '清爆破 t']], distractors: ['/frænt/', '/friːnt/', '/flɛnt/'], explain: '闭音节 e 在 nt 前稳定发短音 /ɛ/。' },

  // World 3
  { word: 'plake', ipa: '/pleɪk/', applePhon: 'pl1EYk', world: 3, syllables: ['plake'], segments: [['p', 'p', '清爆破 p'], ['l', 'l', '边音 l'], ['a', 'ey', 'Magic-E 长 a', 0, 'S'], ['k', 'k', '清爆破 k'], ['e', null, 'Magic-E 静音', 0, 'X']], distractors: ['/plæk/', '/plɛk/', '/pleɪkiː/'], explain: '典型 Magic-E（a_e）：末尾 e 静音并把前面 a 推成长双元音 /eɪ/。' },
  { word: 'stroight', ipa: '/straɪt/', applePhon: 'str1AYt', world: 3, syllables: ['stroight'], segments: [['s', 's', '清擦 s'], ['t', 't', '不送气 t'], ['r', 'r', '三辅音丛 R'], ['o', null, '装饰字母(仅作辨识测试) — 改拼为 strigh?', 0, 'X'], ['igh', 'ay', '三字母长 i', 0, 'S'], ['t', 't', '清爆破 t']], distractors: ['/strɔɪt/', '/striːt/', '/stroʊt/'], explain: '注：保留更标准的 igh 规则词请看下方的 strigh/spreek。' },
  { word: 'spreek', ipa: '/spriːk/', applePhon: 'spr1IYk', world: 3, syllables: ['spreek'], segments: [['s', 's', '清擦 s'], ['p', 'p', '不送气 p'], ['r', 'r', '三辅音丛 R'], ['ee', 'iy', '长元音组合 ee', 0, 'S'], ['k', 'k', '清爆破 k']], distractors: ['/sprɪk/', '/spreɪk/', '/splɪk/'], explain: '三辅音丛 spr 一气呵成 + ee 稳定发长紧音 /iː/。' },
  { word: 'droam', ipa: '/droʊm/', applePhon: 'dr1OWm', world: 3, syllables: ['droam'], segments: [['d', 'd', '浊爆破 d'], ['r', 'r', '美式 R'], ['oa', 'ow', '词中 oa 发 /oʊ/', 0, 'S'], ['m', 'm', '闭唇鼻音 m']], distractors: ['/drɔːm/', '/drɑːm/', '/draʊm/'], explain: '词中元音战队 oa 稳定发动态收圆双元音 /oʊ/，词尾闭唇收 /m/。' },
  { word: 'flube', ipa: '/fluːb/', applePhon: 'fl1UWb', world: 3, syllables: ['flube'], segments: [['f', 'f', '清擦 f'], ['l', 'l', '边音 l'], ['u', 'uw', 'Magic-E 长 u', 0, 'S'], ['b', 'b', '浊爆破 b'], ['e', null, 'Magic-E 静音', 0, 'X']], distractors: ['/flʌb/', '/flʊb/', '/fljuːb/'], explain: 'l 后的 Magic-E u_e 在美音中直接发紧圆长音 /uː/（不带 /j/）。' },
  { word: 'blighten', ipa: '/ˈblaɪtən/', applePhon: 'bl1AYtAXn', world: 3, syllables: ['bligh', 'ten'], segments: [['b', 'b', '浊爆破 b', 0], ['l', 'l', '边音 l', 0], ['igh', 'ay', '三字母长 i igh', 0, 'S'], ['t', 't', '清爆破 t', 1], ['e', 'schwa', '词尾弱化 Schwa', 1, 'W'], ['n', 'n', '前鼻音 n', 1]], distractors: ['/ˈblɪtən/', '/ˈbleɪtən/', '/ˈblɑːtən/'], explain: 'igh 发 /aɪ/（gh 静音），尾音节 -ten 弱化为 /tən/。' },

  // World 4
  { word: 'flound', ipa: '/flaʊnd/', applePhon: 'fl1AWnd', world: 4, syllables: ['flound'], segments: [['f', 'f', '清擦 f'], ['l', 'l', '边音 l'], ['ou', 'aw', '词中双元音 ou', 0, 'S'], ['n', 'n', '前鼻音 n'], ['d', 'd', '浊爆破 d']], distractors: ['/floʊnd/', '/fluːnd/', '/flʌnd/'], explain: 'nd 前的 ou 典型发大开口滑圆双元音 /aʊ/（同 sound / found）。' },
  { word: 'smerp', ipa: '/smɝːp/', applePhon: 'sm1UXrp', world: 4, syllables: ['smerp'], segments: [['s', 's', '清擦 s'], ['m', 'm', '鼻音 m'], ['er', 'er', '重读 R 控 er /ɝː/', 0, 'S'], ['p', 'p', '清爆破 p']], distractors: ['/smɛp/', '/smɑrp/', '/smɔrp/'], explain: '单音节重读 er 恒发美式卷舌央元音 /ɝː/。' },
  { word: 'glorst', ipa: '/ɡlɔrst/', applePhon: 'gl1AOrst', world: 4, syllables: ['glorst'], segments: [['g', 'g', '硬音 g'], ['l', 'l', '边音 l'], ['or', 'or', '圆唇 R 控 or /ɔr/', 0, 'S'], ['s', 's', '清擦 s'], ['t', 't', '清爆破 t']], distractors: ['/ɡlɑrst/', '/ɡlɝːst/', '/ɡloʊst/'], explain: '重读 or 发圆唇卷舌 /ɔr/（同 storm / sport）。' },
  { word: 'broin', ipa: '/brɔɪn/', applePhon: 'br1OYn', world: 4, syllables: ['broin'], segments: [['b', 'b', '浊爆破 b'], ['r', 'r', '美式 R'], ['oi', 'oy', '双元音 oi /ɔɪ/', 0, 'S'], ['n', 'n', '前鼻音 n']], distractors: ['/broʊn/', '/braɪn/', '/braʊn/'], explain: '词中双元音 oi 稳定发 /ɔɪ/（同 coin / join）。' },
  { word: 'shair', ipa: '/ʃɛr/', applePhon: 'S1EHr', world: 4, syllables: ['shair'], segments: [['sh', 'sh', '组合 sh'], ['air', 'air', 'R 控 air /ɛr/', 0, 'S']], distractors: ['/ʃiːr/', '/ʃɑr/', '/tʃɛr/'], explain: 'air 组合稳定发美式卷舌 /ɛr/（同 chair / hair）。' },

  // World 5
  { word: 'knarp', ipa: '/nɑrp/', applePhon: 'n1AArp', world: 5, syllables: ['knarp'], segments: [['kn', 'n', '静音 k 组合 kn'], ['ar', 'ar', '美式 R 控 ar /ɑr/', 0, 'S'], ['p', 'p', '清爆破 p']], distractors: ['/knɑrp/', '/nɔrp/', '/nɝːp/'], explain: '词首 kn 中 k 完全静音，ar 发大开口卷舌 /ɑr/。' },
  { word: 'wroath', ipa: '/roʊθ/', applePhon: 'r1OWT', world: 5, syllables: ['wroath'], segments: [['wr', 'r', '静音 w 组合 wr'], ['oa', 'ow', '词中 oa 发 /oʊ/', 0, 'S'], ['th', 'th_unvoiced', '词尾清齿间 th']], distractors: ['/wroʊθ/', '/rɔːθ/', '/roʊs/'], explain: '词首 wr 中 w 静音只读 /r/，oa 发 /oʊ/，词尾 th 清齿间收尾。' },
  { word: 'phlink', ipa: '/flɪŋk/', applePhon: 'fl1IHNk', world: 5, syllables: ['phlink'], segments: [['ph', 'f', '组合 ph 发 /f/'], ['l', 'l', '边音 l'], ['i', 'ih', '短松 i', 0, 'S'], ['n', 'ng', 'k 前后鼻音 /ŋ/'], ['k', 'k', '清爆破 k']], distractors: ['/plɪŋk/', '/flɪnk/', '/fliːŋk/'], explain: '三重规则叠加：ph→/f/、闭音节 i→/ɪ/、k 前 n 同化为后鼻音 /ŋ/！' },
  { word: 'chumb', ipa: '/tʃʌm/', applePhon: 'C1UXm', world: 5, syllables: ['chumb'], segments: [['ch', 'ch', '清破擦 ch'], ['u', 'ah', '闭音节短 u', 0, 'S'], ['mb', 'm', '词尾静音 b 组合 mb']], distractors: ['/tʃʌmb/', '/ʃʌm/', '/tʃuːm/'], explain: '词尾 mb 中 b 完全不发音，闭唇收尾 /m/（同 thumb）。' },
  { word: 'jedge', ipa: '/dʒɛdʒ/', applePhon: 'J1EHJ', world: 5, syllables: ['jedge'], segments: [['j', 'jh', '浊破擦 j'], ['e', 'eh', '闭音节短 e', 0, 'S'], ['dge', 'jh', '短元音后 dge 发 /dʒ/']], distractors: ['/dʒiːdʒ/', '/tʃɛtʃ/', '/dʒɛdɡ/'], explain: '短元音后用 dge 锁定短音并收浊破擦音 /dʒ/（同 edge / bridge）。' },

  // World 6
  { word: 'chundle', ipa: '/ˈtʃʌndəl/', applePhon: 'C1UXndAXl', world: 6, syllables: ['chun', 'dle'], segments: [['ch', 'ch', '清破擦 ch', 0], ['u', 'ah', '闭音节短 u', 0, 'S'], ['n', 'n', '前鼻音 n', 0], ['d', 'd', '浊爆破 d', 1], ['l', 'l', '辅音+le 暗音节', 1, 'W'], ['e', null, '辅音+le 静音 e', 1, 'X']], distractors: ['/ˈtʃuːndəl/', '/ˈʃʌndəl/', '/tʃʌnˈdiːl/'], explain: '遇到词尾 dle 从倒数第三字母前切分：chun（闭音节重读）+ dle（弱读 /dəl/）。' },
  { word: 'bantion', ipa: '/ˈbænʃən/', applePhon: 'b1AEnSAXn', world: 6, syllables: ['ban', 'tion'], segments: [['b', 'b', '浊爆破 b', 0], ['a', 'ae', '-tion 前主重音 /æ/', 0, 'S'], ['n', 'n', '前鼻音 n', 0], ['ti', 'sh', 'ti 读 /ʃ/', 1], ['o', 'schwa', '弱化 Schwa', 1, 'W'], ['n', 'n', '前鼻音 n', 1]], distractors: ['/bænˈtaɪən/', '/ˈbeɪnʃən/', '/ˈbæntʃən/'], explain: '-tion 恒读 /ʃən/ 且把主重音锁定在前面的闭音节 ban 上。' },
  { word: 'pramble', ipa: '/ˈpræmbəl/', applePhon: 'pr1AEmbAXl', world: 6, syllables: ['pram', 'ble'], segments: [['p', 'p', '清爆破 p', 0], ['r', 'r', '美式 R', 0], ['a', 'ae', '主重音梅花音', 0, 'S'], ['m', 'm', '鼻音 m', 0], ['b', 'b', '浊爆破 b', 1], ['l', 'l', '辅音+le 音节', 1, 'W'], ['e', null, '辅音+le 静音 e', 1, 'X']], distractors: ['/ˈpreɪmbəl/', '/præmˈbiːl/', '/ˈplæmbəl/'], explain: '倒数第三字母前切出 ble 音节，前闭音节 pram 稳稳发梅花音 /æ/。' },
];

// 过滤掉临时注释项 stroight，替换为 100% 标准 igh 规则假词 strigh
const CLEAN_LIST = COMPACT_NONSENSE.map((item) =>
  item.word === 'stroight'
    ? {
        word: 'stright',
        ipa: '/straɪt/',
        applePhon: 'str1AYt',
        world: 3 as const,
        syllables: ['stright'],
        segments: [
          ['s', 's', '清擦 s'],
          ['t', 't', '不送气 t'],
          ['r', 'r', '三辅音丛 R'],
          ['igh', 'ay', '三字母长 i igh', 0, 'S'],
          ['t', 't', '清爆破 t'],
        ] as CompactSeg[],
        distractors: ['/strɪt/', '/striːt/', '/streɪt/'] as [string, string, string],
        explain: '三辅音丛 str + igh 发长 /aɪ/（gh 静音），和 bright / light 完全同构！',
      }
    : item,
);

export const NONSENSE_WORDS: NonsenseWordEntry[] = CLEAN_LIST.map(makeNonsense);
