import assert from "node:assert/strict";
import { test } from "node:test";
import { runScenario } from "../dist/requests.js";

for (const mode of ["sequential", "fail-fast", "settled", "cancel-on-failure"]) {
  test(`${mode}: 成功结果与启动顺序`, { timeout: 2000 }, async () => {
    const events = [];
    const results = await runScenario(mode, false, [0.01, 0.02, 0.03], (event) => events.push(event));
    assert.deepEqual(results.map((result) => result.value), ["请求1 ok", "请求2 ok", "请求3 ok"]);
    if (mode === "sequential") {
      assert.deepEqual(events.map((event) => event.split(" ")[1]), ["开始（0.01", "成功", "开始（0.02", "成功", "开始（0.03", "成功"]);
    } else {
      assert.ok(events.slice(0, 3).every((event) => event.includes("开始")));
    }
  });
}

for (const durations of [[0.01, 0.02, 0.03], [0.02, 0.001, 0.1]]) {
  test(`取消未完成请求，保留已完成结果: ${durations}`, { timeout: 2000 }, async () => {
    const events = [];
    const results = await runScenario("cancel-on-failure", true, durations, (event) => events.push(event));
    assert.equal(results[0].status, "rejected");
    assert.equal(results[0].reason.message, "请求1 模拟失败");
    assert.equal(results[2].status, "rejected");
    assert.equal(results[2].reason.name, "AbortError");
    assert.ok(events.includes("请求3 已取消（停止等待）"));
    assert.ok(!events.includes("请求3 成功"));
    if (durations[1] < durations[0]) {
      assert.deepEqual(results[1], { status: "fulfilled", value: "请求2 ok" });
      assert.ok(!events.includes("请求2 已取消（停止等待）"));
    } else {
      assert.equal(results[1].status, "rejected");
      assert.equal(results[1].reason.name, "AbortError");
      assert.ok(events.includes("请求2 已取消（停止等待）"));
      assert.ok(!events.includes("请求2 成功"));
    }
    // 留出超过最长原始定时器的时间，验证取消后不会再打印成功。
    const snapshot = [...events];
    await new Promise((resolve) => setTimeout(resolve, Math.max(...durations) * 1000 + 10));
    assert.deepEqual(events, snapshot);
  });
}

for (const mode of ["fail-fast", "settled"]) {
  test(`${mode}: 失败不取消其他请求`, { timeout: 2000 }, async () => {
    const events = [];
    const results = await runScenario(mode, true, [0.01, 0.02, 0.03], (event) => events.push(event));
    assert.equal(results[0].status, "rejected");
    assert.ok(results[0].reason instanceof Error);
    assert.deepEqual(results.slice(1), [
      { status: "fulfilled", value: "请求2 ok" },
      { status: "fulfilled", value: "请求3 ok" },
    ]);
    const caught = events.findIndex((event) => event.includes("调用方收到异常"));
    if (mode === "fail-fast") {
      assert.ok(caught >= 0 && caught < events.indexOf("请求2 成功"));
    } else {
      assert.equal(caught, -1);
    }
  });
}
