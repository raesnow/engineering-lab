import asyncio

import pytest

from requests_demo import run_scenario


@pytest.mark.parametrize("mode", ["sequential", "fail-fast", "settled", "cancel-on-failure"])
def test_success_and_execution_order(mode):
    events = []
    results = asyncio.run(run_scenario(mode, durations=(0.01, 0.02, 0.03), log=events.append))
    assert results == ["请求1 ok", "请求2 ok", "请求3 ok"]
    if mode == "sequential":
        assert [event.split()[1] for event in events] == ["开始（0.01", "成功", "开始（0.02", "成功", "开始（0.03", "成功"]
    else:
        assert all("开始" in event for event in events[:3])


@pytest.mark.parametrize("mode", ["fail-fast", "settled"])
def test_failure_does_not_cancel_siblings(mode):
    events = []
    results = asyncio.run(run_scenario(mode, True, (0.01, 0.02, 0.03), events.append))
    assert isinstance(results[0], RuntimeError)
    assert results[1:] == ["请求2 ok", "请求3 ok"]
    assert "请求2 成功" in events and "请求3 成功" in events
    if mode == "fail-fast":
        caught = next(index for index, event in enumerate(events) if "调用方收到异常" in event)
        assert caught < events.index("请求2 成功")
    else:
        assert not any("调用方收到异常" in event for event in events)


@pytest.mark.parametrize("durations", [(0.01, 0.02, 0.03), (0.02, 0.001, 0.1)])
def test_failure_cancels_only_unfinished_siblings(durations):
    events = []

    async def exercise():
        results = await run_scenario("cancel-on-failure", True, durations, events.append)
        # 在事件循环关闭前验证，排除 asyncio.run 退出清理导致的取消。
        assert not (asyncio.all_tasks() - {asyncio.current_task()})
        return results

    results = asyncio.run(exercise())
    assert isinstance(results[0], RuntimeError)
    assert isinstance(results[2], asyncio.CancelledError)
    assert "请求3 已取消（停止等待）" in events
    assert "请求3 成功" not in events
    if durations[1] < durations[0]:
        assert results[1] == "请求2 ok"
        assert "请求2 已取消（停止等待）" not in events
    else:
        assert isinstance(results[1], asyncio.CancelledError)
        assert "请求2 已取消（停止等待）" in events
        assert "请求2 成功" not in events
