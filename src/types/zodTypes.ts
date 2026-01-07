import * as z from "zod";

const Role = z.enum(["admin", "agent", "candidate", "supervisor"]);

// VERIFY: Whether the updated zodSchema works fine
const BaseUserSchema = z.object({
  name: z.string(),
  email: z.string().email(),
  password: z.string(),
});

export const AgentZodSchema = BaseUserSchema.extend({
  role: z.literal("agent"),
  supervisorId: z.string(),
});

export const UserZodSchema = BaseUserSchema.extend({
  role: Role.exclude(["agent"]),
});

export const SignupZodSchema = z.discriminatedUnion("role", [
  AgentZodSchema,
  UserZodSchema,
]);

export const LoginZodSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});
