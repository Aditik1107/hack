import type {
  CodeRunSummary,
  CodeTestCaseRunResult,
  CodingProblem,
  SupportedCodingLanguage,
} from '@/types/assessment';

const DEFAULT_TIMEOUT_MS = 2000;

/**
 * Strips light TypeScript type annotations so candidate TypeScript solutions can
 * execute cleanly inside the isolated JavaScript Web Worker sandbox.
 */
function lightTranspileTypeScript(tsCode: string): string {
  return tsCode
    .replace(/\binterface\s+\w+\s*\{[\s\S]*?\}/g, '')
    .replace(/\btype\s+\w+\s*=\s*[^;]+;/g, '')
    .replace(/(function\s+\w+\s*)\(([^)]*)\)\s*:\s*[^{]+(?=\{)/g, (_m, fnHead: string, params: string) => {
      const cleanedParams = params
        .split(',')
        .map((p) => p.replace(/:\s*[^=]+(?==|$)/, '').trim())
        .join(', ');
      return `${fnHead}(${cleanedParams}) `;
    })
    .replace(/:\s*(number|string|boolean|any|void|unknown|never)(\[\])*/g, '')
    .replace(/\bas\s+[A-Za-z0-9_<>\[\]|&\s]+/g, '');
}

function stableNormalize(val: unknown): string {
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

/**
 * Executes a single JS/TS test case inside a short-lived isolated Web Worker
 * with network/storage globals shadowed and a hard wall-clock termination timer.
 */
function runSingleWorkerTest(
  jsSource: string,
  functionName: string,
  rawInputJson: string,
  expectedJson: string,
  index: number,
  timeoutMs: number
): Promise<CodeTestCaseRunResult> {
  return new Promise((resolve) => {
    const startMs = performance.now();

    const workerScript = `
      "use strict";
      self.onmessage = function(e) {
        const { source, fnName, inputJson } = e.data;
        try {
          const args = JSON.parse(inputJson);
          const argList = Array.isArray(args) ? args : [args];
          const sandboxedFactory = new Function(
            "fetch", "XMLHttpRequest", "WebSocket", "importScripts", "indexedDB", "caches", "BroadcastChannel", "navigator", "location", "self", "globalThis",
            source + "\\n; return (typeof " + fnName + " === 'function') ? " + fnName + " : null;"
          );
          const userFn = sandboxedFactory(
            undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, {}, {}
          );
          if (typeof userFn !== "function") {
            self.postMessage({ ok: false, error: "Expected function '" + fnName + "' to be defined." });
            return;
          }
          const output = userFn.apply(null, argList);
          self.postMessage({ ok: true, output });
        } catch (err) {
          self.postMessage({ ok: false, error: err && err.message ? String(err.message) : String(err) });
        }
      };
    `;

    const blob = new Blob([workerScript], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);
    let worker: Worker | null = null;
    let settled = false;

    const cleanup = () => {
      if (worker) {
        worker.terminate();
        worker = null;
      }
      URL.revokeObjectURL(blobUrl);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        index,
        input: rawInputJson,
        expected_output: expectedJson,
        actual_output: '',
        passed: false,
        runtime_ms: Math.round(performance.now() - startMs),
        error: `Time Limit Exceeded (${timeoutMs}ms)`,
      });
    }, timeoutMs);

    try {
      worker = new Worker(blobUrl);
      worker.onmessage = (ev: MessageEvent<{ ok: boolean; output?: unknown; error?: string }>) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const runtimeMs = Math.max(1, Math.round(performance.now() - startMs));
        cleanup();

        if (!ev.data.ok) {
          resolve({
            index,
            input: rawInputJson,
            expected_output: expectedJson,
            actual_output: '',
            passed: false,
            runtime_ms: runtimeMs,
            error: ev.data.error || 'Runtime error',
          });
          return;
        }

        const actualStr = stableNormalize(ev.data.output);
        let expectedNormalized = expectedJson.trim();
        try {
          expectedNormalized = stableNormalize(JSON.parse(expectedJson));
        } catch {
          // Keep literal string if non-JSON
        }

        resolve({
          index,
          input: rawInputJson,
          expected_output: expectedNormalized,
          actual_output: actualStr,
          passed: actualStr === expectedNormalized,
          runtime_ms: runtimeMs,
        });
      };

      worker.onerror = (err) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        cleanup();
        resolve({
          index,
          input: rawInputJson,
          expected_output: expectedJson,
          actual_output: '',
          passed: false,
          runtime_ms: Math.round(performance.now() - startMs),
          error: err.message || 'Syntax or runtime error in sandbox',
        });
      };

      worker.postMessage({
        source: jsSource,
        fnName: functionName,
        inputJson: rawInputJson,
      });
    } catch (err) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve({
        index,
        input: rawInputJson,
        expected_output: expectedJson,
        actual_output: '',
        passed: false,
        runtime_ms: Math.round(performance.now() - startMs),
        error: err instanceof Error ? err.message : 'Unable to start isolated runner',
      });
    }
  });
}

/**
 * Runs visible test cases safely in a sandboxed Web Worker (JS/TS) or returns a
 * clear syntax/structure check for Python solutions.
 */
export async function runVisibleCodingTests(
  problem: CodingProblem,
  language: SupportedCodingLanguage,
  source: string
): Promise<CodeRunSummary> {
  const cases = problem.visible_test_cases ?? [];
  const timeoutMs = Math.min(5000, Math.max(500, problem.time_limit_ms ?? DEFAULT_TIMEOUT_MS));

  if (!source.trim()) {
    return {
      language,
      executable: language !== 'python',
      passed: 0,
      total: cases.length,
      results: [],
      notice: 'Write your solution before running tests.',
    };
  }

  if (language === 'python') {
    const hasDef = new RegExp(`def\\s+${problem.function_name}\\s*\\(`).test(source);
    const hasReturn = /\breturn\b/.test(source);
    const nonTrivial = source.trim().length > 45;
    return {
      language,
      executable: false,
      passed: 0,
      total: cases.length,
      results: [],
      notice: hasDef && hasReturn && nonTrivial
        ? `Python syntax structure verified (found def ${problem.function_name}(...)). In-browser execution runs JavaScript/TypeScript; Python submissions are saved and reviewed directly by the hiring team.`
        : `Ensure your Python code defines "def ${problem.function_name}(...)" and returns a result.`,
    };
  }

  const executableSource =
    language === 'typescript' ? lightTranspileTypeScript(source) : source;

  const results: CodeTestCaseRunResult[] = [];
  for (let i = 0; i < cases.length; i += 1) {
    const tc = cases[i];
    const r = await runSingleWorkerTest(
      executableSource,
      problem.function_name,
      tc.input,
      tc.expected_output,
      i,
      timeoutMs
    );
    results.push(r);
  }

  const passed = results.filter((r) => r.passed).length;
  return {
    language,
    executable: true,
    passed,
    total: cases.length,
    results,
  };
}
