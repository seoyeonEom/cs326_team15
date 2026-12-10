import * as goalsService from "../services/goalsService.js";
import { isValidId } from "../repositories/goalsRepository.js";

export const index = async (req, res) => {
  const goals = await goalsService.listGoals(req.user);

  res.status(200).render("goals", {
    title: "Weekly Goals",
    goals,
  });
};

export const list = async (req, res) => {
  const goals = await goalsService.listGoals(req.user);

  res.set("X-Total-Count", goals.length);
  res.status(200).json(goals);
};

export const show = async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    res.status(400).json({ error: "id must be a valid id" });
    return;
  }
  const result = await goalsService.getGoal(id, req.user);
  if (!result.ok) {
    res.status(result.error.status).json({ error: result.error.message });
    return;
  }
  res.status(200).json(result.value);
};

export const create = async (req, res) => {
  const result = await goalsService.createGoal(req.body, req.user);
  if (!result.ok) {
    res.status(result.error.status).json({ error: result.error.message });
    return;
  }
  res.status(201).json(result.value);
};

export const destroy = async (req, res) => {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({
      error: "id must be a valid id",
    });
  }

  const result = await goalsService.deleteGoal(id, req.user);

  if (!result.ok) {
    return res.status(result.error.status).json({
      error: result.error.message,
    });
  }

  return res.status(204).send();
};

export const update = async (req, res) => {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({
      error: "id must be a valid id",
    });
  }

  const result = await goalsService.updateGoal(id, req.body, req.user);

  if (!result.ok) {
    return res.status(result.error.status).json({
      error: result.error.message,
    });
  }

  if (req.get("HX-Request") === "true") {
    res.set("HX-Trigger", "goals-changed");
    return res.status(200).send("");
  }

  return res.status(200).json(result.value);
};

export const edit = async (req, res) => {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({
      error: "id must be a valid id",
    });
  }

  const result = await goalsService.getGoal(id, req.user);

  if (!result.ok) {
    return res.status(result.error.status).json({
      error: result.error.message,
    });
  }

  return res.status(200).render("partials/goal-edit", {
    goal: result.value,
  });
};
