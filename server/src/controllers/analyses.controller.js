export function createAnalysesController(options = {}) {
  const { analysisService } = options;

  async function createAnalysis(req, res, next) {
    try {
      const { repositoryUrl } = req.validatedBody;
      const result = await analysisService.createOrReuseAnalysis({
        userId: req.user.id,
        repositoryUrl,
      });

      res.status(result.cacheHit ? 200 : 201).json({ data: result });
    } catch (err) {
      next(err);
    }
  }

  async function listAnalyses(req, res, next) {
    try {
      const { page, limit } = req.validatedQuery;
      const data = await analysisService.listAnalyses({
        userId: req.user.id,
        page,
        limit,
      });

      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  }

  async function getAnalysis(req, res, next) {
    try {
      const { id } = req.validatedParams;
      const data = await analysisService.getAnalysisById({
        userId: req.user.id,
        analysisId: id,
      });

      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  }

  async function deleteAnalysis(req, res, next) {
    try {
      const { id } = req.validatedParams;
      await analysisService.deleteAnalysisById({
        userId: req.user.id,
        analysisId: id,
      });

      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }

  return {
    createAnalysis,
    listAnalyses,
    getAnalysis,
    deleteAnalysis,
  };
}
