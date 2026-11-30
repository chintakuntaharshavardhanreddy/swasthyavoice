import type { MedicalHighlight, MedicalHighlightCategory } from '../types/consultation.ts';

interface PatternRule {
  category: MedicalHighlightCategory;
  regex: RegExp;
  note: string;
}

const MEDICAL_PATTERNS: PatternRule[] = [
  {
    category: 'medicine',
    regex:
      /\b(paracetamol|dolo(?:\s*650)?|ibuprofen|aspirin|amoxicillin|penicillin|azithromycin|metformin|pantoprazole|omeprazole|cetirizine|ors|insulin|atorvastatin|amlodipine|crocin|combiflam|antacid)\b/gi,
    note: 'Verify exact medication name',
  },
  {
    category: 'dosage',
    regex:
      /\b(\d+(?:\.\d+)?\s*(?:mg|ml|mcg|g|grams?|tablets?|tabs?|capsules?|drops?|spoons?|teaspoons?)|twice\s+(?:a\s+)?day|once\s+(?:a\s+)?day|three\s+times\s+daily|every\s+\d+\s+hours?)\b/gi,
    note: 'Confirm dosage amount and frequency',
  },
  {
    category: 'allergy',
    regex: /\b(allerg(?:y|ic|ies)|rash|hives|swelling|reaction)\b|అలర్జీ|దద్దుర్లు/gi,
    note: 'Critical allergy information — verify explicitly',
  },
  {
    category: 'negation',
    regex:
      /\b(no\s+\w+|not\s+\w+|never|without|denies|denied|do\s+not|don't|haven't|hasn't)\b|లేదు|లేవు|కాదు|తీసుకోలేదు|రాలేదు/gi,
    note: 'Negation detected — confirm absence of symptom/action',
  },
  {
    category: 'duration',
    regex:
      /\b(\d+\s*(?:days?|hours?|weeks?|months?|years?)|one|two|three|four|five|six|seven)\s+(?:days?|hours?|weeks?|months?)\b|(?:మూడు|రెండు|నాలుగు|ఐదు|ఒక)\s*(?:రోజులుగా|రోజుల|గంటలుగా|వారాలుగా)/gi,
    note: 'Verify symptom onset and duration',
  },
  {
    category: 'severity',
    regex:
      /\b(severe|sharp|mild|moderate|intense|worsening|unbearable|burning|crampy|\d+\s*(?:out\s+of|\/)\s*10)\b|తీవ్రమైన|ఎక్కువగా|బాగా\s+నొప్పి|మంటగా/gi,
    note: 'Confirm pain/symptom severity',
  },
  {
    category: 'number',
    regex: /\b(\d+(?:\.\d+)?\s*(?:°f|°c|degrees?|bpm|mmhg|%|times)?)\b/gi,
    note: 'Double-check numerical value',
  },
];

export function detectCodeMixing(text: string): boolean {
  const hasTelugu = /[\u0C00-\u0C7F]/.test(text);
  const hasIndic = /[\u0900-\u0D7F]/.test(text);
  const hasEnglishWord = /\b[A-Za-z]{2,}\b/.test(text);
  return (hasTelugu || hasIndic) && hasEnglishWord;
}

export function extractLocalMedicalHighlights(
  originalText: string,
  translatedText: string,
): MedicalHighlight[] {
  const combined = `${originalText}\n${translatedText}`;
  const seen = new Set<string>();
  const highlights: MedicalHighlight[] = [];

  for (const rule of MEDICAL_PATTERNS) {
    const matches = combined.matchAll(rule.regex);
    for (const match of matches) {
      const value = match[0]?.trim();
      if (!value) continue;
      // Avoid duplicating pure numbers already covered by dosage/duration/severity
      const dedupeKey = `${rule.category}:${value.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      if (
        rule.category === 'number' &&
        highlights.some(
          (h) =>
            (h.category === 'dosage' || h.category === 'duration' || h.category === 'severity') &&
            h.text.toLowerCase().includes(value.toLowerCase()),
        )
      ) {
        continue;
      }
      seen.add(dedupeKey);
      highlights.push({
        text: value,
        category: rule.category,
        needsVerification: true,
        note: rule.note,
      });
    }
  }

  return highlights;
}

export function mergeMedicalHighlights(
  aiHighlights: MedicalHighlight[],
  localHighlights: MedicalHighlight[],
): MedicalHighlight[] {
  const merged: MedicalHighlight[] = [];
  const seen = new Set<string>();

  for (const item of [...aiHighlights, ...localHighlights]) {
    const key = `${item.category}:${item.text.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({
      ...item,
      text: item.text.trim(),
      needsVerification: item.needsVerification ?? true,
    });
  }

  return merged;
}

export function getHighlightCategoryMeta(category: MedicalHighlightCategory): {
  label: string;
  accentClass: string;
} {
  switch (category) {
    case 'allergy':
      return {
        label: 'Allergy',
        accentClass: 'bg-rose-50 text-rose-800 border-rose-200',
      };
    case 'medicine':
      return {
        label: 'Medicine',
        accentClass: 'bg-sky-50 text-sky-800 border-sky-200',
      };
    case 'dosage':
      return {
        label: 'Dosage',
        accentClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      };
    case 'negation':
      return {
        label: 'Negation',
        accentClass: 'bg-amber-50 text-amber-900 border-amber-200',
      };
    case 'duration':
      return {
        label: 'Duration',
        accentClass: 'bg-teal-50 text-teal-800 border-teal-200',
      };
    case 'severity':
      return {
        label: 'Severity',
        accentClass: 'bg-orange-50 text-orange-800 border-orange-200',
      };
    case 'number':
    default:
      return {
        label: 'Number',
        accentClass: 'bg-slate-100 text-slate-800 border-slate-200',
      };
  }
}
