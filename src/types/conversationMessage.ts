import { WebSocket } from "ws";

export type Participant = {
  id: string;
  role: "candidate" | "agent";
  ws: WebSocket;
};

type ConversationMsg = {
  senderId: string;
  senderRole: "agent" | "candidate";
  content: string;
  createdAt: string;
};

export type ConversationMsgs = {
  [conversationId: string]: ConversationMsg[];
};
