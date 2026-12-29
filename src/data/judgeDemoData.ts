export interface RubricCitationItem {
  id: string;
  criterion: 'Correctness' | 'Approach' | 'Quality' | 'Edge cases' | 'Understanding';
  maxPoints: number;
  earnedPoints: number;
  badgeText: string;
  lineStart: number;
  lineEnd: number;
  finding: string;
  status: 'strong' | 'partial' | 'gap' | 'contradiction';
}

export interface QuizContradictionItem {
  question: string;
  candidateAnswer: string;
  codeEvidence: string;
  citedLines: string;
  severity: 'high' | 'medium';
}

export interface JudgeDemoCandidate {
  blindId: string;
  /** Shown ONLY inside the Résumé Baseline vs. MeritIQ side-by-side comparison — NEVER exposed during blind scoring */
  comparisonOnlyCollegeTier: 'Tier-3' | 'Elite';
  comparisonOnlyCollegeLabel: string;
  resumeBaselineStatus: 'Selected' | 'Rejected';
  resumeBaselineReason: string;
  meritStatus: 'IN' | 'OUT' | 'HOLD';
  meritLabel: string;
  meritScore: number | null;
  meritSummary: string;
  language: string;
  fileName: string;
  code: string;
  citations: RubricCitationItem[];
  rp4Hash: string;
  rp4Timestamp: string;
  rp4Event: string;
  flaggedForHumanReview: boolean;
  contradictions?: QuizContradictionItem[];
}

export const JUDGE_DEMO_ROLE = {
  title: 'Junior Python Dev — Duplicate Detection + Edge Cases',
  disclaimer: 'Simulated Shortlist — Not an Actual Hiring Decision',
  blindNotice:
    'College tier is displayed strictly in this side-by-side comparison demo. During MeritIQ blind scoring, full_name, college_name, and marks are stripped before AI rubric citation, Rings RP-4 hashing, and shortlist ranking.',
  rubricWeights: [
    { name: 'Correctness', weight: 30 },
    { name: 'Approach', weight: 25 },
    { name: 'Quality', weight: 15 },
    { name: 'Edge cases', weight: 15 },
    { name: 'Understanding', weight: 15 },
  ],
};

