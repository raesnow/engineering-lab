# Python 独立请求实验

问题、假设、环境版本、共同验收条件、实测结果与局限见[对照实验记录](../README.md)。实现使用标准库 `asyncio`，开发依赖为 pytest 8.3.5（MIT）。

从本目录运行，配置来自 `pyproject.toml` / `uv.lock`：

```sh
uv sync --locked
uv run --locked python requests_demo.py
uv run --locked pytest
```

预期顺序约 6 秒、并发约 3 秒；默认聚合模式中，请求 1 失败后，请求 2、3 继续成功。新增 `cancel-on-failure` 场景在失败后调用未完成 Task 的 `cancel()`，记录 `CancelledError` 并等待取消完成，预期约 1 秒结束。程序自行退出，Ctrl+C 可中止，实测与测试结果、生成物清理步骤见共同记录。下一步可比较 TaskGroup 的取消行为。
