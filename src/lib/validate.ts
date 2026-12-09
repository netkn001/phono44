import { US_PHONEMES, PHONEME_MAP } from '../data/phonemes.us';
import { US_WORDS, MULTISYLLABLE_WORDS } from '../data/words.us';
import { MINIMAL_PAIR_GROUPS } from '../data/minimalPairs.us';
import { US_PHONICS_RULES } from '../data/rules.us';
import { NONSENSE_WORDS } from '../data/nonsenseWords.us';
import { CONNECTED_SPEECH_PHRASES } from '../data/connectedSpeech';
import { DECODABLE_STORIES } from '../data/stories';
import { UK_PHONEME_OVERRIDES, UK_WORD_IPA_MAP } from '../data/accentDiffs.uk';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  stats: {
    totalPhonemes: number;
    vowels: number;
    consonants: number;
    world1Phonemes: number;
    coveredPhonemesInWords: number;
    totalRules: number;
    totalWords: number;
    multiSyllableWords: number;
    minimalPairGroups: number;
    minimalPairItems: number;
    nonsenseWords: number;
    connectedSpeechPhrases: number;
    decodableStories: number;
    storySentences: number;
    ukPhonemeOverrides: number;
    ukWordDiffs: number;
  };
}

export function validatePhoneticDataset(): ValidationResult {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const coveredPhonemes = new Set<string>();

  let vowels = 0;
  let consonants = 0;
  let world1Phonemes = 0;

  for (const p of US_PHONEMES) {
    if (seenIds.has(p.id)) {
      errors.push(`Duplicate phoneme id: ${p.id}`);
    }
    seenIds.add(p.id);
    if (p.isVowel) vowels += 1;
    else consonants += 1;
    if (p.world === 1) world1Phonemes += 1;
    if (p.confusableWith && !PHONEME_MAP[p.confusableWith]) {
      errors.push(`Phoneme ${p.id} references unknown confusableWith: ${p.confusableWith}`);
    }
    if (p.isVowel && !p.vowelCoord) {
      errors.push(`Vowel ${p.id} is missing vowelCoord`);
    }
    if (!p.isVowel && !p.consonantCoord) {
      errors.push(`Consonant ${p.id} is missing consonantCoord`);
    }
  }

  if (US_PHONEMES.length !== 44) {
    errors.push(`Expected 44 GA phonemes, got ${US_PHONEMES.length}`);
  }
  if (vowels !== 20 || consonants !== 24) {
    errors.push(`Expected 20 vowels + 24 consonants, got ${vowels} + ${consonants}`);
  }
  if (world1Phonemes !== 16) {
    errors.push(`Expected 16 World 1 phonemes, got ${world1Phonemes}`);
  }

  const seenRules = new Set<string>();
  for (const r of US_PHONICS_RULES) {
    if (seenRules.has(r.id)) errors.push(`Duplicate rule id: ${r.id}`);
    seenRules.add(r.id);
    if (r.phonemeId !== null && !PHONEME_MAP[r.phonemeId]) {
      errors.push(`Rule ${r.id} references unknown phonemeId: ${r.phonemeId}`);
    }
  }

  const seenWords = new Set<string>();
  for (const w of US_WORDS) {
    if (seenWords.has(w.id)) errors.push(`Duplicate word id: ${w.id}`);
    seenWords.add(w.id);

    const reconstructed = w.segments.map((s) => s.grapheme).join('');
    if (reconstructed.toLowerCase() !== w.word.toLowerCase()) {
      errors.push(
        `Word "${w.word}" segments join to "${reconstructed}" instead of "${w.word}"`,
      );
    }
    const sylJoined = w.syllables.join('');
    if (sylJoined.toLowerCase() !== w.word.toLowerCase()) {
      errors.push(
        `Word "${w.word}" syllables join to "${sylJoined}" instead of "${w.word}"`,
      );
    }
    for (const seg of w.segments) {
      if (seg.phonemeId !== null) {
        if (!PHONEME_MAP[seg.phonemeId]) {
          errors.push(`Word "${w.word}" references unknown phonemeId: ${seg.phonemeId}`);
        } else {
          coveredPhonemes.add(seg.phonemeId);
        }
      }
      if (seg.syllableIndex < 0 || seg.syllableIndex >= w.syllables.length) {
        errors.push(`Word "${w.word}" segment "${seg.grapheme}" has invalid syllableIndex ${seg.syllableIndex}`);
      }
    }
    for (const focusId of w.focusPhonemeIds) {
      if (!PHONEME_MAP[focusId]) {
        errors.push(`Word "${w.word}" references unknown focusPhonemeId: ${focusId}`);
      }
    }
  }

  for (const p of US_PHONEMES) {
    if (!coveredPhonemes.has(p.id)) {
      errors.push(`Phoneme "${p.id}" (${p.ipa}) is not covered in any US_WORDS segment`);
    }
  }

  let minimalPairItems = 0;
  for (const group of MINIMAL_PAIR_GROUPS) {
    if (!PHONEME_MAP[group.phonemeA] || !PHONEME_MAP[group.phonemeB]) {
      errors.push(`Minimal pair group ${group.id} references unknown phoneme`);
    }
    for (const item of group.items) {
      minimalPairItems += 1;
      if (item.phonemeA !== group.phonemeA || item.phonemeB !== group.phonemeB) {
        errors.push(`Minimal pair item ${item.id} phonemes mismatch group ${group.id}`);
      }
    }
  }

  const seenNonsense = new Set<string>();
  for (const nw of NONSENSE_WORDS) {
    if (seenNonsense.has(nw.id)) errors.push(`Duplicate nonsense word id: ${nw.id}`);
    seenNonsense.add(nw.id);
    const joined = nw.segments.map((s) => s.grapheme).join('');
    if (joined.toLowerCase() !== nw.word.toLowerCase()) {
      errors.push(`Nonsense "${nw.word}" segments join to "${joined}"`);
    }
    const sylJoined = nw.syllables.join('');
    if (sylJoined.toLowerCase() !== nw.word.toLowerCase()) {
      errors.push(`Nonsense "${nw.word}" syllables join to "${sylJoined}"`);
    }
    for (const seg of nw.segments) {
      if (seg.phonemeId !== null && !PHONEME_MAP[seg.phonemeId]) {
        errors.push(`Nonsense "${nw.word}" unknown phonemeId: ${seg.phonemeId}`);
      }
    }
  }

  // 校验 UK 差异映射、World 7 真实语流与可解码微故事
  for (const [pid] of Object.entries(UK_PHONEME_OVERRIDES)) {
    if (!PHONEME_MAP[pid]) {
      errors.push(`UK override references unknown phonemeId: ${pid}`);
    }
  }

  const seenSpeech = new Set<string>();
  for (const cs of CONNECTED_SPEECH_PHRASES) {
    if (seenSpeech.has(cs.id)) errors.push(`Duplicate connected speech id: ${cs.id}`);
    seenSpeech.add(cs.id);
    if (cs.tokens.length < 2) {
      errors.push(`Connected speech phrase ${cs.id} must have >= 2 tokens`);
    }
  }

  let storySentences = 0;
  for (const st of DECODABLE_STORIES) {
    for (const s of st.sentences) {
      storySentences += 1;
      for (const wid of s.highlightWordIds) {
        if (!seenWords.has(wid)) {
          errors.push(`Story ${st.id} sentence ${s.id} references unknown highlightWordId: ${wid}`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    stats: {
      totalPhonemes: US_PHONEMES.length,
      vowels,
      consonants,
      world1Phonemes,
      coveredPhonemesInWords: coveredPhonemes.size,
      totalRules: US_PHONICS_RULES.length,
      totalWords: US_WORDS.length,
      multiSyllableWords: MULTISYLLABLE_WORDS.length,
      minimalPairGroups: MINIMAL_PAIR_GROUPS.length,
      minimalPairItems,
      nonsenseWords: NONSENSE_WORDS.length,
      connectedSpeechPhrases: CONNECTED_SPEECH_PHRASES.length,
      decodableStories: DECODABLE_STORIES.length,
      storySentences,
      ukPhonemeOverrides: Object.keys(UK_PHONEME_OVERRIDES).length,
      ukWordDiffs: Object.keys(UK_WORD_IPA_MAP).length,
    },
  };
}
