const message = "you must be logged in to do that.";

export const requireLogin = (req, res, next) => {
  if (req.user) {
    return next();
  }

  if (req.get("HX-Request") === "true") {
    res.set("HX-Redirect", "/login");
    return res.status(200).send("");
  }

  if (req.method === "GET" && req.accepts(["json", "html"]) === "html") {
    return res.redirect(302, "/login");
  }

  if (req.is("application/x-www-form-urlencoded")) {
    return res.redirect(303, "/login");
  }

  return res.status(401).json({ error: message });
};
