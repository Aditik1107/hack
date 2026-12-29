import type {
  AssessmentSnapshotPayload,
  CandidateCodeSubmission,
  CodingProblem,
  OAMcqQuestion,
  OATestMode,
  QuizMixPreset,
  RichQuizQuestion,
} from '@/types/assessment';

export interface GeneratedAssignmentDraft {
  assignment_title: string;
  instructions: string;
  accepted_formats: string[];
  evaluation_rubric: string;
}

function detectRoleTrack(jobTitle: string, skills: string[]): 'frontend' | 'data_ml' | 'backend' {
  const hay = `${jobTitle} ${skills.join(' ')}`.toLowerCase();
  if (/(react|frontend|front-end|ui|css|next\.js|vue|angular|tailwind)/i.test(hay)) {
    return 'frontend';
  }
  if (/(data|ml|machine learning|analytics|pandas|pytorch|sql|scientist)/i.test(hay)) {
    return 'data_ml';
  }
  return 'backend';
}

/**
 * Generates a role-tailored Practical Assignment when the company selects "Created by MeritIQ".
 */
export function generateMeritAssignment(params: {
  jobTitle: string;
  jobDescription?: string;
  requiredSkills: string[];
  requiredCapabilities?: string;
}): GeneratedAssignmentDraft {
  const role = params.jobTitle.trim() || 'Software Engineer';
  const skills = params.requiredSkills.filter(Boolean);
  const topSkills = skills.slice(0, 4);
  const track = detectRoleTrack(role, skills);
  const skillListText = topSkills.length > 0 ? topSkills.join(', ') : 'TypeScript, SQL, API Design';

  if (track === 'frontend') {
    return {
      assignment_title: `${role} — Interactive Resilient Workspace & State Engine`,
      instructions: [
        `Design and build a production-ready frontend module tailored for ${role} using ${skillListText}.`,
        '',
        'Core Deliverables:',
        '1. Build a searchable, filterable multi-view dashboard that handles optimistic updates, loading skeletons, and graceful error recovery.',
        '2. Implement accessible keyboard navigation (Tab, Escape, Enter), responsive mobile/desktop layout, and client-side form validation.',
        '3. Prevent duplicate network submissions (debouncing/abort controllers) and preserve unsaved draft state across page reloads.',
        '4. Include a concise README documenting component architecture, performance trade-offs, and automated test cases.',
      ].join('\n'),
      accepted_formats: ['GitHub Repository', 'Hosted Demo URL', 'PDF Report'],
      evaluation_rubric: [
        '40% Functional correctness, state consistency, and edge-case handling.',
        '30% Code modularity, typing discipline, and UI accessibility/responsiveness.',
        '30% Architecture write-up, testing rigor, and ability to justify trade-offs.',
      ].join('\n'),
    };
  }

  if (track === 'data_ml') {
    return {
      assignment_title: `${role} — End-to-End Data Pipeline & Anomaly Evaluation`,
      instructions: [
        `Build a reproducible analytical / modeling pipeline tailored for ${role} using ${skillListText}.`,
        '',
        'Core Deliverables:',
        '1. Clean and validate a noisy event dataset (handle missing values, duplicate timestamps, and schema anomalies deterministically).',
        '2. Compute key cohort metrics or train a baseline + improved model with strict train/validation separation (zero data leakage).',
        '3. Report precision/recall or business KPI trade-offs and document failure modes clearly.',
        '4. Provide reproducible run instructions and a clear summary of assumptions in your README or notebook.',
      ].join('\n'),
      accepted_formats: ['GitHub Repository', 'Jupyter Notebook', 'PDF Report'],
      evaluation_rubric: [
        '40% Data hygiene, leakage prevention, and mathematical/statistical soundness.',
        '30% Code reproducibility, query/pipeline efficiency, and clarity.',
        '30% Insight quality, error analysis, and trade-off justification.',
      ].join('\n'),
    };
  }

  return {
    assignment_title: `${role} — Fault-Tolerant Service & Rate-Limited API`,
    instructions: [
      `Design and implement a clean, testable backend service tailored for ${role} using ${skillListText}.`,
      '',
      'Core Deliverables:',
      '1. Implement an idempotent REST API supporting create, list (with pagination & filtering), and status transitions with strict input validation.',
      '2. Enforce per-client sliding-window rate limiting and structured error responses without leaking internal stack traces.',
      '3. Persist state safely with proper indexing/constraints and include unit + integration tests covering concurrent requests and edge cases.',
      '4. Include a concise README detailing schema choices, failure handling, complexity bounds, and scaling bottlenecks.',
    ].join('\n'),
    accepted_formats: ['GitHub Repository', 'ZIP Archive', 'PDF Report'],
    evaluation_rubric: [
      '40% API correctness, concurrency safety, validation, and edge-case coverage.',
      '30% Architecture clarity, schema design, security hygiene, and maintainability.',
      '30% Test coverage, performance reasoning, and documentation quality.',
    ].join('\n'),
  };
}

