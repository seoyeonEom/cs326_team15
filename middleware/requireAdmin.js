export const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).send("Login required.");
  }

  if (req.user.role !== "admin") {
    return res.status(403).send("Administrator access required.");
  }

  next();
};
