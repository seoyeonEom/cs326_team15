import * as leaderboardService from "../services/leaderboardService.js";

const fromForm = (req) => Boolean(req.is("application/x-www-form-urlencoded"));

export const updateParticipation = async (req, res) => {
  const result = await leaderboardService.setLeaderboardOptIn(
    req.user,
    req.body?.optInLeaderboard,
  );

  if (!result.ok) {
    res.status(result.error.status).json({ error: result.error.message });
    return;
  }

  if (fromForm(req)) {
    res.redirect(303, "/#leaderboard-title");
    return;
  }

  res.status(200).json(result.value);
};
