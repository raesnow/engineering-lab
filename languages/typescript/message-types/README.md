# TypeScript 消息类型练习

## 问题与假设

定义 `Message` 类型，实现 `lastUserMessage(messages)`：接收消息列表，按列表顺序返回最后一条 `role === "user"` 的完整消息；没有用户消息时返回 `null`。假设输入符合类型声明，列表按消息先后顺序排列。

## 类型知识

```ts
export type Message = {
  role: "system" | "user" | "assistant";
  content: string;
};

export function lastUserMessage(messages: Message[]): Message | null {
  return messages.findLast((message) => message.role === "user") ?? null;
}
```

- `type Message` 定义对象类型，两个字段都必填。
- 字符串字面量联合类型限定 `role` 的三个可选值。
- `Message[]` 表示消息数组；`Message | null` 表示返回消息或空值，对应 Python 版的 `Message | None`。
- `findLast` 从后向前查找，返回匹配的消息或 `undefined`；`?? null` 将未找到的结果转换为 `null`。
- `strict` 开启严格检查；调用方应先判断结果是否为 `null`，再访问字段。

函数不会修改数组，返回的是原消息对象。最坏时间复杂度 O(n)，额外空间 O(1)。

## 环境与依赖

- Node.js >= 22；实际验证使用 Node.js 22.23.2、pnpm 11.24.0、macOS 27.2.1、arm64。
- 开发依赖 TypeScript 5.7.3（Apache-2.0 许可证），用于编译和静态类型检查；没有第三方运行依赖。
- 测试使用 Node.js 内置 `node:test` 和 `node:assert/strict`。
- 配置来自本目录 `package.json`、`tsconfig.json` 和 `pnpm-lock.yaml`；不需要环境变量或外部服务。
- 编译目标为 ES2023，使用原生 `Array.prototype.findLast`；生成的 JavaScript 使用 ES 模块。

## 运行步骤

从仓库根目录进入本实验：

```sh
cd languages/typescript/message-types
pnpm install --frozen-lockfile --registry=https://registry.npmjs.org
pnpm run check
pnpm test
pnpm start
```

首次安装需要下载 TypeScript。`check` 只做类型检查；`test` 先编译再运行测试；`start` 先编译再运行示例。编译产物位于已被 Git 忽略的 `dist/`。

示例预期输出：

```text
{ role: 'user', content: '明白了，谢谢！' }
```

在 TypeScript 中调用：

```ts
import { lastUserMessage, type Message } from "./message-types.js";

const messages: Message[] = [{ role: "user", content: "你好" }];
const result = lastUserMessage(messages);
if (result !== null) {
  console.log(result.content);
}
```

这里的 `.js` 扩展名对应编译后的模块路径；TypeScript 会在编译时解析对应的 `.ts` 源文件。

本实验不启动后台进程。需要清理时，在实验目录删除生成物：

```sh
rm -rf node_modules dist
```

## 实际观察

2026-12-08，在基线提交 `54d3e29` 上新增本练习后验证：

- `pnpm run check`：严格模式类型检查通过。
- `pnpm test`：5 个测试全部通过。
- `pnpm start`：输出与示例一致。
- 依赖安装实际使用 `pnpm install --registry=https://registry.npmjs.org --store-dir /tmp/engineering-lab-pnpm-store`。
- 测试使用 0～3 条固定模拟消息，不使用随机数，无需随机种子。
- 用例覆盖空列表、没有用户消息、单条用户消息、多条消息且末尾为助手消息、用户消息内容为空，并检查输入未被修改。

## 结论与局限

查找结果满足题意，空内容也算有效用户消息。TypeScript 类型会在编译后被移除，不会自动校验外部 JSON；本练习假定输入合法。未在 Linux 上执行；实现未使用系统专属接口。

