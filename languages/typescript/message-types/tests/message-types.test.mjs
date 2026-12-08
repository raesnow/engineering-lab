import assert from "node:assert/strict";
import test from "node:test";
import { lastUserMessage } from "../dist/message-types.js";

const cases = [
  { name: "空列表返回 null", messages: [], expected: null },
  {
    name: "没有用户消息时返回 null",
    messages: [
      { role: "system", content: "你是助手。" },
      { role: "assistant", content: "你好。" },
    ],
    expected: null,
  },
  {
    name: "返回唯一的用户消息",
    messages: [{ role: "user", content: "你好。" }],
    expected: { role: "user", content: "你好。" },
  },
  {
    name: "跳过末尾助手消息，返回最后一条用户消息",
    messages: [
      { role: "user", content: "第一条" },
      { role: "user", content: "最后一条" },
      { role: "assistant", content: "收到。" },
    ],
    expected: { role: "user", content: "最后一条" },
  },
  {
    name: "用户消息内容可以为空",
    messages: [{ role: "user", content: "" }],
    expected: { role: "user", content: "" },
  },
];

for (const { name, messages, expected } of cases) {
  test(name, () => {
    const before = structuredClone(messages);
    assert.deepEqual(lastUserMessage(messages), expected);
    assert.deepEqual(messages, before);
  });
}
