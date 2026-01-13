import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../../src/main.ts";
import { deleteUser } from "../../src/db.ts";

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

describe("Authentication. Signup and Login works", async () => {
  let user: { email: string; password: string };

  beforeAll(async () => {
    const res = await request(app).post("/auth/signup").send({
      name: "testor",
      email: "test@example.com",
      password: "password",
      role: "candidate",
    });

    console.log("res: ", res);

    expect(res.status).toBe(201);

    user = {
      email: "test@example.com",
      password: "password",
    };
  });

  const loginUser = {
    email: "test@example.com",
    password: "password",
  };

  it("POST /auth/login should work", async () => {
    console.log("loginUser: ", loginUser);
    const res = await request(app).post("/auth/login").send(loginUser);

    expect(res.status).toBe(200);
  });

  afterAll(async () => {
    await deleteUser(loginUser.email);
  });
});
