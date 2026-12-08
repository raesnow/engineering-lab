# 消息类型练习

## 问题与假设

定义 `Message` 类型，实现 `last_user_message(messages)`：接收消息列表，按列表顺序返回最后一条 `role == "user"` 的完整消息；没有用户消息时返回 `None`。假设输入符合类型声明，列表按消息先后顺序排列。

## 类型知识

- `TypedDict` 描述字典结构：`Message` 必须包含 `role` 和 `content` 两个字段，运行时仍是普通字典。
- `Literal["system", "user", "assistant"]` 限定角色可用的字符串值。
- `list[Message]` 表示消息列表。
- `Message | None` 表示返回消息或 `None`，调用方应先判断结果是否为 `None` 再访问字段。

函数用 `reversed(messages)` 从后向前遍历，找到第一条用户消息就返回。最坏时间复杂度 O(n)，额外空间 O(1)；不会修改输入列表，返回的是原消息字典。

## 环境与依赖

- Python >= 3.10；实际验证使用 CPython 3.13.3、uv 0.7.10、macOS 27.2.1、arm64。
- 运行代码只依赖 Python 标准库；开发依赖 pytest 8.3.5（MIT 许可证），用于验收测试。完整依赖版本见 `uv.lock`。
- 配置来自本目录 `pyproject.toml` 与 `uv.lock`，不需要环境变量或外部服务。

## 运行步骤

从仓库根目录进入本实验：

```sh
cd languages/python/message-types
uv sync --frozen
uv run --frozen python message_types.py
uv run --frozen pytest -q
```

首次同步需要下载测试依赖。示例预期输出：

```text
{'role': 'user', 'content': '明白了，谢谢！'}
```

也可以自行调用：

```python
from message_types import Message, last_user_message

messages: list[Message] = [{"role": "user", "content": "你好"}]
result = last_user_message(messages)
if result is not None:
    print(result["content"])
```

本实验不启动后台进程。需要清理时，在实验目录删除本地生成物即可：

```sh
rm -rf .venv .pytest_cache __pycache__ tests/__pycache__
```

## 实际观察

2026-12-08，在基线提交 `0fa3d2d` 上新增本练习后验证：

- `uv run --frozen --offline --cache-dir /tmp/engineering-lab-uv-cache pytest -q`：5 passed。
- `uv run --frozen --offline --cache-dir /tmp/engineering-lab-uv-cache python message_types.py`：输出与示例一致。
- 输入为固定模拟数据，规模为 0～4 条消息；不使用随机数，无需随机种子。
- 测试覆盖空列表、没有用户消息、单条用户消息、多条消息且最后一条为助手消息、用户消息内容为空，并检查输入未被修改。

## 结论与局限

倒序查找满足题意，空内容也算一条有效用户消息。类型标注用于编辑器和静态检查器，不会在运行时自动检查字段或角色值；本练习未运行静态类型检查，也不处理格式错误的外部输入。未在 Linux 上执行；代码只使用跨平台标准库，没有系统专属逻辑。
