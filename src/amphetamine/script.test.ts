import { describe, expect, it } from "vitest";

import { parseBoolean, startInfiniteSession } from "./script.js";

describe("startInfiniteSession", () => {
  it("duration と interval を 0 にして無期限セッションを指定する", () => {
    expect(startInfiniteSession(true)).toContain("duration:0, interval:0");
  });

  it("displaySleepAllowed に渡した値をそのまま埋める", () => {
    expect(startInfiniteSession(true)).toContain("displaySleepAllowed:true");
    expect(startInfiniteSession(false)).toContain("displaySleepAllowed:false");
  });

  it("Amphetamine 宛ての tell 文になる", () => {
    expect(startInfiniteSession(false)).toMatch(/^tell application "Amphetamine" to /);
  });
});

describe("parseBoolean", () => {
  it("true / false を解釈する", () => {
    expect(parseBoolean("true")).toBe(true);
    expect(parseBoolean("false")).toBe(false);
  });

  it("前後の空白と改行を無視する", () => {
    expect(parseBoolean("  true \n")).toBe(true);
  });

  it("解釈できない出力は null を返す", () => {
    expect(parseBoolean("")).toBeNull();
    expect(parseBoolean("yes")).toBeNull();
    expect(parseBoolean("TRUE")).toBeNull();
  });
});