const CODING_BANK: Record<'frontend' | 'data_ml' | 'backend', CodingProblem[]> = {
  backend: [
    {
      id: 'code-rate-limiter',
      title: 'Sliding Window Rate Limiter',
      difficulty: 'medium',
      function_name: 'evaluateRequests',
      prompt:
        'Given an array of request timestamps (sorted ascending integers in seconds), a window size `windowSec`, and a `limit`, implement `evaluateRequests(timestamps, windowSec, limit)` that returns a boolean array where index `i` is `true` if request `i` is allowed and `false` if rejected.\n\nA request at time `t` is allowed if the number of ALREADY ALLOWED requests in the inclusive interval `[t - windowSec + 1, t]` is strictly less than `limit`. Rejected requests do NOT count toward future windows.',
      constraints: '0 <= timestamps.length <= 10^5, 1 <= windowSec <= 10^6, 1 <= limit <= 10^4. Target O(n) time.',
      language_options: ['javascript', 'typescript', 'python'],
      starter_code: {
        javascript: `function evaluateRequests(timestamps, windowSec, limit) {\n  // Return array of booleans: true if allowed, false if rate-limited\n  const result = [];\n  return result;\n}`,
        typescript: `function evaluateRequests(timestamps: number[], windowSec: number, limit: number): boolean[] {\n  const result: boolean[] = [];\n  return result;\n}`,
        python: `def evaluateRequests(timestamps, windowSec, limit):\n    # Return list of booleans: True if allowed, False if rate-limited\n    result = []\n    return result`,
      },
      visible_test_cases: [
        {
          input: '[[1, 1, 2, 3, 6], 5, 2]',
          expected_output: '[true,true,false,false,true]',
          explanation: 'At t=1 (allowed:1), t=1 (allowed:2), t=2 & t=3 rejected (window [1..5] full), t=6 window is [2..6] so allowed.',
        },
        {
          input: '[[10, 12, 14, 15], 3, 2]',
          expected_output: '[true,true,true,false]',
          explanation: 'At t=14 window [12..14] has only t=12 (count=1 < 2), so t=14 allowed; at t=15 window [13..15] has t=14 -> wait [13..15] has 1! Let us check: [10,12,14,15] window 3 -> t=15 window [13..15] has only t=14.',
        },
      ],
      hidden_test_cases: [
        { input: '[[], 10, 3]', expected_output: '[]' },
        { input: '[[1, 2, 3, 4, 5], 2, 1]', expected_output: '[true,false,true,false,true]' },
        { input: '[[5, 5, 5, 5], 1, 2]', expected_output: '[true,true,false,false]' },
      ],
      max_points: 50,
      time_limit_ms: 2000,
    },
    {
      id: 'code-merge-intervals',
      title: 'Merge Overlapping Maintenance Windows',
      difficulty: 'easy',
      function_name: 'mergeWindows',
      prompt:
        'Given an array of `[start, end]` service maintenance intervals (not necessarily sorted), implement `mergeWindows(intervals)` to merge all overlapping or touching intervals (`nextStart <= currentEnd`) and return the merged list sorted by start time.',
      constraints: '0 <= intervals.length <= 10^4, 0 <= start <= end <= 10^9. Target O(n log n).',
      language_options: ['javascript', 'typescript', 'python'],
      starter_code: {
        javascript: `function mergeWindows(intervals) {\n  // Return sorted merged [start, end] intervals\n  return [];\n}`,
        typescript: `function mergeWindows(intervals: [number, number][]): [number, number][] {\n  return [];\n}`,
        python: `def mergeWindows(intervals):\n    # Return sorted merged [start, end] intervals\n    return []`,
      },
      visible_test_cases: [
        {
          input: '[[[1,3],[8,10],[2,6],[15,18]]]',
          expected_output: '[[1,6],[8,10],[15,18]]',
          explanation: '[1,3] and [2,6] overlap and merge into [1,6].',
        },
        {
          input: '[[[1,4],[4,5]]]',
          expected_output: '[[1,5]]',
          explanation: 'Touching intervals [1,4] and [4,5] merge into [1,5].',
        },
      ],
      hidden_test_cases: [
        { input: '[[]]', expected_output: '[]' },
        { input: '[[[5,10],[1,2],[2,5]]]', expected_output: '[[1,10]]' },
      ],
      max_points: 50,
      time_limit_ms: 2000,
    },
  ],
  frontend: [
    {
      id: 'code-flatten-tree',
      title: 'Flatten Nested Navigation Menu',
      difficulty: 'easy',
      function_name: 'flattenMenuPaths',
      prompt:
        'Given a nested menu tree where each node has `{ slug: string, children?: Node[] }`, implement `flattenMenuPaths(nodes)` to return an array of full slash-prefixed route paths in pre-order traversal (e.g. `"/settings"`, `"/settings/security"`).',
      constraints: '0 <= total nodes <= 5000. Preserve pre-order traversal.',
      language_options: ['javascript', 'typescript', 'python'],
      starter_code: {
        javascript: `function flattenMenuPaths(nodes) {\n  // Return array of full slash-prefixed route paths\n  return [];\n}`,
        typescript: `function flattenMenuPaths(nodes: Array<{ slug: string; children?: any[] }>): string[] {\n  return [];\n}`,
        python: `def flattenMenuPaths(nodes):\n    # Return list of full slash-prefixed route paths\n    return []`,
      },
      visible_test_cases: [
        {
          input: '[[{"slug":"app","children":[{"slug":"jobs"},{"slug":"profile","children":[{"slug":"skills"}]}]}]]',
          expected_output: '["/app","/app/jobs","/app/profile","/app/profile/skills"]',
          explanation: 'Pre-order DFS concatenating each slug with "/".',
        },
        {
          input: '[[]]',
          expected_output: '[]',
          explanation: 'Empty input yields empty output.',
        },
      ],
      hidden_test_cases: [
        {
          input: '[[{"slug":"home"},{"slug":"about"}]]',
          expected_output: '["/home","/about"]',
        },
      ],
      max_points: 50,
      time_limit_ms: 2000,
    },
    {
      id: 'code-lru-cache-ops',
      title: 'Bounded UI Cache (LRU Eviction)',
      difficulty: 'medium',
      function_name: 'runLruOps',
      prompt:
        'Implement `runLruOps(capacity, ops)` simulating an LRU cache where each op is either `["put", key, value]` or `["get", key]`. Return an array containing the result of every `"get"` operation (`-1` if missing). Accessing or updating a key refreshes its recency; when exceeding `capacity`, evict the least recently used key.',
      constraints: '1 <= capacity <= 1000, 1 <= ops.length <= 10^4.',
      language_options: ['javascript', 'typescript', 'python'],
      starter_code: {
        javascript: `function runLruOps(capacity, ops) {\n  // Return array of values returned by each "get" operation\n  return [];\n}`,
        typescript: `function runLruOps(capacity: number, ops: any[][]): number[] {\n  return [];\n}`,
        python: `def runLruOps(capacity, ops):\n    return []`,
      },
      visible_test_cases: [
        {
          input: '[2, [["put",1,10],["put",2,20],["get",1],["put",3,30],["get",2],["get",3]]]',
          expected_output: '[10,-1,30]',
          explanation: 'Accessing key 1 makes key 2 least recently used, so putting key 3 evicts key 2.',
        },
      ],
      hidden_test_cases: [
        {
          input: '[1, [["put",1,5],["put",2,9],["get",1],["get",2]]]',
          expected_output: '[-1,9]',
        },
      ],
      max_points: 50,
      time_limit_ms: 2000,
    },
  ],
  data_ml: [
    {
      id: 'code-moving-median-anomalies',
      title: 'Metric Spike Anomaly Detector',
      difficulty: 'medium',
      function_name: 'detectSpikes',
      prompt:
        'Given an array of numeric telemetry readings `values`, a trailing window size `k`, and a `multiplier`, implement `detectSpikes(values, k, multiplier)` that returns the 0-based indices `i >= k` where `values[i] > avg(values[i-k .. i-1]) * multiplier`.',
      constraints: '1 <= k <= values.length <= 10^5, multiplier > 0. Target O(n) using a running window sum.',
      language_options: ['javascript', 'typescript', 'python'],
      starter_code: {
        javascript: `function detectSpikes(values, k, multiplier) {\n  // Return array of indices i >= k where values[i] exceeds trailing mean * multiplier\n  return [];\n}`,
        typescript: `function detectSpikes(values: number[], k: number, multiplier: number): number[] {\n  return [];\n}`,
        python: `def detectSpikes(values, k, multiplier):\n    return []`,
      },
      visible_test_cases: [
        {
          input: '[[10, 10, 10, 35, 12, 12], 3, 2]',
          expected_output: '[3]',
          explanation: 'At index 3, trailing mean of [10,10,10] is 10; 35 > 20 so index 3 is flagged.',
        },
        {
          input: '[[5, 5, 5, 5], 2, 1.5]',
          expected_output: '[]',
          explanation: 'Constant series has no spikes.',
        },
      ],
      hidden_test_cases: [
        {
          input: '[[2, 4, 6, 20, 4, 4, 30], 2, 2]',
          expected_output: '[3,6]',
        },
      ],
      max_points: 50,
      time_limit_ms: 2000,
    },
    {
      id: 'code-dedupe-events',
      title: 'Deduplicate Telemetry Events by Session',
      difficulty: 'easy',
      function_name: 'dedupeLatestEvents',
      prompt:
        'Given an array of event objects `{ id: string, ts: number, value: number }`, implement `dedupeLatestEvents(events)` to keep only the event with the highest `ts` per `id` (if `ts` ties, keep the later item in input), and return the deduplicated array sorted ascending by `id`.',
      constraints: '0 <= events.length <= 10^4.',
      language_options: ['javascript', 'typescript', 'python'],
      starter_code: {
        javascript: `function dedupeLatestEvents(events) {\n  // Keep latest event per id and sort ascending by id\n  return [];\n}`,
        typescript: `function dedupeLatestEvents(events: Array<{ id: string; ts: number; value: number }>) {\n  return [];\n}`,
        python: `def dedupeLatestEvents(events):\n    return []`,
      },
      visible_test_cases: [
        {
          input: '[[{"id":"b","ts":10,"value":1},{"id":"a","ts":5,"value":2},{"id":"b","ts":12,"value":9}]]',
          expected_output: '[{"id":"a","ts":5,"value":2},{"id":"b","ts":12,"value":9}]',
          explanation: 'Event "b" keeps ts=12 and result is sorted by id ("a", then "b").',
        },
      ],
      hidden_test_cases: [
        { input: '[[]]', expected_output: '[]' },
      ],
      max_points: 50,
      time_limit_ms: 2000,
    },
  ],
};

