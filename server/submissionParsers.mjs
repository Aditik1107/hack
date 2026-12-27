import zlib from 'node:zlib';
import path from 'node:path';

export const MAX_SUBMISSION_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_EXTRACTED_CHARS = 28000;
const MAX_ZIP_ENTRIES = 25;

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.zip',
  '.docx',
  '.txt',
  '.md',
  '.ipynb',
  '.sql',
  '.csv',
  '.json',
  '.py',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.html',
  '.css',
]);

const TEXT_CODE_EXTENSIONS = new Set([
  '.txt',
  '.md',
  '.sql',
  '.csv',
  '.json',
  '.py',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.html',
  '.css',
]);

export function validateSubmissionArtifactMeta(fileName, fileSizeBytes) {
  if (!fileName) return null;
  if (typeof fileSizeBytes === 'number' && fileSizeBytes > MAX_SUBMISSION_FILE_BYTES) {
    return `File exceeds maximum allowed limit of ${MAX_SUBMISSION_FILE_BYTES} bytes.`;
  }
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return `Unsupported or restricted file extension "${ext}".`;
  }
  return null;
}

function sanitizeText(raw) {
  return String(raw || '')
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .slice(0, MAX_EXTRACTED_CHARS);
}

/**
 * Minimal, safe ZIP reader supporting stored (method 0) and deflated (method 8) entries.
 * Never writes extracted files to disk or executes archive contents.
 */
export function extractTextEntriesFromZipBuffer(buffer, targetSubPathFilter = null) {
  const entries = [];
  let offset = 0;
  let totalChars = 0;

  while (offset + 30 <= buffer.length && entries.length < MAX_ZIP_ENTRIES) {
    const sig = buffer.readUInt32LE(offset);
    if (sig !== 0x04034b50) {
      break;
    }

    const flags = buffer.readUInt16LE(offset + 6);
    const compressionMethod = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);

    const nameStart = offset + 30;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > buffer.length) break;

    const entryName = buffer.toString('utf8', nameStart, nameEnd);
    const dataStart = nameEnd + extraLen;
    const dataEnd = dataStart + compressedSize;

    // Skip encrypted or malformed streams or streaming-descriptor entries cleanly
    if ((flags & 0x08) !== 0 || compressedSize === 0 || dataEnd > buffer.length) {
      break;
    }

    offset = dataEnd;

    const normalized = entryName.replace(/\\/g, '/');
    if (
      normalized.endsWith('/') ||
      normalized.includes('node_modules/') ||
      normalized.includes('.git/') ||
      normalized.includes('__MACOSX/')
    ) {
      continue;
    }

    if (targetSubPathFilter && normalized !== targetSubPathFilter) {
      continue;
    }

    const ext = path.extname(normalized).toLowerCase();
    if (!targetSubPathFilter && !TEXT_CODE_EXTENSIONS.has(ext) && ext !== '.ipynb') {
      continue;
    }

    const slice = buffer.subarray(dataStart, dataEnd);
    let contentBuf = null;
    try {
      if (compressionMethod === 0) {
        contentBuf = slice;
      } else if (compressionMethod === 8) {
        contentBuf = zlib.inflateRawSync(slice);
      }
    } catch {
      continue;
    }

    if (!contentBuf) continue;
    const text = sanitizeText(contentBuf.toString('utf8'));
    if (text.trim().length === 0) continue;

    entries.push({ fileName: normalized, content: text.slice(0, 6000) });
    totalChars += text.length;
    if (totalChars >= MAX_EXTRACTED_CHARS) break;
  }

  return entries;
}

export function extractTextFromIpynb(rawJson) {
  try {
    const parsed = JSON.parse(rawJson);
    const cells = Array.isArray(parsed.cells) ? parsed.cells : [];
    const chunks = [];
    for (let i = 0; i < cells.length; i += 1) {
      const cell = cells[i];
      const src = Array.isArray(cell.source) ? cell.source.join('') : String(cell.source || '');
      if (src.trim()) {
        chunks.push(`[Cell ${i + 1} (${cell.cell_type || 'code'})]\n${src.trim()}`);
      }
    }
    return sanitizeText(chunks.join('\n\n'));
  } catch {
    return sanitizeText(rawJson);
  }
}

export function extractTextFromPdfBuffer(buffer) {
  const latin1 = buffer.toString('latin1');
  const collected = [];

  // 1. Direct PDF parenthesized text literals `( ... ) Tj` / `TJ`
  const literalRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")/g;
  let match;
  while ((match = literalRegex.exec(latin1)) !== null) {
    const decoded = match[1]
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '')
      .replace(/\\t/g, ' ')
      .replace(/\\([()\\])/g, '$1');
    if (/[a-zA-Z0-9]{2,}/.test(decoded)) {
      collected.push(decoded);
    }
  }

  // 2. Fallback printable ASCII run extraction for uncompressed streams
  if (collected.join(' ').trim().length < 80) {
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    while ((match = streamRegex.exec(latin1)) !== null) {
      const streamBytes = Buffer.from(match[1], 'latin1');
      let inflated = null;
      try {
        inflated = zlib.inflateSync(streamBytes).toString('latin1');
      } catch {
        inflated = match[1];
      }
      let inner;
      while ((inner = literalRegex.exec(inflated)) !== null) {
        if (/[a-zA-Z0-9]{2,}/.test(inner[1])) {
          collected.push(inner[1].replace(/\\([()\\])/g, '$1'));
        }
      }
    }
  }

  const joined = sanitizeText(collected.join(' ').replace(/\s{2,}/g, ' ').trim());
  return joined || '[PDF document uploaded; binary layout could not be fully decoded as plain text.]';
}

