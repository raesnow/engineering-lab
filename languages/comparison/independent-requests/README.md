# 独立请求：顺序、并发与失败传播

## 问题与假设

分别用 Python 和 TypeScript 模拟三个独立 I/O 请求，耗时固定为 1、2、3 秒，不访问网络。验证：

1. 逐个 `await`：总耗时约为 1 + 2 + 3 = 6 秒。
2. 同时启动再等待：总耗时约为最长请求的 3 秒。
3. 让请求 1 在第 1 秒失败：聚合等待报告异常，是否意味着请求 2、3 被取消？
4. 收集每个任务的成功或失败结果时，何时能拿到完整结果？
5. 收到异常后主动取消未完成请求，是否能在约 1 秒结束，而不再等待 2、3 秒请求成功？

两种语言输入、场景顺序及验收条件相同。日志时间相对于各场景开始计时，结果按输入顺序展示。每种语言完整演示约 16 秒，最多三个并发任务。

## 代码与关键机制

| 场景 | Python | TypeScript |
|---|---|---|
| 顺序成功 | 循环内创建协程并 `await` | 循环内调用异步函数并 `await` |
| 并发成功 | `create_task` + `asyncio.gather` | `map` 启动 + `Promise.all` |
| 并发失败，尽早报告 | 默认 `gather` 捕获异常，再等待剩余任务 | `Promise.all` 捕获异常，再等待剩余 Promise |
| 并发失败，收集结果 | `gather(return_exceptions=True)` | `Promise.allSettled` |
| 并发失败，取消剩余请求 | 捕获异常后，对未完成 Task 调用 `cancel()`，再 `gather` | 捕获异常后 `AbortController.abort()`，再 `allSettled` |

入口为 [Python](python/requests_demo.py) 和 [TypeScript](typescript/src/demo.ts)，TS 实验逻辑在 [requests.ts](typescript/src/requests.ts)。

这里默认 `gather` 的普通子任务异常与 `Promise.all` 的拒绝都不会自动取消其他任务。代码在收到异常后显式等待剩余任务完成。Python 尤其需要注意：如果捕获异常后立刻退出 `asyncio.run`，事件循环关闭会取消未完成任务，从而干扰本实验观察。

新增 `cancel-on-failure` 场景主动取消剩余工作：Python 的 `Task.cancel()` 会在本实验的 `await asyncio.sleep()` 处引发 `CancelledError`；请求记录取消日志后重新抛出，保留取消状态。调用方随后等待所有任务结束，确认取消处理已经完成。

TS 的 Promise 没有通用的 `cancel()`。三个请求共享一个 `AbortSignal`，底层 `delay` 监听信号，在收到取消时清除定时器、移除监听器，并以 `AbortError` 拒绝 Promise。正常完成时也会移除监听器，已完成请求不会被后来的取消改写。仅调用 `abort()` 而底层操作不响应信号，不会停止工作。

两种取消都需要任务配合；已经完成的结果或外部副作用不会被撤销。本实验清理定时器或异步等待后才返回 `[失败, 取消, 取消]`，不把取消伪装为成功。

Python 的收集结果模式返回值或异常对象；TS 返回带 `fulfilled` / `rejected` 状态的结果。演示为了便于比较，将它们统一打印为文字。并发表示 I/O 等待可以重叠，不表示 CPU 代码并行执行。顺序模式若抛出异常且没有逐项捕获，循环会中断，后面的请求不会启动；本实验的故障场景专门观察已经启动的并发任务。

## 环境与依赖

实测日期：2026-12-15；基线提交：`bdd6566` 加本实验未提交文件。

- macOS 27.2.1、Darwin arm64，Apple M2 Pro，32 GB 内存。
- Python 实测 3.13.3，要求 >=3.11；uv 0.7.10；运行逻辑仅使用标准库。
- Node.js 22.23.2，要求 >=22；pnpm 11.24.0；TypeScript 5.7.3。
- pytest 8.3.5（MIT）：验证启动顺序、失败传播和其他任务继续完成。
- TypeScript 5.7.3（Apache-2.0）：类型检查和编译；TS 测试使用 Node 内置测试器。
- pytest 间接依赖由 `uv.lock` 固定：iniconfig（MIT）、packaging（Apache-2.0 / BSD-2-Clause）、pluggy（MIT），Windows 使用 colorama（BSD-3-Clause）。