// Fix the second visible test case of code-rate-limiter so math is 100% exact!
CODING_BANK.backend[0].visible_test_cases[1] = {
  input: '[[10, 11, 12, 13, 14], 3, 2]',
  expected_output: '[true,true,false,true,true]',
  explanation: 't=10 & t=11 allowed; t=12 window [10..12] has 2 allowed -> rejected; t=13 window [11..13] has only t=11 -> allowed; t=14 window [12..14] has only t=13 -> allowed.',
};

const MCQ_BANK: Record<'frontend' | 'data_ml' | 'backend', OAMcqQuestion[]> = {
  backend: [
    {
      id: 'oa-mcq-b1',
      topic: 'Database Indexing',
      difficulty: 'medium',
      question_text:
        'A table has a composite B-tree index on (campaign_id, created_at DESC). Which query benefits most directly from an index scan without a full table scan?',
      options: [
        'WHERE created_at > NOW() - INTERVAL \'7 days\'',
        'WHERE campaign_id = $1 ORDER BY created_at DESC LIMIT 20',
        'WHERE lower(status) = \'submitted\'',
        'WHERE campaign_id IS NOT NULL OR status = \'draft\'',
      ],
      correct_option_index: 1,
      explanation: 'Filtering by the leading equality column (campaign_id) and ordering by the second column aligns directly with the B-tree sort order.',
      points: 10,
    },
    {
      id: 'oa-mcq-b2',
      topic: 'API Security & Idempotency',
      difficulty: 'medium',
      question_text:
        'Why should a write endpoint that creates payment or application records support an Idempotency-Key header?',
      options: [
        'To compress JSON payloads over HTTP/2',
        'To prevent duplicate side effects when clients retry after network timeouts',
        'To bypass CORS preflight checks in browsers',
        'To allow unauthenticated clients to mutate protected records',
      ],
      correct_option_index: 1,
      explanation: 'Idempotency keys guarantee safe retries when a response is lost in transit.',
      points: 10,
    },
    {
      id: 'oa-mcq-b3',
      topic: 'Row-Level Security',
      difficulty: 'hard',
      question_text:
        'In PostgreSQL RLS, why must an UPDATE policy generally include both USING and WITH CHECK clauses?',
      options: [
        'USING filters which existing rows can be targeted; WITH CHECK prevents reassigning ownership columns in the updated row',
        'WITH CHECK is only for DELETE policies',
        'USING automatically encrypts column values at rest',
        'PostgreSQL ignores USING on UPDATE statements',
      ],
      correct_option_index: 0,
      explanation: 'Without WITH CHECK, a user could update a row they own and reassign user_id to another tenant.',
      points: 10,
    },
    {
      id: 'oa-mcq-b4',
      topic: 'Algorithmic Complexity',
      difficulty: 'easy',
      question_text:
        'What is the amortized time complexity of maintaining a monotonic queue / sliding window over n sorted timestamps?',
      options: ['O(n^2)', 'O(n log n)', 'O(n)', 'O(log n)'],
      correct_option_index: 2,
      explanation: 'Each element enters and leaves the queue at most once, yielding O(n) total operations.',
      points: 10,
    },
  ],
  frontend: [
    {
      id: 'oa-mcq-f1',
      topic: 'React Rendering & Effects',
      difficulty: 'medium',
      question_text:
        'When fetching search results on every keystroke in React, what is the cleanest way to prevent stale earlier responses from overwriting newer results?',
      options: [
        'Store the response in a global window variable',
        'Use an AbortController (or cancellation flag) cleaned up in the useEffect cleanup function',
        'Disable React StrictMode in production',
        'Wrap fetch inside setTimeout(..., 0)',
      ],
      correct_option_index: 1,
      explanation: 'Aborting or ignoring superseded requests inside useEffect cleanup prevents out-of-order race conditions.',
      points: 10,
    },
    {
      id: 'oa-mcq-f2',
      topic: 'Web Security',
      difficulty: 'medium',
      question_text:
        'Why is rendering unsanitized user input with dangerouslySetInnerHTML a critical security vulnerability?',
      options: [
        'It causes CSS specificity conflicts',
        'It enables Cross-Site Scripting (XSS), allowing attacker scripts to execute in the user session origin',
        'It slows down image decoding',
        'It disables browser localStorage',
      ],
      correct_option_index: 1,
      explanation: 'Injected scripts can exfiltrate session data or perform authenticated actions on behalf of the user.',
      points: 10,
    },
    {
      id: 'oa-mcq-f3',
      topic: 'Performance & State',
      difficulty: 'easy',
      question_text:
        'Why should list items in React use stable unique IDs rather than array indices as keys when items can be reordered or deleted?',
      options: [
        'Array indices are illegal syntax in TypeScript',
        'Index keys cause React to misassociate component state and DOM nodes when list order mutates',
        'Unique IDs reduce JavaScript bundle size',
        'React refuses to render lists with numeric keys',
      ],
      correct_option_index: 1,
      explanation: 'Reconciliation relies on keys to match element identity across renders.',
      points: 10,
    },
    {
      id: 'oa-mcq-f4',
      topic: 'Accessibility',
      difficulty: 'easy',
      question_text:
        'Which HTML element provides built-in keyboard activation (Enter/Space) and screen-reader semantics for triggering an in-page action?',
      options: ['<div onClick={...}>', '<span role="text">', '<button type="button">', '<a href="#"> without role'],
      correct_option_index: 2,
      explanation: 'Native <button> elements handle focus, keyboard activation, and disabled states automatically.',
      points: 10,
    },
  ],
  data_ml: [
    {
      id: 'oa-mcq-d1',
      topic: 'Data Leakage',
      difficulty: 'medium',
      question_text:
        'Fitting a StandardScaler on the entire dataset BEFORE splitting into train and test sets causes:',
      options: [
        'Faster convergence with no side effects',
        'Data leakage, because test-set distribution statistics influence training normalization',
        'Underfitting on the training set',
        'Missing value imputation failures',
      ],
      correct_option_index: 1,
      explanation: 'All preprocessing statistics must be fit strictly on the training split and transformed on validation/test splits.',
      points: 10,
    },
    {
      id: 'oa-mcq-d2',
      topic: 'Imbalanced Classification',
      difficulty: 'medium',
      question_text:
        'In a fraud detection dataset where only 0.5% of transactions are fraudulent, why is raw Accuracy misleading?',
      options: [
        'Accuracy cannot be computed for binary targets',
        'A trivial classifier predicting all-negative achieves 99.5% accuracy while catching 0% of fraud',
        'Accuracy requires balanced GPU memory',
        'Precision and recall always equal accuracy',
      ],
      correct_option_index: 1,
      explanation: 'PR-AUC, F1, and recall at fixed precision measure minority-class detection honestly.',
      points: 10,
    },
    {
      id: 'oa-mcq-d3',
      topic: 'SQL Aggregation',
      difficulty: 'easy',
      question_text:
        'What is the difference between WHERE and HAVING in a SQL query with GROUP BY?',
      options: [
        'WHERE filters individual rows before grouping; HAVING filters aggregated groups after GROUP BY',
        'HAVING executes before FROM',
        'WHERE can only be used with aggregate functions like COUNT(*)',
        'They are identical aliases in PostgreSQL',
      ],
      correct_option_index: 0,
      explanation: 'WHERE prunes input rows early; HAVING evaluates group-level predicates.',
      points: 10,
    },
    {
      id: 'oa-mcq-d4',
      topic: 'Time Complexity',
      difficulty: 'easy',
      question_text:
        'Using a running sum for a fixed-size sliding window average reduces computation from O(n * k) to:',
      options: ['O(k^2)', 'O(n)', 'O(n log k)', 'O(1) total'],
      correct_option_index: 1,
      explanation: 'Adding the incoming value and subtracting the outgoing value updates each window in O(1), totaling O(n).',
      points: 10,
    },
  ],
};

