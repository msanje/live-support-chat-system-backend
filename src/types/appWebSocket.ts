import type WebSocket from "ws";

export type AppWebSocket = WebSocket & {
  user?: {
    userId: string;
    role: string;
  };

  rooms?: Set<string>;
};
