import mongoose from 'mongoose';

const repositorySubSchema = new mongoose.Schema(
  {
    githubId: { type: String, required: true, trim: true },
    owner: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    defaultBranch: { type: String, required: true, trim: true },
    commitSha: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    stars: { type: Number, default: 0, min: 0 },
    forks: { type: Number, default: 0, min: 0 },
    primaryLanguage: { type: String, default: null },
  },
  { _id: false },
);

const coverageSubSchema = new mongoose.Schema(
  {
    treeTruncated: { type: Boolean, required: true },
    eligibleFiles: { type: Number, required: true, min: 0 },
    attemptedFiles: { type: Number, required: true, min: 0 },
    analyzedFiles: { type: Number, required: true, min: 0 },
    skippedFiles: { type: Number, required: true, min: 0 },
    parseFailures: { type: Number, required: true, min: 0 },
    skippedReasons: { type: mongoose.Schema.Types.Mixed, default: {} },
    limitations: { type: [String], default: [] },
    status: { type: String, enum: ['complete', 'partial', 'unsupported'], required: true },
  },
  { _id: false },
);

const metricsSubSchema = new mongoose.Schema(
  {
    physicalLines: { type: Number, required: true, min: 0 },
    functions: { type: Number, required: true, min: 0 },
    imports: { type: Number, required: true, min: 0 },
    maxComplexity: { type: Number, default: null },
    averageComplexity: { type: Number, default: null },
    analyzedFiles: { type: Number, required: true, min: 0 },
    cycleGroups: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const graphNodeSubSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    path: { type: String, required: true },
    complexity: { type: Number, default: null },
    lines: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const graphEdgeSubSchema = new mongoose.Schema(
  {
    source: { type: String, required: true },
    target: { type: String, required: true },
  },
  { _id: false },
);

const unknownImportSubSchema = new mongoose.Schema(
  {
    path: { type: String, required: true },
    line: { type: Number, default: null },
    specifier: { type: String, default: null },
    reason: { type: String, required: true },
  },
  { _id: false },
);

const graphSubSchema = new mongoose.Schema(
  {
    nodes: { type: [graphNodeSubSchema], default: [] },
    edges: { type: [graphEdgeSubSchema], default: [] },
    cycleGroups: { type: [[String]], default: [] },
    externalPackages: { type: [String], default: [] },
    builtinModules: { type: [String], default: [] },
    unknownImports: { type: [unknownImportSubSchema], default: [] },
  },
  { _id: false },
);

const fileRecordSubSchema = new mongoose.Schema(
  {
    path: { type: String, required: true },
    status: {
      type: String,
      enum: ['analyzed', 'parse_error', 'failed', 'skipped'],
      required: true,
    },
    lines: { type: Number, default: null },
    complexity: { type: Number, default: null },
  },
  { _id: false },
);

const issueSubSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    ruleId: { type: String, required: true },
    severity: { type: String, enum: ['info', 'low', 'medium', 'high'], required: true },
    confidence: { type: String, enum: ['confirmed-pattern', 'candidate'], required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    path: { type: String, default: null },
    line: { type: Number, default: null },
    evidence: { type: String, default: null },
    recommendation: { type: String, required: true },
  },
  { _id: false },
);

const deductionSubSchema = new mongoose.Schema(
  {
    ruleId: { type: String, required: true },
    count: { type: Number, required: true, min: 0 },
    points: { type: Number, required: true, min: 0 },
    maxPoints: { type: Number, required: true, min: 0 },
    available: { type: Boolean, required: true },
  },
  { _id: false },
);

const scoreSubSchema = new mongoose.Schema(
  {
    value: { type: Number, default: null, min: 0, max: 100 },
    provisional: { type: Boolean, required: true },
    version: { type: String, required: true },
    deductions: { type: [deductionSubSchema], default: [] },
    unavailableRules: { type: [String], default: [] },
  },
  { _id: false },
);

const recommendationSubSchema = new mongoose.Schema(
  {
    ruleId: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
  },
  { _id: false },
);

const analysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    repository: { type: repositorySubSchema, required: true },
    analyzerVersion: { type: String, required: true, default: 'v1' },
    status: { type: String, enum: ['complete', 'partial', 'unsupported'], required: true },
    coverage: { type: coverageSubSchema, required: true },
    metrics: { type: metricsSubSchema, required: true },
    graph: { type: graphSubSchema, required: true },
    files: { type: [fileRecordSubSchema], default: [] },
    issues: { type: [issueSubSchema], default: [] },
    issuesOmitted: { type: Number, default: 0, min: 0 },
    totalIssuesCount: { type: Number, default: 0, min: 0 },
    score: { type: scoreSubSchema, required: true },
    recommendations: { type: [recommendationSubSchema], default: [] },
  },
  {
    timestamps: true,
  },
);

analysisSchema.index({ userId: 1, createdAt: -1 });
analysisSchema.index(
  {
    userId: 1,
    'repository.githubId': 1,
    'repository.commitSha': 1,
    analyzerVersion: 1,
  },
  { unique: true },
);

export const Analysis = mongoose.models.Analysis || mongoose.model('Analysis', analysisSchema);
