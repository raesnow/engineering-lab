export const DURATIONS = [1, 2, 3] as const;
type Logger = (message: string) => void;
type Mode = "sequential" | "fail-fast" | "settled" | "cancel-on-failure";

// Promise 本身不能取消；底层等待需要主动响应 AbortSignal 并清理定时器。
function delay(seconds: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const abort = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      reject(new DOMException("等待已取消", "AbortError"));
    };
    if (signal?.aborted) {
      reject(new DOMException("等待已取消", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, seconds * 1000);
    signal?.addEventListener("abort", abort, { once: true });
  });
}

async function request(name: string, seconds: number, fail: boolean, log: Logger, signal?: AbortSignal): Promise<string> {
  log(`${name} 开始（${seconds} 秒）`);
  try {
    await delay(seconds, signal);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      log(`${name} 已取消（停止等待）`);
    }
    throw error;
  }
  if (fail) {
    log(`${name} 失败`);
    throw new Error(`${name} 模拟失败`);
  }
  log(`${name} 成功`);
  return `${name} ok`;
}

export async function runScenario(
  mode: Mode,
  failFirst = false,
  durations: readonly number[] = DURATIONS,
  log: Logger = console.log,
): Promise<PromiseSettledResult<string>[]> {
  if (mode === "sequential") {
    const results: PromiseSettledResult<string>[] = [];
    // 在循环内调用并 await；提前 map 创建 Promise 会启动全部请求。
    for (const [index, seconds] of durations.entries()) {
      const value = await request(`请求${index + 1}`, seconds, failFirst && index === 0, log);
      results.push({ status: "fulfilled", value });
    }
    return results;
  }

  const controller = mode === "cancel-on-failure" ? new AbortController() : undefined;
  const tasks = durations.map((seconds, index) =>
    request(`请求${index + 1}`, seconds, failFirst && index === 0, log, controller?.signal),
  );
  if (mode === "fail-fast" || mode === "cancel-on-failure") {
    try {
      await Promise.all(tasks);
    } catch (error) {
      if (controller) {
        log(`调用方收到异常：${String(error)}；取消未完成任务`);
        controller.abort();
      } else {
        log(`调用方收到异常：${String(error)}；继续等待其他任务`);
      }
    }
    // Promise.all 拒绝不会取消其他 Promise；显式等待它们结束。
  }
  // 等待所有请求完成取消处理；已完成的请求不受 abort 影响。
  return Promise.allSettled(tasks);
}
