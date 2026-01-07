export type Role = "admin" | "supervisor" | "agent" | "candidate";

export type AgentSignup = {
  name: string;
  email: string;
  password: string;
  role: "agent";
  supervisorId: string;
};

export type RegularSignup = {
  name: string;
  email: string;
  password: string;
  role: Exclude<Role, "agent">;
};

export type SignUpRequestBody = AgentSignup | RegularSignup;

export type LoginRequestBody = {
  email: string;
  password: string;
};

export type Conversation = {
  supervisorId: string;
};

export type Agent = {
  agentId: string;
};
