import { ANALYSIS_LIMITS } from '../analysis/limits.js';
import { selectRepositoryFiles } from '../analysis/selectFiles.js';
import { AppError } from '../utils/AppError.js';
import { parseGitHubRepoUrl } from '../utils/githubUrl.js';

export async function resolveRepositoryHead({ url, githubService, signal }) {
  const { owner, repo, canonicalUrl } = parseGitHubRepoUrl(url);
  const metadata = await githubService.getRepositoryMetadata({
    owner,
    repo,
    canonicalUrl,
    signal,
  });

  const { commitSha, treeSha } = await githubService.getBranchHeadCommit({
    owner: metadata.owner,
    repo: metadata.name,
    branch: metadata.defaultBranch,
    signal,
  });

  return {
    metadata: {
      ...metadata,
      commitSha,
    },
    commitSha,
    treeSha,
  };
}

export async function inspectRepository({ url, githubService, signal }) {
  const { metadata } = await resolveRepositoryHead({ url, githubService, signal });
  return metadata;
}

export async function fetchRepositorySnapshot({
  url,
  githubService,
  limits = ANALYSIS_LIMITS,
  signal: parentSignal,
  prefetched = null,
}) {
  const parsed = parseGitHubRepoUrl(url);
  const scanController = new AbortController();
  let scanTimedOut = false;

  const deadlineMs = limits.SCAN_BUDGET_MS ?? ANALYSIS_LIMITS.SCAN_BUDGET_MS;
  const deadlineTimer = setTimeout(() => {
    scanTimedOut = true;
    scanController.abort();
  }, deadlineMs);

  const onParentAbort = () => scanController.abort();
  if (parentSignal) {
    if (parentSignal.aborted) {
      clearTimeout(deadlineTimer);
      scanController.abort();
    } else {
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
  }

  try {
    let metadata;
    let commitSha;
    let treeSha;

    if (prefetched) {
      metadata = prefetched.metadata;
      commitSha = prefetched.commitSha;
      treeSha = prefetched.treeSha;
    } else {
      metadata = await githubService.getRepositoryMetadata({
        owner: parsed.owner,
        repo: parsed.repo,
        canonicalUrl: parsed.canonicalUrl,
        signal: scanController.signal,
      });

      const head = await githubService.getBranchHeadCommit({
        owner: metadata.owner,
        repo: metadata.name,
        branch: metadata.defaultBranch,
        signal: scanController.signal,
      });
      commitSha = head.commitSha;
      treeSha = head.treeSha;
    }

    const treeResult = await githubService.getRecursiveTree({
      owner: metadata.owner,
      repo: metadata.name,
      treeSha,
      signal: scanController.signal,
    });

    const selection = selectRepositoryFiles(treeResult.entries, {
      maxTreeEntries: limits.MAX_TREE_ENTRIES,
      maxFiles: limits.MAX_FILES,
      maxFileBytes: limits.MAX_FILE_BYTES,
    });

    const skippedFiles = [...selection.skippedFiles];
    const skippedReasons = { ...selection.skippedReasons };

    function addSkip(filePath, reason) {
      skippedReasons[reason] = (skippedReasons[reason] || 0) + 1;
      if (skippedFiles.length < 200) {
        skippedFiles.push({ path: filePath, reason });
      }
    }

    let manifest = null;
    let manifestStatus = selection.manifestEntry ? 'ok' : 'missing';

    if (selection.manifestEntry && !scanController.signal.aborted) {
      try {
        const blob = await githubService.getBlobText({
          owner: metadata.owner,
          repo: metadata.name,
          sha: selection.manifestEntry.sha,
          maxBytes: limits.MAX_FILE_BYTES,
          signal: scanController.signal,
        });
        const parsedPkg = JSON.parse(blob.text);
        if (parsedPkg && typeof parsedPkg === 'object' && !Array.isArray(parsedPkg)) {
          manifest = parsedPkg;
        } else {
          manifestStatus = 'invalid';
        }
      } catch (err) {
        if (err instanceof AppError && err.code === 'RATE_LIMITED') {
          throw err;
        }
        manifestStatus = 'unreadable';
      }
    }

    const maxConcurrent = Math.max(1, limits.MAX_CONCURRENT_GITHUB_CALLS ?? 3);
    const maxTotalSourceBytes = limits.MAX_TOTAL_SOURCE_BYTES ?? 2 * 1024 * 1024;
    const maxFileBytes = limits.MAX_FILE_BYTES ?? 100 * 1024;

    const fetchedFiles = [];
    const failedFiles = [];
    let totalDecodedBytes = 0;
    let totalBudgetExceeded = false;
    let nextIndex = 0;

    async function worker() {
      while (true) {
        if (scanController.signal.aborted || totalBudgetExceeded) {
          return;
        }

        const currentIndex = nextIndex;
        nextIndex += 1;
        if (currentIndex >= selection.selectedFiles.length) {
          return;
        }

        const fileEntry = selection.selectedFiles[currentIndex];
        if (totalDecodedBytes + fileEntry.size > maxTotalSourceBytes) {
          totalBudgetExceeded = true;
          addSkip(fileEntry.path, 'total_source_budget_exceeded');
          continue;
        }

        try {
          const blob = await githubService.getBlobText({
            owner: metadata.owner,
            repo: metadata.name,
            sha: fileEntry.sha,
            maxBytes: maxFileBytes,
            signal: scanController.signal,
          });

          if (totalBudgetExceeded || totalDecodedBytes + blob.byteLength > maxTotalSourceBytes) {
            totalBudgetExceeded = true;
            addSkip(fileEntry.path, 'total_source_budget_exceeded');
            continue;
          }

          totalDecodedBytes += blob.byteLength;
          fetchedFiles.push({
            path: fileEntry.path,
            sha: fileEntry.sha,
            byteLength: blob.byteLength,
            content: blob.text,
          });
        } catch (err) {
          if (err instanceof AppError && err.code === 'RATE_LIMITED') {
            throw err;
          }
          const reason =
            err instanceof AppError
              ? err.code.toLowerCase()
              : scanTimedOut
                ? 'scan_timeout'
                : 'blob_fetch_failed';
          failedFiles.push({
            path: fileEntry.path,
            reason,
          });
          addSkip(fileEntry.path, reason);
        }
      }
    }

    const workerCount = Math.min(maxConcurrent, selection.selectedFiles.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker()));

    if (totalBudgetExceeded) {
      while (nextIndex < selection.selectedFiles.length) {
        const leftover = selection.selectedFiles[nextIndex];
        nextIndex += 1;
        addSkip(leftover.path, 'total_source_budget_exceeded');
      }
    }

    if (scanTimedOut) {
      while (nextIndex < selection.selectedFiles.length) {
        const leftover = selection.selectedFiles[nextIndex];
        nextIndex += 1;
        addSkip(leftover.path, 'scan_timeout');
      }
      if (fetchedFiles.length === 0 && selection.selectedFiles.length > 0) {
        throw new AppError(504, 'SCAN_TIMEOUT', 'Repository scan exceeded the time budget.');
      }
    }

    fetchedFiles.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

    return {
      repository: {
        ...metadata,
        commitSha,
      },
      treeTruncated: treeResult.truncated || selection.treeEnumerationCapped,
      treeEnumerationCapped: selection.treeEnumerationCapped,
      eligibleFilesCount: selection.eligibleFilesCount,
      attemptedFilesCount: selection.selectedFiles.length,
      fetchedFiles,
      failedFiles,
      skippedFiles,
      skippedReasons,
      knownSourcePaths: selection.knownSourcePaths,
      knownBlobPaths: selection.knownBlobPaths,
      manifest,
      manifestStatus,
      totalDecodedBytes,
      timedOut: scanTimedOut,
      totalBudgetExceeded,
    };
  } catch (err) {
    if (scanTimedOut && (!(err instanceof AppError) || err.code === 'SCAN_TIMEOUT')) {
      throw new AppError(504, 'SCAN_TIMEOUT', 'Repository scan exceeded the time budget.');
    }
    throw err;
  } finally {
    clearTimeout(deadlineTimer);
    parentSignal?.removeEventListener?.('abort', onParentAbort);
  }
}
