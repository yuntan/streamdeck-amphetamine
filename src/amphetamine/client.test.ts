import { describe, expect, it, vi } from "vitest";

import { AmphetamineClient, AmphetamineError } from "./client.js";

/** 実行されたスクリプトを記録し、決まった値を返すフェイク。 */
function fakeRun(responses: Record<string, string>) {
  const scripts: string[] = [];
  const run = vi.fn(async (script: string) => {
    scripts.push(script);
    const key = Object.keys(responses).find((needle) => script.includes(needle));
    return key === undefined ? "" : responses[key]!;
  });
  return { scripts, run };
}

describe("AmphetamineClient.isSessionActive", () => {
  it("session is active の結果を真偽値で返す", async () => {
    const { run } = fakeRun({ "session is active": "true\n" });

    await expect(new AmphetamineClient(run).isSessionActive()).resolves.toBe(true);
  });

  it("解釈できない応答は AmphetamineError にする", async () => {
    const { run } = fakeRun({ "session is active": "???" });

    await expect(new AmphetamineClient(run).isSessionActive()).rejects.toBeInstanceOf(
      AmphetamineError,
    );
  });

  it("実行そのものが失敗したら例外がそのまま伝わる", async () => {
    const run = vi.fn(async () => {
      throw new AmphetamineError("権限がありません");
    });

    await expect(new AmphetamineClient(run).isSessionActive()).rejects.toBeInstanceOf(
      AmphetamineError,
    );
  });
});

describe("AmphetamineClient.startSession", () => {
  it("画面スリープの現在値を読んでから無期限セッションを始める", async () => {
    const { scripts, run } = fakeRun({ "display sleep allowed": "false" });

    await new AmphetamineClient(run).startSession();

    expect(scripts[0]).toContain("display sleep allowed");
    expect(scripts[1]).toContain("start new session");
    expect(scripts[1]).toContain("duration:0, interval:0, displaySleepAllowed:false");
  });

  it("画面スリープが許可されていればその値を渡す", async () => {
    const { scripts, run } = fakeRun({ "display sleep allowed": "true" });

    await new AmphetamineClient(run).startSession();

    expect(scripts[1]).toContain("displaySleepAllowed:true");
  });
});

describe("AmphetamineClient.endSession", () => {
  it("end session を流す", async () => {
    const { scripts, run } = fakeRun({});

    await new AmphetamineClient(run).endSession();

    expect(scripts).toEqual(['tell application "Amphetamine" to end session']);
  });
});