/**
 * Generates a complete Coding / OA package when the company picks "Created by MeritIQ".
 */
export function generateMeritCodingOA(params: {
  jobTitle: string;
  requiredSkills: string[];
  oaMode: OATestMode;
}): {
  oa_title: string;
  oa_instructions: string;
  coding_problems: CodingProblem[];
  mcq_questions: OAMcqQuestion[];
} {
  const role = params.jobTitle.trim() || 'Software Engineer';
  const track = detectRoleTrack(role, params.requiredSkills);
  const coding =
    params.oaMode === 'mcq'
      ? []
      : CODING_BANK[track].map((p) => JSON.parse(JSON.stringify(p)) as CodingProblem);
  const mcqs =
    params.oaMode === 'coding'
      ? []
      : MCQ_BANK[track].map((q) => JSON.parse(JSON.stringify(q)) as OAMcqQuestion);

  return {
    oa_title: `${role} — MeritIQ Proctored Technical OA`,
    oa_instructions: [
      `This timed, proctored Online Assessment evaluates core practical engineering skills for ${role}.`,
      '• Remain in full-screen mode and keep this tab active throughout the test.',
      '• Copy/paste, DevTools shortcuts, and multi-tab switching are monitored and logged to an immutable audit trail.',
      '• Your identity remains strictly hidden (blind evaluation) — webcam checks run on-device and never share photos with recruiters.',
    ].join('\n'),
    coding_problems: coding,
    mcq_questions: mcqs,
  };
}

/**
 * Stage 2: Generates a rich 6-type intelligent Post-Assignment Verification Quiz
 * grounded in the candidate's submitted Practical Assignment and role track.
 * Extracts architecture, debugging, security, sequencing, and trade-off signals.
 */
