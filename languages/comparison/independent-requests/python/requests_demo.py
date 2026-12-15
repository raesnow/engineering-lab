"""只用 sleep 模拟 I/O；没有真实网络请求。"""

import asyncio
from collections.abc import Callable
from time import perf_counter

DURATIONS = (1.0, 2.0, 3.0)
Logger = Callable[[str], None]


async def request(name: str, seconds: float, fail: bool, log: Logger) -> str:
    log(f"{name} 开始（{seconds:g} 秒）")
    try:
        await asyncio.sleep(seconds)
    except asyncio.CancelledError:
        log(f"{name} 已取消（停止等待）")
        raise  # 保留取消状态，不将取消伪装为成功。
    if fail:
        log(f"{name} 失败")
        raise RuntimeError(f"{name} 模拟失败")
    log(f"{name} 成功")
    return f"{name} ok"


async def run_scenario(
    mode: str,
    fail_first: bool = False,
    durations: tuple[float, ...] = DURATIONS,
    log: Logger = print,
) -> list[str | BaseException]:
    if mode not in {"sequential", "fail-fast", "settled", "cancel-on-failure"}:
        raise ValueError(f"未知模式：{mode}")
    if mode == "sequential":
        # 在循环内创建并 await，每次只有一个请求运行；异常会向调用方传播。
        results: list[str | BaseException] = []
        for index, seconds in enumerate(durations):
            results.append(await request(f"请求{index + 1}", seconds, fail_first and index == 0, log))
        return results

    tasks = [
        asyncio.create_task(request(f"请求{index + 1}", seconds, fail_first and index == 0, log))
        for index, seconds in enumerate(durations)
    ]
    if mode in {"fail-fast", "cancel-on-failure"}:
        try:
            await asyncio.gather(*tasks)
        except RuntimeError as error:
            if mode == "cancel-on-failure":
                log(f"调用方收到异常：{error}；取消未完成任务")
                for task in tasks:
                    if not task.done():
                        task.cancel()
            else:
                log(f"调用方收到异常：{error}；继续等待其他任务")
        # gather 的普通子任务异常不会自动取消其他任务。
        # 留在同一个事件循环中等待，避免 asyncio.run 退出时取消未完成任务。
    # cancel() 只是请求取消，仍须 await，确保取消处理和清理已经完成。
    return list(await asyncio.gather(*tasks, return_exceptions=True))


async def main() -> None:
    for title, mode, fail in (
        ("顺序成功", "sequential", False),
        ("并发成功", "fail-fast", False),
        ("并发失败：立即收到异常，再等待剩余任务", "fail-fast", True),
        ("并发失败：收集所有结果", "settled", True),
        ("并发失败：取消其他请求", "cancel-on-failure", True),
    ):
        print(f"\n=== {title} ===")
        started = perf_counter()

        def log(message: str) -> None:
            print(f"+{perf_counter() - started:.3f}s {message}")

        results = await run_scenario(mode, fail, log=log)
        summary = ["已取消（CancelledError）" if isinstance(value, asyncio.CancelledError) else str(value) for value in results]
        log(f"全部结束；结果（按输入顺序）：{summary}")


if __name__ == "__main__":
    asyncio.run(main())