export const JUDGE_DEMO_CANDIDATES: JudgeDemoCandidate[] = [
  {
    blindId: 'A7F3',
    comparisonOnlyCollegeTier: 'Tier-3',
    comparisonOnlyCollegeLabel: 'Tier-3 Regional Engineering College',
    resumeBaselineStatus: 'Rejected',
    resumeBaselineReason: 'Auto-filtered by pedigree/tier screen & missing brand-name internships.',
    meritStatus: 'IN',
    meritLabel: '94% Selected (IN)',
    meritScore: 94,
    meritSummary:
      'O(n) order-preserving deduplication with Unicode NFC normalization, None-guards, and consistent Stage-2 authorship quiz reasoning.',
    language: 'python',
    fileName: 'dedupe_records.py',
    code: `import unicodedata
from typing import Iterable, List, Optional

def deduplicate_records(records: Optional[Iterable[object]]) -> List[str]:
    """Return unique canonicalized strings while preserving first-seen order."""
    if not records:
        return []

    seen: set[str] = set()
    unique_items: List[str] = []

    for raw in records:
        # Edge-case guardrails: None skip, whitespace trim, Unicode NFC & casefold
        if raw is None:
            continue
        text = str(raw).strip()
        if not text:
            continue
        canonical = unicodedata.normalize("NFC", text).casefold()
        if canonical not in seen:
            seen.add(canonical)
            unique_items.append(text)

    return unique_items`,
    citations: [
      {
        id: 'a7f3-correctness',
        criterion: 'Correctness',
        maxPoints: 30,
        earnedPoints: 29,
        badgeText: '29/30 passed',
        lineStart: 4,
        lineEnd: 24,
        finding:
          'Passes 14/14 visible + hidden unit tests including order preservation and repeated canonical strings.',
        status: 'strong',
      },
      {
        id: 'a7f3-approach',
        criterion: 'Approach',
        maxPoints: 25,
        earnedPoints: 24,
        badgeText: 'O(n) single pass',
        lineStart: 9,
        lineEnd: 22,
        finding:
          'Uses a hash set (`seen`) for O(1) average lookup and O(n) total runtime across 100k items (38ms).',
        status: 'strong',
      },
      {
        id: 'a7f3-quality',
        criterion: 'Quality',
        maxPoints: 15,
        earnedPoints: 14,
        badgeText: 'Clean & typed',
        lineStart: 1,
        lineEnd: 10,
        finding:
          'Explicit typing annotations, clear docstring, no input mutation, and readable variable naming.',
        status: 'strong',
      },
      {
        id: 'a7f3-edges',
        criterion: 'Edge cases',
        maxPoints: 15,
        earnedPoints: 12,
        badgeText: '4/5 handled',
        lineStart: 14,
        lineEnd: 19,
        finding:
          'Handles empty iterable, None entries, whitespace-only strings, and Unicode NFC/casefold collisions. Minor gap: nested dict objects stringify literally.',
        status: 'partial',
      },
      {
        id: 'a7f3-understanding',
        criterion: 'Understanding',
        maxPoints: 15,
        earnedPoints: 15,
        badgeText: '15/15 verified',
        lineStart: 19,
        lineEnd: 22,
        finding:
          'Stage-2 follow-up quiz confirmed exact understanding of why `.casefold()` outperforms `.lower()` for Unicode and why `seen` trades O(n) RAM for O(n) time.',
        status: 'strong',
      },
    ],
    rp4Hash: '9f84c2e1b7a048d3625e91f0c4a827d1e6b35f092c81a4e7d63b109c5f2a8e41',
    rp4Timestamp: '2026-12-29T10:14:22Z',
    rp4Event: 'quiz_verified',
    flaggedForHumanReview: false,
  },
  {
    blindId: 'C21B',
    comparisonOnlyCollegeTier: 'Elite',
    comparisonOnlyCollegeLabel: 'Elite Tier-1 Institute',
    resumeBaselineStatus: 'Selected',
    resumeBaselineReason: 'Fast-tracked by Tier-1 college brand name & high GPA filter.',
    meritStatus: 'OUT',
    meritLabel: '42% Out (OUT)',
    meritScore: 42,
    meritSummary:
      'O(n²) nested membership check times out on large inputs, crashes on None items, and fails Unicode/whitespace normalization.',
    language: 'python',
    fileName: 'dedupe_records.py',
    code: `def deduplicate_records(list):
    out = []
    for i in range(len(list)):
        found = False
        for j in range(len(out)):
            if list[i] == out[j]:
                found = True
        if not found:
            out.append(list[i])
    # Edge cases left unhandled: None, empty whitespace, case & Unicode
    if len(out) == 0:
        return []
    return out`,
    citations: [
      {
        id: 'c21b-correctness',
        criterion: 'Correctness',
        maxPoints: 30,
        earnedPoints: 14,
        badgeText: '6/14 passed',
        lineStart: 3,
        lineEnd: 9,
        finding:
          'Passes trivial ASCII lists only; fails case-insensitive, whitespace-padded, and None-containing test vectors.',
        status: 'gap',
      },
      {
        id: 'c21b-approach',
        criterion: 'Approach',
        maxPoints: 25,
        earnedPoints: 10,
        badgeText: 'O(n²) timeout',
        lineStart: 3,
        lineEnd: 8,
        finding:
          'Nested loop scans `out` linearly on every insertion without early break; exceeds 2000ms timeout at n = 50,000.',
        status: 'gap',
      },
      {
        id: 'c21b-quality',
        criterion: 'Quality',
        maxPoints: 15,
        earnedPoints: 9,
        badgeText: 'Built-in shadowed',
        lineStart: 1,
        lineEnd: 4,
        finding:
          'Parameter `list` shadows Python built-in `list`; no type annotations or defensive guard for non-sized iterables.',
        status: 'partial',
      },
      {
        id: 'c21b-edges',
        criterion: 'Edge cases',
        maxPoints: 15,
        earnedPoints: 3,
        badgeText: '1/5 handled',
        lineStart: 10,
        lineEnd: 13,
        finding:
          'Only handles empty list (`[]`). Raises `TypeError` on `None` input and keeps `"  API "` and `"api"` as separate entries.',
        status: 'gap',
      },
      {
        id: 'c21b-understanding',
        criterion: 'Understanding',
        maxPoints: 15,
        earnedPoints: 6,
        badgeText: '6/15 quiz',
        lineStart: 5,
        lineEnd: 7,
        finding:
          'Misstated worst-case complexity as O(n log n) and could not identify how hash-set canonicalization avoids quadratic scanning.',
        status: 'gap',
      },
    ],
    rp4Hash: '4d21e8c09a3b7f15e20488d61c9f3a7b50e4d281f9a6c307b81e2d45a60c9f12',
    rp4Timestamp: '2026-12-29T10:19:05Z',
    rp4Event: 'quiz_verified',
    flaggedForHumanReview: false,
  },
  {
    blindId: '9D40',
    comparisonOnlyCollegeTier: 'Elite',
    comparisonOnlyCollegeLabel: 'Elite Tier-1 Institute',
    resumeBaselineStatus: 'Selected',
    resumeBaselineReason: 'Fast-tracked by Tier-1 pedigree & keyword overlap.',
    meritStatus: 'HOLD',
    meritLabel: 'Review Pending (HOLD)',
    meritScore: 78,
    meritSummary:
      'Strong O(n) submitted code (88/100), but Stage-2 verification quiz contradicted the submitted algorithm — routed to Human Review Queue.',
    language: 'python',
    fileName: 'dedupe_records.py',
    code: `import unicodedata
from typing import Iterable, List, Optional

def deduplicate_records(items: Optional[Iterable[object]]) -> List[str]:
    if items is None:
        return []

    seen = set()
    ordered: List[str] = []

    for entry in items:
        if entry is None:
            continue
        cleaned = " ".join(str(entry).split())
        if not cleaned:
            continue
        key = unicodedata.normalize("NFC", cleaned).casefold()
        if key not in seen:
            seen.add(key)
            ordered.append(cleaned)

    return ordered`,
    citations: [
      {
        id: '9d40-correctness',
        criterion: 'Correctness',
        maxPoints: 30,
        earnedPoints: 27,
        badgeText: '13/14 passed',
        lineStart: 4,
        lineEnd: 22,
        finding:
          'Submitted code handles deduplication accurately and collapses internal whitespace cleanly.',
        status: 'strong',
      },
      {
        id: '9d40-approach',
        criterion: 'Approach',
        maxPoints: 25,
        earnedPoints: 22,
        badgeText: 'O(n) set lookup',
        lineStart: 8,
        lineEnd: 20,
        finding:
          'Code implements hash-set membership lookup (`seen = set()`) in a single linear pass.',
        status: 'strong',
      },
      {
        id: '9d40-quality',
        criterion: 'Quality',
        maxPoints: 15,
        earnedPoints: 13,
        badgeText: 'Clean structure',
        lineStart: 1,
        lineEnd: 10,
        finding: 'Readable typed signature and idiomatic whitespace normalization.',
        status: 'strong',
      },
      {
        id: '9d40-edges',
        criterion: 'Edge cases',
        maxPoints: 15,
        earnedPoints: 12,
        badgeText: '4/5 handled',
        lineStart: 14,
        lineEnd: 19,
        finding:
          'Covers None input, blank strings, internal multi-space collapse, and Unicode NFC casefolding on lines 14–19.',
        status: 'partial',
      },
      {
        id: '9d40-understanding',
        criterion: 'Understanding',
        maxPoints: 15,
        earnedPoints: 4,
        badgeText: 'Contradiction Flag',
        lineStart: 8,
        lineEnd: 17,
        finding:
          'CONTRADICTION: Quiz claimed solution sorts the list first in O(n log n) and uses two pointers, contradicting `seen = set()` on line 8 and `unicodedata.normalize("NFC")` on line 17.',
        status: 'contradiction',
      },
    ],
    rp4Hash: '7a39b4f21c8e60d5a4291f83e7b0c2d4185a6f30e9c1b74d82a5f06e31c9d48a',
    rp4Timestamp: '2026-12-29T10:26:41Z',
    rp4Event: 'quiz_verified',
    flaggedForHumanReview: true,
    contradictions: [
      {
        question: 'Q1 (Short Answer): What data structure & time complexity does your deduplication function use?',
        candidateAnswer:
          'I sorted the array first in O(n log n) and compared adjacent elements with two pointers so no extra hash table memory was needed.',
        codeEvidence:
          'Lines 8–19 allocate `seen = set()` and run a single O(n) pass with `if key not in seen:` — no sorting or two-pointer logic exists anywhere in the file.',
        citedLines: 'Lines 8–19',
        severity: 'high',
      },
      {
        question: 'Q2 (Line Grounded): Why did you call `unicodedata.normalize("NFC", cleaned)` on line 17?',
        candidateAnswer:
          'To strip HTML tags and convert UTF-8 bytes into ASCII integers before hashing.',
        codeEvidence:
          'Line 17 performs canonical Unicode composition (NFC) so combining diacritics match precomposed forms; it does NOT strip HTML or convert to ASCII.',
        citedLines: 'Line 17',
        severity: 'high',
      },
    ],
  },
];