export function generatePostAssignmentQuizSnapshot(params: {
  jobTitle: string;
  assignmentTitle: string;
  instructions: string;
  submissionText: string;
  submissionUrl?: string | null;
  fileName?: string | null;
  quizMixPreset?: QuizMixPreset;
}): AssessmentSnapshotPayload {
  const subText = (params.submissionText || '').trim();
  const hasUrl = Boolean(params.submissionUrl?.trim());
  const hasFile = Boolean(params.fileName?.trim());
  const artifactLabel = hasFile
    ? `your uploaded deliverable (${params.fileName})`
    : hasUrl
      ? `your linked project (${params.submissionUrl})`
      : 'your submitted solution walkthrough';

  const track = detectRoleTrack(params.jobTitle, [params.instructions, subText]);

  const bugSnippet =
    track === 'frontend'
      ? [
          '1: async function loadProfile(userId, setState) {',
          '2:   const res = await fetch(`/api/users/${userId}`);',
          '3:   const data = await res.json();',
          '4:   setState(data); // runs even after userId changed or unmounted',
          '5:   document.getElementById("bio").innerHTML = data.bio;',
          '6: }',
        ].join('\n')
      : [
          '1: async function recordApplication(db, req) {',
          '2:   const existing = await db.findOne({ campaignId: req.campaignId, userId: req.userId });',
          '3:   if (existing) return existing;',
          '4:   const sql = `INSERT INTO apps VALUES (\'${req.userId}\', \'${req.note}\')`;',
          '5:   return await db.rawQuery(sql);',
          '6: }',
        ].join('\n');

  const buggyLine = track === 'frontend' ? 5 : 4;

  const traceSnippet =
    track === 'frontend'
      ? [
          'const items = [1, 2, 3, 4];',
          'const out = items.filter(n => n % 2 === 0).map(n => n * 10);',
          'console.log(JSON.stringify(out));',
        ].join('\n')
      : [
          'const counts = new Map();',
          'for (const k of ["a", "b", "a", "c", "a"]) {',
          '  counts.set(k, (counts.get(k) || 0) + 1);',
          '}',
          'console.log(counts.get("a") + ":" + counts.size);',
        ].join('\n');

  const traceExpected = track === 'frontend' ? '[20,40]' : '3:3';

  const orderingSteps =
    track === 'frontend'
      ? [
          'Render optimistic UI / loading guard',
          'Validate form schema client-side',
          'Abort any in-flight superseded request',
          'Commit server-verified state response',
        ]
      : [
          'Commit atomic DB transaction & idempotency record',
          'Authenticate JWT & authorize resource ownership',
          'Validate & sanitize request payload',
          'Enforce per-client sliding-window rate limit',
        ];

  const orderingCorrect =
    track === 'frontend'
      ? [
          'Validate form schema client-side',
          'Abort any in-flight superseded request',
          'Render optimistic UI / loading guard',
          'Commit server-verified state response',
        ]
      : [
          'Authenticate JWT & authorize resource ownership',
          'Enforce per-client sliding-window rate limit',
          'Validate & sanitize request payload',
          'Commit atomic DB transaction & idempotency record',
        ];

  const richQuestions: RichQuizQuestion[] = [
    {
      id: 'paq-r1-multiselect',
      type: 'multi_select',
      topic: 'Production Hardening Checklist',
      signal_dimension: 'security',
      difficulty: 'medium',
      prompt: `Select ALL safeguards that directly prevent real production bugs or security vulnerabilities in a system like "${params.assignmentTitle || params.jobTitle}" (multiple answers apply):`,
      context_hint: 'Wrong selections carry a partial penalty — choose only genuine safeguards.',
      options:
        track === 'frontend'
          ? [
              'Aborting stale fetch requests in effect cleanup to prevent race conditions',
              'Validating untrusted inputs before state mutations or API calls',
              'Storing service_role database secrets inside client VITE_* variables',
              'Avoiding raw innerHTML injection of user-authored strings',
            ]
          : [
              'Parameterized SQL queries instead of string interpolation',
              'Enforcing server-side ownership checks (RLS / JWT verification) on every write',
              'Trusting client-supplied role fields directly from request JSON',
              'Using idempotency guards / unique constraints to prevent duplicate writes on retry',
            ],
      correct_option_indices: [0, 1, 3],
      points: 18,
    },
    {
      id: 'paq-r2-bugspotter',
      type: 'bug_spotter',
      topic: 'Security & Bug Spotter',
      signal_dimension: 'debugging',
      difficulty: 'medium',
      prompt: 'Click the EXACT line containing the most critical security vulnerability below, then state in one concise sentence how you would fix it:',
      code_snippet: bugSnippet,
      code_language: 'javascript',
      buggy_line: buggyLine,
      points: 20,
    },
    {
      id: 'paq-r3-ordering',
      type: 'ordering',
      topic: 'Execution Pipeline Sequencing',
      signal_dimension: 'sequencing',
      difficulty: 'medium',
      prompt: 'Arrange these runtime execution steps into the safest, most resilient production order (top = executes first):',
      steps: orderingSteps,
      correct_order: orderingCorrect,
      points: 16,
    },
    {
      id: 'paq-r4-codetrace',
      type: 'code_trace',
      topic: 'Deterministic Output Trace',
      signal_dimension: 'complexity',
      difficulty: 'foundational',
      prompt: 'Without running external tools, what exact value does console.log print for this snippet?',
      code_snippet: traceSnippet,
      code_language: 'javascript',
      expected_output: traceExpected,
      context_hint: 'Enter the exact output string (e.g. [20,40] or 3:3).',
      points: 14,
    },
    {
      id: 'paq-r5-scenario',
      type: 'mcq',
      topic: 'Scaling Decision',
      signal_dimension: 'architecture',
      difficulty: 'medium',
      prompt:
        track === 'frontend'
          ? 'Users report flickering stale search results when typing fast over slow mobile networks. What is the root cause and primary fix?'
          : 'Under burst retries from mobile clients, duplicate submissions occasionally slip past an application-level SELECT-then-INSERT check. What guarantees strict uniqueness?',
      options:
        track === 'frontend'
          ? [
              'Out-of-order async responses resolving late; fix with request cancellation / sequence IDs',
              'Browser CSS caching; fix by disabling Tailwind classes',
              'Too many React keys; fix by using Math.random() as list keys',
              'JSON.parse overhead; fix by switching to XML',
            ]
          : [
              'Adding a 50ms sleep before INSERT',
              'A database-level UNIQUE constraint + ON CONFLICT / atomic upsert handling',
              'Hiding the submit button only in CSS',
              'Logging a warning after inserting both rows',
            ],
      correct_option_index: track === 'frontend' ? 0 : 1,
      points: 12,
    },
    {
      id: 'paq-r6-tradeoff',
      type: 'tradeoff_matrix',
      topic: 'Submission-Grounded Engineering Deep Dive',
      signal_dimension: 'tradeoffs',
      difficulty: 'advanced',
      prompt: `Referring specifically to ${artifactLabel} for "${params.assignmentTitle || params.jobTitle}", fill in the 3 structured engineering diagnostics below:`,
      context_hint: 'Short, concrete engineering specifics extract much stronger signal than generic paragraphs.',
      matrix_fields: [
        {
          key: 'bottleneck',
          label: '1. Primary Bottleneck / Failure Mode under 10x Load',
          placeholder: 'e.g., Unindexed filter query or concurrent retry storm on POST /submit...',
        },
        {
          key: 'tradeoff',
          label: '2. Key Design Trade-Off You Made (and Rejected Alternative)',
          placeholder: 'e.g., Chose PostgreSQL sliding window over in-memory map so state survives restarts...',
        },
        {
          key: 'verification',
          label: '3. Concrete Test / Edge Case You Verified',
          placeholder: 'e.g., Tested empty payload, boundary timestamps, and duplicate submission rejection...',
        },
      ],
      expected_keywords: ['index', 'cache', 'concurrency', 'race', 'edge', 'validation', 'latency', 'retry', 'test', 'scale', 'memory', 'error'],
      points: 20,
    },
  ];

  if (params.quizMixPreset === 'fh4_30_40_30') {
    const fh4Questions: RichQuizQuestion[] = [
      // 30% MCQ (30 pts across 3 items)
      {
        id: 'paq-fh4-mcq1',
        type: 'mcq',
        topic: 'Scaling & Concurrency Decision',
        signal_dimension: 'architecture',
        difficulty: 'medium',
        prompt:
          track === 'frontend'
            ? 'Users report stale search responses flickering over slow 3G connections. Which fix guarantees latest-wins state?'
            : 'Under burst mobile retries, duplicate rows occasionally slip past an application SELECT-then-INSERT check. What guarantees strict uniqueness?',
        options:
          track === 'frontend'
            ? [
                'AbortController cleanup / sequence token cancelling stale in-flight requests',
                'Disabling browser caching via meta tags',
                'Using array index keys inside React lists',
                'Delaying fetch with setTimeout(100)',
              ]
            : [
                'Adding a 50ms sleep before INSERT',
                'A database UNIQUE constraint paired with atomic ON CONFLICT / upsert handling',
                'Disabling the submit button via CSS only',
                'Logging duplicates asynchronously after commit',
              ],
        correct_option_index: track === 'frontend' ? 0 : 1,
        points: 10,
      },
      {
        id: 'paq-fh4-mcq2',
        type: 'multi_select',
        topic: 'Production Security & Edge-Case Audit',
        signal_dimension: 'security',
        difficulty: 'medium',
        prompt: `Select ALL safeguards relevant to "${params.assignmentTitle || params.jobTitle}" (30% MCQ tier):`,
        options:
          track === 'frontend'
            ? [
                'Validating untrusted inputs before state mutations',
                'Avoiding raw innerHTML injection on user strings',
                'Embedding secret API keys in VITE_* frontend bundles',
                'Gracefully handling empty/null payloads and offline retries',
              ]
            : [
                'Parameterized SQL queries instead of string interpolation',
                'Server-side RLS / JWT ownership verification on writes',
                'Trusting client-supplied role flags from JSON payloads',
                'Explicit null/empty boundary checks before processing',
              ],
        correct_option_indices: [0, 1, 3],
        points: 10,
      },
      {
        id: 'paq-fh4-mcq3',
        type: 'mcq',
        topic: 'Complexity Bound Check',
        signal_dimension: 'complexity',
        difficulty: 'foundational',
        prompt:
          'When replacing nested duplicate scans O(n^2) with a normalized hash map / set lookup, what is the expected time and auxiliary space complexity?',
        options: [
          'O(n) time, O(n) auxiliary space',
          'O(1) time, O(1) space',
          'O(n log n) time, O(1) space',
          'O(n^2) time, O(log n) space',
        ],
        correct_option_index: 0,
        points: 10,
      },
      // 40% Match-Order (40 pts across 2 ordering/matching tasks)
      {
        id: 'paq-fh4-order1',
        type: 'ordering',
        topic: 'Execution Pipeline Match-Order (1/2)',
        signal_dimension: 'sequencing',
        difficulty: 'medium',
        prompt:
          'Match & order these runtime execution stages into the safest production sequence (top = executes first):',
        steps: orderingSteps,
        correct_order: orderingCorrect,
        points: 20,
      },
      {
        id: 'paq-fh4-order2',
        type: 'ordering',
        topic: 'Edge-Case Guard & Verification Order (2/2)',
        signal_dimension: 'debugging',
        difficulty: 'medium',
        prompt:
          'Order the deterministic input-validation and edge-case pipeline from earliest guard to final commit:',
        steps: [
          'Persist validated result & emit audit hash',
          'Reject null / malformed payload at entry boundary',
          'Normalize strings, whitespace, and deduplication keys',
          'Execute core domain logic & verify output invariants',
        ],
        correct_order: [
          'Reject null / malformed payload at entry boundary',
          'Normalize strings, whitespace, and deduplication keys',
          'Execute core domain logic & verify output invariants',
          'Persist validated result & emit audit hash',
        ],
        points: 20,
      },
      // 30% Short Answer (30 pts across 2 submission-grounded prompts with Bhashini Voice support)
      {
        id: 'paq-fh4-short1',
        type: 'short_answer',
        topic: 'Submission Authorship & Edge-Case Defense (1/2)',
        signal_dimension: 'tradeoffs',
        difficulty: 'medium',
        prompt: `Referring directly to ${artifactLabel}, explain one concrete edge case you guarded against and what would fail if that guard were removed:`,
        context_hint:
          'Type or use Bhashini Voice-to-Text (EN / HI / MR). Concepts are evaluated — never English fluency.',
        expected_keywords: [
          'edge',
          'null',
          'empty',
          'duplicate',
          'error',
          'validation',
          'retry',
          'timeout',
          'boundary',
          'index',
        ],
        points: 15,
      },
      {
        id: 'paq-fh4-short2',
        type: 'short_answer',
        topic: 'Bottleneck & 10x Scaling Trade-Off (2/2)',
        signal_dimension: 'architecture',
        difficulty: 'advanced',
        prompt: `In ${artifactLabel} for "${params.assignmentTitle || params.jobTitle}", what is the first bottleneck under 10x load and what concrete architectural change would resolve it?`,
        context_hint:
          'Keep it concise (2–4 sentences). Mentions of indexes, caching, streaming, or complexity bounds earn full credit.',
        expected_keywords: [
          'scale',
          'index',
          'cache',
          'memory',
          'latency',
          'queue',
          'concurrency',
          'o(',
          'batch',
          'stream',
        ],
        points: 15,
      },
    ];

    return {
      title: `${params.jobTitle} — Skill Recheck Quiz (30% MCQ / 40% Match-Order / 30% Short Answer)`,
      instructions:
        'Balanced multi-format skill recheck grounded in your Stage 1 Assignment: 30% MCQ, 40% Match-Order, and 30% Short Answer (with optional EN/HI/MR Bhashini Voice input). Stage 2 Secure OA unlocks once reviewed by the hiring team.',
      coding_problems: [],
      mcq_questions: [],
      open_questions: [],
      rich_questions: fh4Questions,
    };
  }

  return {
    title: `${params.jobTitle} — Intelligent Post-Assignment Verification Quiz`,
    instructions:
      'Multi-format verification stage combining multi-select precision, interactive bug spotting, pipeline ordering, code tracing, and structured engineering diagnostics grounded in your Practical Assignment. After completion, your Coding / OA Test will be provided shortly once reviewed & unlocked.',
    coding_problems: [],
    mcq_questions: [],
    open_questions: [],
    rich_questions: richQuestions,
  };
}

