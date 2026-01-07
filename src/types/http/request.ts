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
  role: Exclude<Role, "supervisor">;
};

export type SignUpRequestBody = SupervisorSignup | RegularSignup;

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
