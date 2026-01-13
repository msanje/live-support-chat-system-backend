import "ws";
import WebSocket from "ws";
import { type ConversationMsgs } from "../../src/types/conversationMessage";

declare module "ws" {
  interface WebSocket {
    user?: {
      userId: string;
      role: string;
    };

    rooms?: Set<string>;
  }
}

type WSContext = {
  ws: WebSocket;
  rooms: Record<string, Set<WebSocket>>;
  converSATIONMessages: ConversationMsgs;
};
