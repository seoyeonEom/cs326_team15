import { getSession } from "../sessions.js";
import * as userRepository from "../repositories/userRepository.js";

export const attachUser = async (req, res, next) => {
  try {
    const sessionId = req.signedCookies.sessionId;

    const session = sessionId ? getSession(sessionId) : undefined;

    if (session) {
      const account = await userRepository.findById(session.userId);

      if (account) {
        req.user = {
          id: String(account._id),
          username: account.username,
          role: account.role,
          optInLeaderboard: account.optInLeaderboard === true,
        };
      }
    }

    res.locals.user = req.user ?? null;
    next();
  } catch (error) {
    next(error);
  }
};
