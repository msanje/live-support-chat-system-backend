import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../../src/main.ts";
import { deleteUser } from "../../src/db.ts";

describe("GET /auth/me", () => {
  let token: string;

  beforeAll(async () => {
    const res = await request(app).post("/auth/signup").send({
      name: "admin_test",
      email: "admin_test@example.com",
      password: "password",
      role: "admin",
    });
    if (res.status !== 201) {
      throw new Error("Admin signup failed");
    }
  });

  const adminLoginUser = {
    email: "admin_test@example.com",
    password: "password",
  };

  it("POST /auth/login should work", async () => {
    const res = await request(app).post("/auth/login").send(adminLoginUser);

    token = res.body.data.token;

    expect(res.status).toBe(200);
  });

  it("POST /auth/me should work", async () => {
    const res = await request(app)
      .get("/auth/me")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
  });

  afterAll(async () => {
    deleteUser(adminLoginUser.email);
  });
});
