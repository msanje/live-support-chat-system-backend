import { Types } from "mongoose";

export type ConversationStatus = "open" | "assigned" | "closed";

export interface ConversationType {
  _id: Types.ObjectId;
  candidateId: Types.ObjectId;
  agentId?: Types.ObjectId | null;
  supervisorId: Types.ObjectId;
  status: ConversationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export type UserRole = "admin" | "supervisor" | "agent" | "candidate";

export interface UserType {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  supervisorId?: Types.ObjectId | null;
}
