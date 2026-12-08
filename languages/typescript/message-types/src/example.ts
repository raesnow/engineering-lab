import { lastUserMessage, type Message } from "./message-types.js";

const conversation: Message[] = [
  { role: "user", content: "什么是类型标注？" },
  { role: "assistant", content: "它用来描述值的预期类型。" },
  { role: "user", content: "明白了，谢谢！" },
  { role: "assistant", content: "不客气。" },
];

console.log(lastUserMessage(conversation));
