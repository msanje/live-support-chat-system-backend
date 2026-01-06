export type Role = "admin" | "supervisor" | "agent" | "candidate";

export type SupervisorSignup = {
  name: string;
  email: string;
  password: string;
  role: "supervisor";
  supervisorId: string;
};

export type RegularSignup = {
  name: string;
  email: string;
  password: string;
  role: Exclude<Role, "superVisor">;
};

export type SignUp = SupervisorSignup | RegularSignup;

export type Login = {
  email: string;
  password: string;
};

export type Conversation = {
  supervisorId: string;
};

export type Agent = {
  agentId: string;
};