export const FAIRNESS_AUDIT_SYNTHETIC = {
  cohortSize: 200,
  tier1Selected: 50,
  tier1Total: 100,
  tier1RatePct: 50,
  tier23Selected: 49,
  tier23Total: 100,
  tier23RatePct: 49,
  disparateImpactRatio: 0.98,
  fairnessBandMin: 0.8,
  fairnessBandMax: 1.25,
  timeToShortlistCutPct: 65,
  note: 'Synthetic calibration cohort (n = 200: 100 Tier-1, 100 Tier-2/3) audited under Blind Shield with college_name, full_name, and marks stripped prior to scoring.',
  tier2CityPilots: [
    {
      phase: 'Phase 2 (Q2–Q3)',
      cities: 'Pune, Nagpur, Nashik, Indore',
      focus: 'Campus-independent blind Python/Full-Stack drives with Bhashini HI/MR quiz voice support & 2G/3G PWA offline resume.',
      targetCandidates: '2,500+ Tier-2/3 graduates',
    },
    {
      phase: 'Phase 3 (Q4–2027)',
      cities: 'Jaipur, Coimbatore, Kochi, Bhopal',
      focus: 'Employer consortium Rings RP-4 portable proof-of-work receipts & multi-company blind shortlist exchanges.',
      targetCandidates: '10,000+ verified blind dossiers',
    },
  ],
};
