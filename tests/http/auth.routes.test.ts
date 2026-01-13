import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../../src/main.ts";
import { deleteUser } from "../../src/db.ts";
import { User } from "../../src/schema/mongoose.ts";

describe("Authentication. Signup and Login works", () => {
  let supervisorId: string;

  beforeAll(async () => {
    const res = await request(app).post("/auth/signup").send({
      name: "admin_test",
      email: "admin_test@example.com",
      password: "password",
      role: "admin",
    });
    if (res.status !== 201) {
      throw new Error("Admin setup failed");
    }
  });

  const adminLoginUser = {
    email: "admin_test@example.com",
    password: "password",
  };

  it("POST /auth/login should work", async () => {
    const res = await request(app).post("/auth/login").send(adminLoginUser);

    expect(res.status).toBe(200);
  });

  afterAll(async () => {
    await deleteUser(adminLoginUser.email);
  });

  beforeAll(async () => {
    const res = await request(app).post("/auth/signup").send({
      name: "supervisor_test",
      email: "supervisor_test@example.com",
      password: "password",
      role: "supervisor",
    });

    supervisorId = res.body.data._id;

    if (res.status !== 201) {
      throw new Error("Supervisor setup failed");
    }
  });

  const supervisorLoginUser = {
    email: "supervisor_test@example.com",
    password: "password",
  };

  it("POST /auth/login should work", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send(supervisorLoginUser);

    expect(res.status).toBe(200);
  });

  // NOTE: Can't run this test alone. Because we need supervisorId
  beforeAll(async () => {
    const res = await request(app).post("/auth/signup").send({
      name: "agent_test",
      email: "agent_test@example.com",
      password: "password",
      role: "agent",
      supervisorId: supervisorId,
    });

    if (res.status !== 201) {
      throw new Error("Agent setup failed");
    }
  });

  const agentLoginUser = {
    email: "agent_test@example.com",
    password: "password",
  };

  it("POST /auth/login should work", async () => {
    const res = await request(app).post("/auth/login").send(agentLoginUser);

    expect(res.status).toBe(200);
  });

  afterAll(async () => {
    await deleteUser(agentLoginUser.email);
  });

  afterAll(async () => {
    const supervisor = await User.findOne({
      _id: supervisorId,
    });

    await deleteUser(supervisor!.email);
  });

  beforeAll(async () => {
    const res = await request(app).post("/auth/signup").send({
      name: "candidate_test",
      email: "candidate_test@example.com",
      password: "password",
      role: "candidate",
    });

    if (res.status !== 201) {
      throw new Error("Candidate setup failed");
    }
  });

  const candidateLoginUser = {
    email: "candidate_test@example.com",
    password: "password",
  };

  it("POST /auth/login should work", async () => {
    const res = await request(app).post("/auth/login").send(candidateLoginUser);

    expect(res.status).toBe(200);
  });

  afterAll(async () => {
    await deleteUser(candidateLoginUser.email);
  });
});
