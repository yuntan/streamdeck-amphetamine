import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AmphetamineClient, AmphetamineError } from "./client.js";
import { SessionMonitor, type SessionState } from "./monitor.js";

/** `session is active` の応答を並べたフェイク実行系。最後の値を繰り返す。 */
function fakeClient(values: (boolean | Error)[]): { client: AmphetamineClient; calls: () => number } {
  let index = 0;
  const run = vi.fn(async () => {
    const value = values[Math.min(index, values.length - 1)];
    index += 1;
    if (value instanceof Error) {
      throw value;
    }
    return String(value);
  });
  return { client: new AmphetamineClient(run), calls: () => run.mock.calls.length };
}

/** 保留中のマイクロタスクを掃き出す。 */
async function flush(): Promise<void> {
  for (let index = 0; index < 20; index += 1) {
    await Promise.resolve();
  }
}

describe("SessionMonitor", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("購読者が居ないうちは問い合わせない", async () => {
    const { calls } = fakeClient([false]);
    const monitor = new SessionMonitor({ client: fakeClient([false]).client, intervalMs: 3_000 });

    await vi.advanceTimersByTimeAsync(10_000);

    expect(calls()).toBe(0);
    monitor.stop();
  });

  it("購読すると現在の状態が渡り、続けて読みに行く", async () => {
    const { client, calls } = fakeClient([true]);
    const monitor = new SessionMonitor({ client, intervalMs: 3_000 });
    const states: SessionState[] = [];

    monitor.subscribe((state) => states.push(state));
    await flush();

    expect(states).toEqual(["unknown", "on"]);
    expect(calls()).toBe(1);
    monitor.stop();
  });

  it("間隔ごとに読み直す", async () => {
    const { client, calls } = fakeClient([false]);
    const monitor = new SessionMonitor({ client, intervalMs: 3_000 });
    monitor.subscribe(() => {});
    await flush();

    await vi.advanceTimersByTimeAsync(9_000);
    await flush();

    expect(calls()).toBe(4);
    monitor.stop();
  });

  it("値が変わったときだけ通知する", async () => {
    const { client } = fakeClient([false, false, true]);
    const monitor = new SessionMonitor({ client, intervalMs: 3_000 });
    const listener = vi.fn();
    monitor.subscribe(listener);
    await flush();
    listener.mockClear();

    await vi.advanceTimersByTimeAsync(3_000);
    await flush();
    expect(listener).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(3_000);
    await flush();
    expect(listener).toHaveBeenCalledWith("on");
  });

  it("問い合わせに失敗したら unknown を通知する", async () => {
    const { client } = fakeClient([true, new AmphetamineError("権限がありません")]);
    const monitor = new SessionMonitor({ client, intervalMs: 3_000 });
    const states: SessionState[] = [];
    monitor.subscribe((state) => states.push(state));
    await flush();

    await vi.advanceTimersByTimeAsync(3_000);
    await flush();

    expect(states.at(-1)).toBe("unknown");
    monitor.stop();
  });

  it("購読者が居なくなればポーリングを止める", async () => {
    const { client, calls } = fakeClient([false]);
    const monitor = new SessionMonitor({ client, intervalMs: 3_000 });
    const unsubscribe = monitor.subscribe(() => {});
    await flush();
    const before = calls();

    unsubscribe();
    await vi.advanceTimersByTimeAsync(10_000);
    await flush();

    expect(calls()).toBe(before);
  });

  it("解除した後は通知が飛ばない", async () => {
    const { client } = fakeClient([false, true]);
    const monitor = new SessionMonitor({ client, intervalMs: 3_000 });
    const listener = vi.fn();
    const unsubscribe = monitor.subscribe(listener);
    await flush();
    listener.mockClear();

    unsubscribe();
    await monitor.refresh();

    expect(listener).not.toHaveBeenCalled();
  });
});