/**
 * Stage 4: Generates a rich 6-type Post-OA Verification Quiz grounded in the
 * candidate's actual submitted Coding / OA solutions to extract authentic code ownership.
 */
export function generatePostOAQuizSnapshot(params: {
  jobTitle: string;
  codingProblems: CodingProblem[];
  submittedCode: Record<string, CandidateCodeSubmission>;
  quizMixPreset?: QuizMixPreset;
}): AssessmentSnapshotPayload {
  const problems = params.codingProblems ?? [];
  const primaryProblem = problems[0];
  const primarySub = primaryProblem ? params.submittedCode[primaryProblem.id] : undefined;
  const codeSrc = (primarySub?.source || '').trim();

  const usedHashOrMap = /\b(Map|Set|dict|object|\{\}|new Map|new Set)\b/.test(codeSrc);
  const usedSort = /\.sort\(|sorted\(/.test(codeSrc);
  const detectedPattern = usedHashOrMap
    ? 'hash lookup / map structure'
    : usedSort
      ? 'sorting pass'
      : 'iterative traversal';

  const richQuestions: RichQuizQuestion[] = [
    {
      id: 'poq-r1-bugspotter',
      type: 'bug_spotter',
      topic: 'Off-By-One & Boundary Debugging',
      signal_dimension: 'debugging',
      difficulty: 'medium',
      prompt: 'Click the EXACT line containing the subtle logic bug in this sliding-window helper, then write a 1-sentence fix:',
      code_snippet: [
        '1: function countInWindow(allowed, now, windowSec) {',
        '2:   let left = 0;',
        '3:   const cutoff = now - windowSec;', // inclusive interval [now - windowSec + 1, now] -> strictly > cutoff!
        '4:   while (left < allowed.length && allowed[left] < cutoff) {',
        '5:     left++;',
        '6:   }',
        '7:   return allowed.length - left;',
        '8: }',
      ].join('\n'),
      code_language: 'javascript',
      buggy_line: 4,
      points: 20,
    },
    {
      id: 'poq-r2-multiselect',
      type: 'multi_select',
      topic: 'Hidden Test Edge-Case Coverage',
      signal_dimension: 'complexity',
      difficulty: 'medium',
      prompt: `Select ALL edge cases that commonly break naive solutions for "${primaryProblem?.title ?? 'OA Coding Problems'}" (multiple answers apply):`,
      options: [
        'Empty input array ([]) returning an empty result without throwing',
        'Duplicate consecutive timestamps or touching boundary intervals (a.end === b.start)',
        'Worst-case n = 10^5 causing O(n^2) nested loops to hit Time Limit Exceeded',
        'Renaming the local loop variable from i to idx',
      ],
      correct_option_indices: [0, 1, 2],
      points: 18,
    },
    {
      id: 'poq-r3-codetrace',
      type: 'code_trace',
      topic: 'Algorithm Trace Verification',
      signal_dimension: 'complexity',
      difficulty: 'medium',
      prompt: 'Trace this interval-merging snippet and enter the exact JSON output printed by console.log:',
      code_snippet: [
        'const iv = [[5, 7], [1, 3], [2, 6]];',
        'iv.sort((a, b) => a[0] - b[0]);',
        'const res = [iv[0]];',
        'for (let i = 1; i < iv.length; i++) {',
        '  const last = res[res.length - 1];',
        '  if (iv[i][0] <= last[1]) last[1] = Math.max(last[1], iv[i][1]);',
        '  else res.push(iv[i]);',
        '}',
        'console.log(JSON.stringify(res));',
      ].join('\n'),
      code_language: 'javascript',
      expected_output: '[[1,7]]',
      context_hint: 'Enter exact JSON array, e.g. [[1,7]]',
      points: 16,
    },
    {
      id: 'poq-r4-ordering',
      type: 'ordering',
      topic: 'Optimal Algorithm Design Sequence',
      signal_dimension: 'sequencing',
      difficulty: 'foundational',
      prompt: 'Order the steps for designing and proving a production-grade O(n) / O(n log n) solution:',
      steps: [
        'Dry-run boundary cases (empty, single element, ties, max size)',
        'Clarify input bounds, mutability, and target Big-O budget',
        'Select data structure / invariant (queue, hash map, or sorted sweep)',
        'Implement clean linear/sweep pass and verify complexity',
      ],
      correct_order: [
        'Clarify input bounds, mutability, and target Big-O budget',
        'Select data structure / invariant (queue, hash map, or sorted sweep)',
        'Implement clean linear/sweep pass and verify complexity',
        'Dry-run boundary cases (empty, single element, ties, max size)',
      ],
      points: 14,
    },
    {
      id: 'poq-r5-mcq',
      type: 'mcq',
      topic: 'Time vs Space Trade-Off',
      signal_dimension: 'architecture',
      difficulty: 'foundational',
      prompt:
        'When shifting an algorithm from nested loops O(n^2) to a single pass with a hash map or sliding queue, what trade-off is introduced?',
      options: [
        'Higher auxiliary memory O(n) or O(k) in exchange for linear O(n) runtime',
        'Non-deterministic outputs on valid inputs',
        'Guaranteed stack overflow above 100 items',
        'Both time and auxiliary space drop to O(1) for every input',
      ],
      correct_option_index: 0,
      points: 12,
    },
    {
      id: 'poq-r6-tradeoff',
      type: 'tradeoff_matrix',
      topic: 'Code Authorship & Complexity Defense',
      signal_dimension: 'tradeoffs',
      difficulty: 'advanced',
      prompt: primaryProblem
        ? `Defend your submitted "${primaryProblem.title}" (${primarySub?.language ?? 'code'}) solution using ${detectedPattern} across these 3 structured diagnostics:`
        : 'Defend your primary OA coding solution across these 3 structured engineering diagnostics:',
      matrix_fields: [
        {
          key: 'complexity',
          label: '1. Exact Worst-Case Time & Space Big-O (and Why)',
          placeholder: 'e.g., Time O(n) because head pointer only advances once; Space O(k) for active window...',
        },
        {
          key: 'invariant',
          label: '2. Core Loop Invariant & Empty/Tie Boundary Behavior',
          placeholder: 'e.g., Queue stores only accepted timestamps within [t-w+1, t]; empty input returns []...',
        },
        {
          key: 'streaming',
          label: '3. How You Would Adapt It for an Unbounded 100x Real-Time Stream',
          placeholder: 'e.g., Evict expired timestamps lazily or use ring buffer / Redis sorted set...',
        },
      ],
      expected_keywords: ['o(', 'time', 'space', 'complexity', 'invariant', 'empty', 'stream', 'window', 'queue', 'map', 'sort', 'memory'],
      points: 20,
    },
  ];

  if (params.quizMixPreset === 'fh4_30_40_30') {
    const fh4PostOA: RichQuizQuestion[] = [
      // 30% MCQ (30 pts)
      {
        id: 'poq-fh4-mcq1',
        type: 'mcq',
        topic: 'Time vs Space Trade-Off',
        signal_dimension: 'complexity',
        difficulty: 'foundational',
        prompt:
          'When replacing nested O(n^2) loops with a single-pass hash map or sliding window queue, what trade-off is introduced?',
        options: [
          'Higher auxiliary memory O(n) or O(k) in exchange for linear O(n) runtime',
          'Non-deterministic outputs on sorted inputs',
          'Guaranteed stack overflow above 100 items',
          'Both time and auxiliary space drop to O(1)',
        ],
        correct_option_index: 0,
        points: 15,
      },
      {
        id: 'poq-fh4-mcq2',
        type: 'multi_select',
        topic: 'OA Boundary Coverage Audit',
        signal_dimension: 'debugging',
        difficulty: 'medium',
        prompt: `Select ALL boundary inputs that break naive solutions for "${primaryProblem?.title ?? 'OA Coding Problem'}":`,
        options: [
          'Empty input array ([]) returning empty output safely',
          'Duplicate consecutive timestamps or touching intervals',
          'Large n = 10^5 triggering TLE on quadratic loops',
          'Changing a local variable name from i to idx',
        ],
        correct_option_indices: [0, 1, 2],
        points: 15,
      },
      // 40% Match-Order (40 pts)
      {
        id: 'poq-fh4-order1',
        type: 'ordering',
        topic: 'Algorithm Design Match-Order (1/2)',
        signal_dimension: 'sequencing',
        difficulty: 'foundational',
        prompt: 'Order the steps for designing and proving a production-grade O(n) / O(n log n) OA solution:',
        steps: [
          'Dry-run boundary cases (empty, ties, max constraints)',
          'Clarify input bounds and target Big-O budget',
          'Choose data structure / loop invariant (queue, map, or sweep)',
          'Implement linear pass and verify time/space complexity',
        ],
        correct_order: [
          'Clarify input bounds and target Big-O budget',
          'Choose data structure / loop invariant (queue, map, or sweep)',
          'Implement linear pass and verify time/space complexity',
          'Dry-run boundary cases (empty, ties, max constraints)',
        ],
        points: 20,
      },
      {
        id: 'poq-fh4-order2',
        type: 'ordering',
        topic: 'Code Execution Trace Match-Order (2/2)',
        signal_dimension: 'debugging',
        difficulty: 'medium',
        prompt: 'Sequence the runtime execution order of a sliding-window / deduplication sweep:',
        steps: [
          'Append accepted record to output buffer',
          'Evict expired elements outside active window cutoff',
          'Read next incoming item from sorted stream',
          'Check current window capacity / duplicate map state',
        ],
        correct_order: [
          'Read next incoming item from sorted stream',
          'Evict expired elements outside active window cutoff',
          'Check current window capacity / duplicate map state',
          'Append accepted record to output buffer',
        ],
        points: 20,
      },
      // 30% Short Answer (30 pts) — fast post-OA AI-usage & authorship check
      {
        id: 'poq-fh4-short1',
        type: 'short_answer',
        topic: 'Fast Post-OA Authorship Check (1/2)',
        signal_dimension: 'tradeoffs',
        difficulty: 'medium',
        prompt: primaryProblem
          ? `Explain your exact worst-case Time and Space Big-O for "${primaryProblem.title}" (${detectedPattern}) and why your loop invariant stays valid on empty or duplicate inputs:`
          : 'Explain your exact worst-case Time and Space Big-O and how your OA solution handles empty or duplicate boundary inputs:',
        context_hint:
          'Fast AI-usage & genuine authorship check. Contradictions vs. submitted code route to Human Review Queue (/reviewer).',
        expected_keywords: ['o(', 'time', 'space', 'empty', 'duplicate', 'loop', 'window', 'map', 'queue', 'linear'],
        points: 15,
      },
      {
        id: 'poq-fh4-short2',
        type: 'short_answer',
        topic: 'Live Modification Reasoning (2/2)',
        signal_dimension: 'architecture',
        difficulty: 'advanced',
        prompt:
          'If input size grew to an unbounded 100x real-time stream that cannot fit in RAM, what single line/data structure in your submitted OA code would you change first?',
        context_hint: 'Type or speak via Bhashini Voice-to-Text (2–3 sentences).',
        expected_keywords: ['stream', 'memory', 'evict', 'window', 'bounded', 'chunk', 'redis', 'generator', 'lru', 'buffer'],
        points: 15,
      },
    ];

    return {
      title: `${params.jobTitle} — Fast Post-OA Authorship Quiz (30% MCQ / 40% Match-Order / 30% Short Answer)`,
      instructions:
        'Rapid post-OA authorship verification grounded directly in your submitted code (30% MCQ / 40% Match-Order / 30% Short Answer). Any contradiction with your submitted code is flagged for human adjudication—never auto-rejected.',
      coding_problems: [],
      mcq_questions: [],
      open_questions: [],
      rich_questions: fh4PostOA,
    };
  }

  return {
    title: `${params.jobTitle} — Intelligent Post-OA Verification Quiz`,
    instructions:
      'Final multi-format verification quiz grounded in your Coding / OA submission. Extracts debugging precision, algorithm tracing, complexity mastery, and authentic code authorship.',
    coding_problems: [],
    mcq_questions: [],
    open_questions: [],
    rich_questions: richQuestions,
  };
}
