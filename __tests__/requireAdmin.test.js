import { jest } from "@jest/globals";
import { requireAdmin } from "../middleware/requireAdmin.js";

let res;
let next;

beforeEach(() => {
  res = {
    status: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
  };

  next = jest.fn();
});

test("rejects unauthenticated users", () => {
  requireAdmin({}, res, next);

  expect(res.status).toHaveBeenCalledWith(401);
  expect(next).not.toHaveBeenCalled();
});

test("rejects regular members", () => {
  requireAdmin({ user: { id: "u1", role: "member" } }, res, next);

  expect(res.status).toHaveBeenCalledWith(403);
  expect(next).not.toHaveBeenCalled();
});

test("allows administrators", () => {
  requireAdmin({ user: { id: "a1", role: "admin" } }, res, next);

  expect(next).toHaveBeenCalledTimes(1);
  expect(res.status).not.toHaveBeenCalled();
});
