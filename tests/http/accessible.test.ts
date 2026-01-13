import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../../src/main.ts";

describe("HTTP route accessibility", () => {
  it("GET / should be reachable", async () => {
    const res = await request(app).get("/").send({}); // intentionally empty

    expect(res.status).not.toBe(404);
  });

  it("POST /auth/signup should be reachable", async () => {
    const res = await request(app).post("/auth/signup").send({}); // intentionally empty

    expect(res.status).not.toBe(404);
  });

  it("POST /auth/login should be reachable", async () => {
    const res = await request(app).post("/auth/login").send({});

    expect(res.status).not.toBe(404);
  });

  it("GET /auth/me should be reachable", async () => {
    const res = await request(app).get("/auth/me");

    expect(res.status).not.toBe(404);
  });
});
