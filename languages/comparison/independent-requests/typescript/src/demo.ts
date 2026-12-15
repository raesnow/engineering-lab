import { runScenario } from "./requests.js";

for (const [title, mode, fail] of [
  ["顺序成功", "sequential", false],
  ["并发成功", "fail-fast", false],
  ["并发失败：立即收到异常，再等待剩余任务", "fail-fast", true],
  ["并发失败：收集所有结果", "settled", true],
  ["并发失败：取消其他请求", "cancel-on-failure", true],
] as const) {
  console.log(`\n=== ${title} ===`);
  const started = performance.now();
  const log = (message: string): void => {
    console.log(`+${((performance.now() - started) / 1000).toFixed(3)}s ${message}`);
  };
  const results = await runScenario(mode, fail, undefined, log);
  const summary = results.map((result) =>
    result.status === "fulfilled" ? result.value : String(result.reason),
  );
  log(`全部结束；结果（按输入顺序）：${JSON.stringify(summary)}`);
}
