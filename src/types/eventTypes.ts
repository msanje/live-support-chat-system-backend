// TODO: Add type support for incoming and outgoing messages

export enum EventType {
  JOIN_CONVERSATION = "JOIN_CONVERSATION",
  SEND_MESSAGE = "SEND_MESSAGE",
  LEAVE_CONVERSATION = "LEAVE_CONVERSATION",
  CLOSE_CONVERSATION = "CLOSE_CONVERSATION",
  NEW_MESSAGE = "NEW_MESSAGE",
}

export enum ResponseEventType {
  JOINED_CONVERSATION = "JOINED_CONVERSATION",
  LEFT_CONVERSATION = "LEFT_CONVERSATION",
  CONVERSATION_CLOSED = "CONVERSATION_CLOSED",
}

type JoinConversation = {
  event: EventType.JOIN_CONVERSATION;
  data: {
    conversationId: string;
  };
};

type SuccessJoinConversation = {
  event: ResponseEventType.JOINED_CONVERSATION;
  data: {
    conversationId: string;
    status: "assigned";
  };
};

type SendMessage = {
  event: EventType.SEND_MESSAGE;
  data: {
    conversationId: string;
    content: string;
  };
};

type LeaveConversation = {
  event: ResponseEventType.LEFT_CONVERSATION;
  data: {
    conversationId: string;
  };
};

type SuccessLeaveConversation = LeaveConversation;

type CloseConversation = {
  event: ResponseEventType.CONVERSATION_CLOSED;
  data: {
    conversationId: string;
  };
};

type SuccessCloseConversation = CloseConversation;

export type NewMessage = {
  event: EventType.NEW_MESSAGE;
  data: {
    conversationId: string;
    senderId: string;
    senderRole: "agent" | "candidate";
    content: string;
    createdAt: string;
  };
};

export type EventTypes =
  | JoinConversation
  | SendMessage
  | LeaveConversation
  | CloseConversation
  | NewMessage;

export type SuccessEventTypes =
  | SuccessJoinConversation
  | SuccessLeaveConversation
  | SuccessCloseConversation;
