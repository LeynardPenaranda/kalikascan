export type ChatMessageType = "question" | "answer";

export type PlantIdConversationMessage = {
  content: string;
  type: ChatMessageType; // "question" | "answer"
  created: string; // ISO string
};

export type PlantIdConversationResponse = {
  messages: PlantIdConversationMessage[];
  identification?: string;
  remaining_calls?: number;
  model_parameters?: any;
  feedback?: any;
};
