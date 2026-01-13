import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../../src/main.ts";

import { deleteUser } from "../../src/db.ts";
describe("GET /auth/me", () => {
  let supervisorToken: string;
  let candidateToken: string;

  let supervisorId: string;
  let candidateId: string;

  beforeAll(async () => {
    const res = await request(app).post("/auth/signup").send({
      name: "supervisor_test",
      email: "supervisor_test@example.com",
      password: "password",
      role: "supervisor",
    });
    if (res.status !== 201) {
      throw new Error("Supervisor signup failed");
    }

    supervisorId = res.body.data._id;
  });

  beforeAll(async () => {
    const res = await request(app).post("/auth/signup").send({
      name: "candidate_test",
      email: "candidate_test@example.com",
      password: "password",
      role: "candidate",
    });
    if (res.status !== 201) {
      throw new Error("Candidate signup failed");
    }

    candidateId = res.body.data._id;
  });

  const supervisorLoginUser = {
    email: "supervisor_test@example.com",
    password: "password",
  };

  it("POST Supervisor /auth/login should work", async () => {
    const res = await request(app).post("/auth/login").send(candidateLoginUser);

    supervisorToken = res.body.data.token;

    expect(res.status).toBe(200);
  });

  it("GET /auth/me should work", async () => {
    const res = await request(app)
      .get("/auth/me")
      .set("Authorization", `Bearer ${supervisorToken}`);

    expect(res.status).toBe(200);
  });

  const candidateLoginUser = {
    email: "candidate_test@example.com",
    password: "password",
  };

  it("POST Candidate /auth/login should work", async () => {
    const res = await request(app).post("/auth/login").send(candidateLoginUser);

    candidateToken = res.body.data.token;

    expect(res.status).toBe(200);
  });

  it("GET /auth/me should work", async () => {
    const res = await request(app)
      .get("/auth/me")
      .set("Authorization", `Bearer ${candidateToken}`);

    expect(res.status).toBe(200);
  });

  it("POST /conversations", async () => {
    const body = {
      candidateId: candidateId,
      supervisorId: supervisorId,
    };

    const res = await request(app).post("/conversations").send(body);

    expect(res.status).toBe(201);
  });

  it("POST /conversations fail", async () => {
    const res = await request(app).post("/conversations").send({});

    expect(res.status).toBe(400);
  });

  afterAll(async () => {
    deleteUser(supervisorLoginUser.email);
    deleteUser(candidateLoginUser.email);
  });
});