配置来自各语言子目录的 `pyproject.toml`、`package.json` 和 `tsconfig.json`，无环境变量、服务或密钥要求。提交锁文件，生成目录由根 `.gitignore` 忽略。

## 运行与验证

从仓库根目录分别执行：

```sh
cd languages/comparison/independent-requests/python
uv sync --locked
uv run --locked python requests_demo.py
uv run --locked pytest
```

```sh
cd languages/comparison/independent-requests/typescript
pnpm install --frozen-lockfile
pnpm run check
pnpm test
pnpm start
```

没有随机输入，随机种子不适用。默认演示严格使用 1、2、3 秒；测试缩短为 0.01、0.02、0.03 秒，并检查事件顺序和结果，不对精确运行时间做断言。

取消测试另外使用 0.02、0.001、0.1 秒，验证请求 2 已成功时，请求 1 的后续失败仅取消未完成的请求 3。Python 在事件循环关闭前检查无遗留 Task；TS 在原始最长延时过后检查没有新增成功日志。

程序自行结束，无连接或后台服务需要清理；中途可用 Ctrl+C 停止。需要移除本实验生成物时，从实验根目录执行（仅删除本实验生成目录）：

```sh
rm -rf python/.venv python/.pytest_cache python/__pycache__ python/tests/__pycache__ typescript/node_modules typescript/dist
```

## 预期与实际观察

以下为一次完整实跑的场景总耗时。每个场景三个请求；无预热，每种语言每场景一次，不计算加速比或统计分布。计时只覆盖场景运行，不含安装、编译和进程启动。

| 场景 | 预期 | Python 实测 | TS 实测 |
|---|---|---|---|
| 顺序成功 | 约 6 秒 | 6.005 秒 | 6.007 秒 |
| 并发成功 | 约 3 秒 | 3.009 秒 | 3.001 秒 |
| 并发失败，尽早报告后等待 | 约 1 秒报错，约 3 秒全部结束 | 1.002 / 3.002 秒 | 1.001 / 3.001 秒 |
| 并发失败，收集所有结果 | 约 3 秒返回完整结果 | 3.001 秒 | 3.002 秒 |
| 并发失败，取消剩余请求 | 约 1 秒报错并完成取消 | 1.002 秒 | 1.003 秒 |

原有两种并发故障场景中，请求 1 失败，请求 2、3 均成功。简化事件序列如下：

```text
+0s 请求1、请求2、请求3 开始
+1s 请求1 失败；默认聚合等待的调用方收到异常
+2s 请求2 成功
+3s 请求3 成功；完整结果为 [失败, 成功, 成功]
```

新增取消场景的事件序列为：

```text
+0s 请求1、请求2、请求3 开始
+1s 请求1 失败；调用方主动取消其他请求
+1s 请求2、请求3 已取消（停止等待）
+1s 全部结束；结果为 [失败, 取消, 取消]
```

实际验证：`uv run --no-sync --cache-dir /tmp/independent-requests-uv pytest` 为 8 passed（指定临时缓存目录以适配当前执行环境）；`pnpm run check` 通过；`pnpm test` 为 8 passed。两种语言的五个场景均完整实跑并正常退出，预期故障已被捕获。Python 使用同样的 uv 参数运行 `python requests_demo.py`，TS 使用 `pnpm start`。

## 结论、局限与下一步

独立 I/O 等待可以重叠，顺序执行累加等待时间，并发执行主要等待最慢请求。本实验中“聚合调用先报告异常”不会自动取消其他已经启动的任务；收集全部结果模式则等待每个任务完成后返回。

这是固定延时模拟，定时器受调度影响，不是实际 HTTP 或 CPU 性能基准。仅在上述 macOS 环境验证，Linux 未实跑；代码不使用平台专属 API，但不保证不同系统的定时精度相同。未覆盖真实网络超时或 Python TaskGroup 的失败取消机制；本地等待都是有限时长，没有外部 I/O 超时需求。

显式取消场景中，聚合等待报告异常后，调用方进一步发出取消请求，其他等待才会停止，总耗时由约 3 秒缩短为约 1 秒。下一步可比较 `TaskGroup` 与当前显式取消策略，并为真实 HTTP 版本增加超时与本地模拟服务。
