import mongoose from 'mongoose';
import { ANALYSIS_LIMITS } from '../analysis/limits.js';
import { analyzeRepository } from '../analysis/index.js';
import { Analysis } from '../models/Analysis.js';
import { AppError } from '../utils/AppError.js';
import { parseGitHubRepoUrl } from '../utils/githubUrl.js';
import { fetchRepositorySnapshot, resolveRepositoryHead } from './repository.service.js';

function getUtcDateKey() {
  return new Date().toISOString().slice(0, 10);
}

export function enforceBsonReportCap(
  payload,
  maxBsonBytes = ANALYSIS_LIMITS.MAX_REPORT_BSON_BYTES,
) {
  const { calculateObjectSize } = mongoose.mongo.BSON;
  const candidate = {
    ...payload,
    coverage: {
      ...payload.coverage,
      limitations: [...payload.coverage.limitations],
    },
    graph: {
      ...payload.graph,
      unknownImports: [...payload.graph.unknownImports],
    },
    issues: [...payload.issues],
    issuesOmitted: 0,
    totalIssuesCount: payload.issues.length,
  };

  if (calculateObjectSize(candidate) <= maxBsonBytes) {
    return candidate;
  }

  let low = 0;
  let high = candidate.issues.length;
  let bestCount = 0;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const omitted = candidate.totalIssuesCount - mid;
    const trial = {
      ...candidate,
      issues: candidate.issues.slice(0, mid),
      issuesOmitted: omitted,
      coverage: {
        ...candidate.coverage,
        limitations: [
          ...payload.coverage.limitations,
          `${omitted} issue(s) omitted to remain within the report storage size limit; score deductions remain exact.`,
        ],
      },
    };

    if (calculateObjectSize(trial) <= maxBsonBytes) {
      bestCount = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  const finalOmitted = candidate.totalIssuesCount - bestCount;
  candidate.issues = candidate.issues.slice(0, bestCount);
  candidate.issuesOmitted = finalOmitted;
  if (finalOmitted > 0) {
    candidate.coverage.limitations.push(
      `${finalOmitted} issue(s) omitted to remain within the report storage size limit; score deductions remain exact.`,
    );
  }

  if (calculateObjectSize(candidate) > maxBsonBytes && candidate.graph.unknownImports.length > 0) {
    candidate.graph.unknownImports = candidate.graph.unknownImports.slice(0, 50);
    candidate.coverage.limitations.push(
      'Unknown import location details truncated to remain within the report storage size limit.',
    );
  }

  if (calculateObjectSize(candidate) > maxBsonBytes) {
    throw new AppError(
      422,
      'REPORT_TOO_LARGE',
      'Generated report exceeds maximum allowed storage size.',
    );
  }

  return candidate;
}

function serializeFullReport(doc) {
  return {
    id: String(doc._id),
    repository: doc.repository,
    analyzerVersion: doc.analyzerVersion,
    status: doc.status,
    coverage: doc.coverage,
    metrics: doc.metrics,
    graph: doc.graph,
    files: doc.files,
    issues: doc.issues,
    issuesOmitted: doc.issuesOmitted ?? 0,
    totalIssuesCount: doc.totalIssuesCount ?? doc.issues?.length ?? 0,
    score: doc.score,
    recommendations: doc.recommendations,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function serializeSummary(doc) {
  return {
    id: String(doc._id),
    repository: doc.repository,
    analyzerVersion: doc.analyzerVersion,
    status: doc.status,
    coverage: {
      status: doc.coverage.status,
      analyzedFiles: doc.coverage.analyzedFiles,
      eligibleFiles: doc.coverage.eligibleFiles,
      treeTruncated: doc.coverage.treeTruncated,
    },
    metrics: doc.metrics,
    score: doc.score,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function createAnalysisService(options = {}) {
  const { githubService, limits = ANALYSIS_LIMITS } = options;

  const maxActiveGlobal = limits.MAX_ACTIVE_SCANS_GLOBAL ?? ANALYSIS_LIMITS.MAX_ACTIVE_SCANS_GLOBAL;
  const maxActivePerUser =
    limits.MAX_ACTIVE_SCANS_PER_USER ?? ANALYSIS_LIMITS.MAX_ACTIVE_SCANS_PER_USER;
  const maxReportsPerUser = limits.MAX_REPORTS_PER_USER ?? ANALYSIS_LIMITS.MAX_REPORTS_PER_USER;
  const dailyScansPerUser = limits.DAILY_SCANS_PER_USER ?? ANALYSIS_LIMITS.DAILY_SCANS_PER_USER;
  const maxBsonBytes = limits.MAX_REPORT_BSON_BYTES ?? ANALYSIS_LIMITS.MAX_REPORT_BSON_BYTES;
  const analyzerVersion = limits.ANALYZER_VERSION ?? ANALYSIS_LIMITS.ANALYZER_VERSION;

  let activeGlobalScans = 0;
  const activeUserScans = new Map();
  const inFlightByKey = new Map();
  const dailyUsageByUser = new Map();

  function getUserActiveCount(userId) {
    return activeUserScans.get(userId) || 0;
  }

  function getDailyScanCount(userId) {
    const today = getUtcDateKey();
    const record = dailyUsageByUser.get(userId);
    if (!record || record.dateKey !== today) {
      return 0;
    }
    return record.count;
  }

  function incrementDailyScanCount(userId) {
    const today = getUtcDateKey();
    const current = getDailyScanCount(userId);
    dailyUsageByUser.set(userId, { dateKey: today, count: current + 1 });
  }

  async function runAndPersistAnalysis({ userId, canonicalUrl }) {
    const head = await resolveRepositoryHead({ url: canonicalUrl, githubService });
    const cacheQuery = {
      userId,
      'repository.githubId': head.metadata.githubId,
      'repository.commitSha': head.commitSha,
      analyzerVersion,
    };

    const existing = await Analysis.findOne(cacheQuery).select('_id status').lean();
    if (existing && existing.status === 'complete') {
      return {
        id: String(existing._id),
        status: existing.status,
        cacheHit: true,
      };
    }

    if (!existing) {
      const savedCount = await Analysis.countDocuments({ userId });
      if (savedCount >= maxReportsPerUser) {
        throw new AppError(
          429,
          'RATE_LIMITED',
          `Saved report limit reached (max ${maxReportsPerUser} reports). Delete an older report before running a new scan.`,
        );
      }
    }

    if (getDailyScanCount(userId) >= dailyScansPerUser) {
      throw new AppError(
        429,
        'RATE_LIMITED',
        `Daily scan quota reached (${dailyScansPerUser} fresh scans per day).`,
        { retryAfter: 3600 },
      );
    }

    const snapshot = await fetchRepositorySnapshot({
      url: canonicalUrl,
      githubService,
      limits,
      prefetched: head,
    });

    const analyzed = analyzeRepository(snapshot);
    const boundedDoc = enforceBsonReportCap(
      {
        userId: new mongoose.Types.ObjectId(userId),
        repository: snapshot.repository,
        analyzerVersion: analyzed.analyzerVersion,
        status: analyzed.status,
        coverage: analyzed.coverage,
        metrics: analyzed.metrics,
        graph: analyzed.graph,
        files: analyzed.files,
        issues: analyzed.issues,
        score: analyzed.score,
        recommendations: analyzed.recommendations,
      },
      maxBsonBytes,
    );

    incrementDailyScanCount(userId);

    if (existing) {
      const updated = await Analysis.findOneAndUpdate(
        { _id: existing._id, userId },
        { $set: boundedDoc },
        { returnDocument: 'after', runValidators: true },
      ).lean();

      return {
        id: String(updated._id),
        status: updated.status,
        cacheHit: false,
      };
    }

    try {
      const created = await Analysis.create(boundedDoc);
      return {
        id: String(created._id),
        status: created.status,
        cacheHit: false,
      };
    } catch (err) {
      if (err?.code === 11000) {
        const raceWinner = await Analysis.findOne(cacheQuery).select('_id status').lean();
        if (raceWinner) {
          return {
            id: String(raceWinner._id),
            status: raceWinner.status,
            cacheHit: true,
          };
        }
      }
      throw err;
    }
  }

  async function createOrReuseAnalysis({ userId, repositoryUrl }) {
    const parsed = parseGitHubRepoUrl(repositoryUrl);
    const inFlightKey = `${userId}:${parsed.canonicalUrl.toLowerCase()}`;

    const existingPromise = inFlightByKey.get(inFlightKey);
    if (existingPromise) {
      const sharedResult = await existingPromise;
      return {
        ...sharedResult,
        cacheHit: true,
      };
    }

    if (activeGlobalScans >= maxActiveGlobal || getUserActiveCount(userId) >= maxActivePerUser) {
      throw new AppError(
        429,
        'ANALYSIS_BUSY',
        'Another repository analysis is currently running. Please try again shortly.',
        { retryAfter: 10 },
      );
    }

    activeGlobalScans += 1;
    activeUserScans.set(userId, getUserActiveCount(userId) + 1);

    const scanPromise = runAndPersistAnalysis({
      userId,
      canonicalUrl: parsed.canonicalUrl,
    }).finally(() => {
      inFlightByKey.delete(inFlightKey);
      activeGlobalScans = Math.max(0, activeGlobalScans - 1);
      const nextUserCount = getUserActiveCount(userId) - 1;
      if (nextUserCount <= 0) {
        activeUserScans.delete(userId);
      } else {
        activeUserScans.set(userId, nextUserCount);
      }
    });

    inFlightByKey.set(inFlightKey, scanPromise);
    return scanPromise;
  }

  async function listAnalyses({ userId, page, limit }) {
    const filter = { userId };
    const skip = (page - 1) * limit;

    const [docs, total] = await Promise.all([
      Analysis.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select(
          '_id repository analyzerVersion status coverage.status coverage.analyzedFiles coverage.eligibleFiles coverage.treeTruncated metrics score createdAt updatedAt',
        )
        .lean(),
      Analysis.countDocuments(filter),
    ]);

    return {
      items: docs.map(serializeSummary),
      page,
      limit,
      total,
    };
  }

  async function getAnalysisById({ userId, analysisId }) {
    const doc = await Analysis.findOne({ _id: analysisId, userId }).lean();
    if (!doc) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Analysis report not found.');
    }
    return serializeFullReport(doc);
  }

  async function deleteAnalysisById({ userId, analysisId }) {
    const deleted = await Analysis.findOneAndDelete({ _id: analysisId, userId }).lean();
    if (!deleted) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Analysis report not found.');
    }
  }

  return {
    createOrReuseAnalysis,
    listAnalyses,
    getAnalysisById,
    deleteAnalysisById,
  };
}
