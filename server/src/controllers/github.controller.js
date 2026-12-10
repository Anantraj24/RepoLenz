import { inspectRepository } from '../services/repository.service.js';

export function createGitHubController(options = {}) {
  const { githubService } = options;

  async function getRepository(req, res, next) {
    try {
      const { url } = req.validatedQuery;
      const data = await inspectRepository({ url, githubService });
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  }

  return {
    getRepository,
  };
}
