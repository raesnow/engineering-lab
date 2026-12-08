/** 一条消息的结构；role 只能是三个字符串之一。 */
export type Message = {
  role: "system" | "user" | "assistant";
  content: string;
};

/** 按列表顺序返回最后一条用户消息；不存在时返回 null。 */
export function lastUserMessage(messages: Message[]): Message | null {
  return messages.findLast((message) => message.role === "user") ?? null;
}
