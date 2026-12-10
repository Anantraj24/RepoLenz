import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export async function requireAuth(req, _res, next) {
  const userId = req.session?.userId;
  if (!userId || !mongoose.isValidObjectId(userId)) {
    next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
    return;
  }

  try {
    const user = await User.findById(userId).select('_id githubLogin avatarUrl').lean();
    if (!user) {
      next(new AppError(401, 'UNAUTHENTICATED', 'Authentication is required.'));
      return;
    }

    req.user = {
      id: String(user._id),
      githubLogin: user.githubLogin,
      avatarUrl: user.avatarUrl || '',
    };
    next();
  } catch (err) {
    next(err);
  }
}
