import * as adminService from "../services/adminService.js";

export const index = async (req, res) => {
  const data = await adminService.getAdminData(req.query.userId);

  if (!data) {
    return res.status(400).send("Invalid user.");
  }

  return res.status(200).render("admin", {
    title: "Administration",
    ...data,
  });
};

export const records = async (req, res) => {
  const data = await adminService.getAdminData(req.query.userId);

  if (!data) {
    return res.status(400).send("Invalid user.");
  }

  return res.status(200).render("partials/admin-records", data);
};
