# TypeScript 独立请求实验

问题、假设、环境版本、共同验收条件、实测结果与局限见[对照实验记录](../README.md)。实现使用 Promise 和定时器，开发依赖为 TypeScript 5.7.3（Apache-2.0），测试使用 Node 内置测试器。

从本目录运行，配置来自 `package.json`、`tsconfig.json` 和 `pnpm-lock.yaml`：

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm test
pnpm start
```

预期顺序约 6 秒、并发约 3 秒；默认聚合模式中，请求 1 失败后，请求 2、3 继续成功。新增 `cancel-on-failure` 场景使用 AbortController；底层等待响应信号、清除定时器并以 AbortError 拒绝，预期约 1 秒结束。程序自行退出，Ctrl+C 可中止，实测与测试结果、生成物清理步骤见共同记录。下一步可为真实 HTTP 请求增加超时与取消支持。
