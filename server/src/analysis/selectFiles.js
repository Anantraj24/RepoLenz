import path from 'node:path';
import { ANALYSIS_LIMITS } from './limits.js';

const REGULAR_BLOB_MODES = new Set(['100644', '100755']);
const SUPPORTED_SOURCE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']);
const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.next',
  'vendor',
  '.git',
]);

const PRIORITY_PREFIXES = ['src/', 'app/', 'lib/', 'client/src/', 'server/src/'];

function isSafePosixPath(rawPath) {
  if (typeof rawPath !== 'string' || !rawPath) {
    return false;
  }
  if (rawPath.startsWith('/') || rawPath.includes('\\') || rawPath.includes('\0')) {
    return false;
  }
  const normalized = path.posix.normalize(rawPath);
  if (normalized === '.' || normalized === '..' || normalized.startsWith('../')) {
    return false;
  }
  return normalized === rawPath;
}

function hasExcludedDirectory(posixPath) {
  const segments = posixPath.split('/');
  for (let i = 0; i < segments.length - 1; i += 1) {
    if (EXCLUDED_DIRS.has(segments[i].toLowerCase())) {
      return true;
    }
  }
  return false;
}

function isGeneratedOrMinifiedFile(posixPath) {
  const lower = posixPath.toLowerCase();
  return (
    lower.endsWith('.d.ts') ||
    lower.endsWith('.d.mts') ||
    lower.endsWith('.d.cts') ||
    lower.endsWith('.min.js') ||
    lower.endsWith('.min.mjs') ||
    lower.endsWith('.min.cjs')
  );
}

function isSupportedSourcePath(posixPath) {
  if (isGeneratedOrMinifiedFile(posixPath)) {
    return false;
  }
  const ext = path.posix.extname(posixPath).toLowerCase();
  return SUPPORTED_SOURCE_EXTENSIONS.has(ext);
}

function getPriorityRank(posixPath) {
  const lower = posixPath.toLowerCase();
  const isTestOrConfig =
    lower.includes('/__tests__/') ||
    lower.startsWith('test/') ||
    lower.startsWith('tests/') ||
    lower.includes('/test/') ||
    lower.includes('/tests/') ||
    /\.(test|spec|config)\.[cm]?[jt]sx?$/.test(lower);

  if (isTestOrConfig) {
    return 2;
  }

  const depth = posixPath.split('/').length;
  if (depth === 1 || PRIORITY_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return 0;
  }

  return 1;
}

function compareCandidates(a, b) {
  const rankDiff = getPriorityRank(a.path) - getPriorityRank(b.path);
  if (rankDiff !== 0) {
    return rankDiff;
  }

  const depthDiff = a.path.split('/').length - b.path.split('/').length;
  if (depthDiff !== 0) {
    return depthDiff;
  }

  if (a.path < b.path) return -1;
  if (a.path > b.path) return 1;
  return 0;
}

export function selectRepositoryFiles(treeEntries, options = {}) {
  const maxTreeEntries = options.maxTreeEntries ?? ANALYSIS_LIMITS.MAX_TREE_ENTRIES;
  const maxFiles = options.maxFiles ?? ANALYSIS_LIMITS.MAX_FILES;
  const maxFileBytes = options.maxFileBytes ?? ANALYSIS_LIMITS.MAX_FILE_BYTES;

  const entries = Array.isArray(treeEntries) ? treeEntries : [];
  const treeEnumerationCapped = entries.length > maxTreeEntries;
  const processedEntries = entries.slice(0, maxTreeEntries);

  const skippedReasons = {};
  const skippedFiles = [];
  const eligibleCandidates = [];
  const knownSourcePaths = new Set();
  const knownBlobPaths = new Set();
  let manifestEntry = null;

  function recordSkip(filePath, reason) {
    skippedReasons[reason] = (skippedReasons[reason] || 0) + 1;
    if (skippedFiles.length < 200) {
      skippedFiles.push({ path: filePath, reason });
    }
  }

  for (const entry of processedEntries) {
    const filePath = entry?.path;
    if (!isSafePosixPath(filePath)) {
      continue;
    }

    if (entry.type === 'tree') {
      continue;
    }

    if (entry.type !== 'blob' || !REGULAR_BLOB_MODES.has(entry.mode)) {
      recordSkip(filePath, 'non_regular_blob');
      continue;
    }

    knownBlobPaths.add(filePath);

    if (hasExcludedDirectory(filePath)) {
      recordSkip(filePath, 'excluded_directory');
      continue;
    }

    if (filePath === 'package.json') {
      const size = typeof entry.size === 'number' ? entry.size : 0;
      if (size > maxFileBytes) {
        recordSkip(filePath, 'manifest_too_large');
      } else {
        manifestEntry = {
          path: filePath,
          sha: entry.sha,
          size,
          mode: entry.mode,
        };
      }
      continue;
    }

    if (isGeneratedOrMinifiedFile(filePath)) {
      recordSkip(filePath, 'excluded_generated_or_minified');
      continue;
    }

    if (!isSupportedSourcePath(filePath)) {
      continue;
    }

    knownSourcePaths.add(filePath);

    const size = typeof entry.size === 'number' ? entry.size : 0;
    if (size > maxFileBytes) {
      recordSkip(filePath, 'file_too_large');
      continue;
    }

    if (typeof entry.sha !== 'string' || !entry.sha) {
      recordSkip(filePath, 'missing_sha');
      continue;
    }

    eligibleCandidates.push({
      path: filePath,
      sha: entry.sha,
      size,
      mode: entry.mode,
    });
  }

  eligibleCandidates.sort(compareCandidates);

  const selectedFiles = eligibleCandidates.slice(0, maxFiles);
  const overflowFiles = eligibleCandidates.slice(maxFiles);

  for (const skipped of overflowFiles) {
    recordSkip(skipped.path, 'file_limit_exceeded');
  }

  return {
    selectedFiles,
    manifestEntry,
    eligibleFilesCount: knownSourcePaths.size,
    processedEntriesCount: processedEntries.length,
    treeEnumerationCapped,
    skippedFiles,
    skippedReasons,
    knownSourcePaths,
    knownBlobPaths,
  };
}
