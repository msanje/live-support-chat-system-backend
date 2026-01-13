import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../../src/main.ts";
import { deleteUser } from "../../src/db.ts";

describe("Authentication. Signup and Login works", async () => {
  describe("Admin", () => {
    beforeAll(async () => {
      const res = await request(app).post("/auth/signup").send({
        name: "admin_test",
        email: "admin_test@example.com",
        password: "password",
        role: "admin",
      });

      expect(res.status).toBe(201);
    });

    const loginUser = {
      email: "admin_test@example.com",
      password: "password",
    };

    it("POST /auth/login should work", async () => {
      const res = await request(app).post("/auth/login").send(loginUser);

      expect(res.status).toBe(200);
    });

    afterAll(async () => {
      await deleteUser(loginUser.email);
    });
  });

  describe("Supervisor", () => {
    beforeAll(async () => {
      const res = await request(app).post("/auth/signup").send({
        name: "supervisor_test",
        email: "supervisor_test@example.com",
        password: "password",
        role: "supervisor",
      });

      expect(res.status).toBe(201);
    });

    const loginUser = {
      email: "supervisor_test@example.com",
      password: "password",
    };

    it("POST /auth/login should work", async () => {
      const res = await request(app).post("/auth/login").send(loginUser);

      expect(res.status).toBe(200);
    });

    afterAll(async () => {
      await deleteUser(loginUser.email);
    });
  });

  describe("Agent", () => {
    beforeAll(async () => {
      const res = await request(app).post("/auth/signup").send({
        name: "agent_test",
        email: "agent_test@example.com",
        password: "password",
        role: "agent",
      });

      expect(res.status).toBe(201);
    });

    const loginUser = {
      email: "agent_test@example.com",
      password: "password",
    };

    it("POST /auth/login should work", async () => {
      const res = await request(app).post("/auth/login").send(loginUser);

      expect(res.status).toBe(200);
    });

    afterAll(async () => {
      await deleteUser(loginUser.email);
    });
  });

  describe("Candidate", () => {
    beforeAll(async () => {
      const res = await request(app).post("/auth/signup").send({
        name: "candidate_test",
        email: "candidate_test@example.com",
        password: "password",
        role: "candidate",
      });

      expect(res.status).toBe(201);
    });

    const loginUser = {
      email: "candidate_test@example.com",
      password: "password",
    };

    it("POST /auth/login should work", async () => {
      const res = await request(app).post("/auth/login").send(loginUser);

      expect(res.status).toBe(200);
    });

    afterAll(async () => {
      await deleteUser(loginUser.email);
    });
  });
});