export function extractTextFromDocxBuffer(buffer) {
  const xmlEntries = extractTextEntriesFromZipBuffer(buffer, 'word/document.xml');
  if (xmlEntries.length === 0) {
    return '[DOCX uploaded; word/document.xml text stream unavailable.]';
  }
  const stripped = xmlEntries[0].content
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  return sanitizeText(stripped);
}

export function extractTextFromBuffer(fileName, buffer) {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.ipynb') {
    return {
      parserUsed: 'jupyter-notebook-json',
      extractedFiles: [fileName],
      text: extractTextFromIpynb(buffer.toString('utf8')),
    };
  }
  if (ext === '.zip') {
    const entries = extractTextEntriesFromZipBuffer(buffer);
    return {
      parserUsed: 'zip-archive-inspector',
      extractedFiles: entries.map((e) => e.fileName),
      text: sanitizeText(
        entries.map((e) => `--- FILE: ${e.fileName} ---\n${e.content}`).join('\n\n')
      ),
    };
  }
  if (ext === '.docx') {
    return {
      parserUsed: 'docx-xml-extractor',
      extractedFiles: [fileName],
      text: extractTextFromDocxBuffer(buffer),
    };
  }
  if (ext === '.pdf') {
    return {
      parserUsed: 'pdf-text-stream-extractor',
      extractedFiles: [fileName],
      text: extractTextFromPdfBuffer(buffer),
    };
  }
  return {
    parserUsed: 'utf8-source-parser',
    extractedFiles: [fileName],
    text: sanitizeText(buffer.toString('utf8')),
  };
}

function isDisallowedHost(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h.startsWith('127.') ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.startsWith('::ffff:127.') ||
    h.startsWith('fc') ||
    h.startsWith('fd') ||
    h.startsWith('fe80:') ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^(10\.|192\.168\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) {
    return true;
  }
  return false;
}

export async function fetchSafeProjectUrlSummary(rawUrl) {
  if (!rawUrl || !rawUrl.trim()) return null;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { url: rawUrl, accessible: false, note: 'Invalid URL format' };
  }

  if (!['http:', 'https:'].includes(parsed.protocol) || isDisallowedHost(parsed.hostname)) {
    return { url: rawUrl, accessible: false, note: 'Blocked unsafe or local network URL' };
  }

  // GitHub repository shortcut: fetch public API + README safely
  if (parsed.hostname.toLowerCase() === 'github.com') {
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2) {
      const owner = parts[0];
      const repo = parts[1].replace(/\.git$/, '');
      try {
        const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/readme`, {
          headers: { Accept: 'application/vnd.github.raw+json', 'User-Agent': 'MeritIQ-Evaluator' },
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const readmeText = sanitizeText(await res.text());
          return {
            url: rawUrl,
            accessible: true,
            sourceType: 'github_readme',
            excerpt: readmeText.slice(0, 6000),
          };
        }
      } catch {
        return { url: rawUrl, accessible: false, note: 'GitHub repository unreachable or private' };
      }
    }
  }

  try {
    const res = await fetch(parsed.toString(), {
      headers: { 'User-Agent': 'MeritIQ-Evaluator' },
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    if (res.status >= 300 && res.status < 400) {
      return { url: rawUrl, accessible: false, note: 'Redirects blocked for SSRF safety' };
    }
    if (!res.ok) {
      return { url: rawUrl, accessible: false, note: `HTTP ${res.status}` };
    }
    const text = (await res.text()).slice(0, 50000);
    const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const stripped = text
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return {
      url: rawUrl,
      accessible: true,
      sourceType: 'web_page',
      title: titleMatch ? titleMatch[1].trim() : parsed.hostname,
      excerpt: stripped.slice(0, 4000),
    };
  } catch {
    return { url: rawUrl, accessible: false, note: 'Timed out or unreachable URL' };
  }
}

export function extractSubmissionCodeSignals(combinedText) {
  const text = String(combinedText || '');
  const fnMatches = new Set();
  const importMatches = new Set();

  const fnRegex = /\b(?:function|async function|def|export (?:async )?function|const)\s+([a-zA-Z_][a-zA-Z0-9_]{2,40})/g;
  let m;
  while ((m = fnRegex.exec(text)) !== null && fnMatches.size < 16) {
    fnMatches.add(m[1]);
  }

  const impRegex = /\b(?:import|from|require\()\s*['"]?([@a-zA-Z0-9_./-]{2,50})/g;
  while ((m = impRegex.exec(text)) !== null && importMatches.size < 16) {
    importMatches.add(m[1]);
  }

  const usesErrorHandling = /\b(try|catch|except|throw|raise|onError|status\s*>=|error)\b/i.test(text);
  const usesTests = /\b(describe|it\(|test\(|assert|pytest|expect\(|unittest)\b/i.test(text);
  const usesAuthOrSecurity = /\b(auth|jwt|rls|row level security|policy|bcrypt|hash|sanitize|zod|validation)\b/i.test(text);
  const usesDatabaseOrSql = /\b(select|insert|update|create table|index|supabase|postgres|sql|join)\b/i.test(text);
  const usesAsyncOrConcurrency = /\b(async|await|promise\.all|rate limit|cache|redis|queue|debounce)\b/i.test(text);

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 20);

  return {
    charCount: text.length,
    lineCount: lines.length,
    symbols: Array.from(fnMatches),
    imports: Array.from(importMatches),
    usesErrorHandling,
    usesTests,
    usesAuthOrSecurity,
    usesDatabaseOrSql,
    usesAsyncOrConcurrency,
    sampleSnippets: lines.slice(0, 6),
  };
}
