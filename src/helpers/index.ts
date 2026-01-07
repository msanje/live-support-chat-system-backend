import { UserType, ConversationType } from "../types/mongooseTypes";

export const getTotalAgents = (agents: UserType[], supervisor_id: string) => {
  let totalAgents = 0;

  agents.map((agent) => {
    if (agent.supervisorId!.toString() === supervisor_id) {
      totalAgents++;
    }
  });

  return totalAgents;
};

export const getTotalConversations = (
  conversations: ConversationType[],
  supervisor_id: string,
) => {
  let totalConversations = 0;

  conversations.map((conv) => {
    if (conv.supervisorId.toString() === supervisor_id) {
      totalConversations++;
    }
  });

  return totalConversations;
};
