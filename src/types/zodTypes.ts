import * as z from "zod";

// Q: What different types should exist for the end application ?

const Role = z.enum(["admin", "agent", "candidate"]);

export const SuperVisorZodSchema = z.object({
  name: z.string(),
  email: z.email(),
  password: z.string(),
  role: z.literal("supervisor"),
  supervisorId: z.string(),
});

export const UserZodSchemaTmp = SuperVisorZodSchema.omit({
  role: true,
  supervisorId: true,
});

export const UserZodSchema = UserZodSchemaTmp.extend({
  role: Role,
});

export const SignupZodSchema = z.discriminatedUnion("role", [
  SuperVisorZodSchema,
  UserZodSchema,
]);

export const LoginZodSchema = z.object({
  email: z.email(),
  password: z.string(),
});
