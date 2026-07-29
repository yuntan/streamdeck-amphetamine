/**
 * `osascript` を介した Amphetamine の操作。
 *
 * AppleScript の実行は注入できるようにして、テストでは実際にアプリを触らない。
 */

import { execFile } from "node:child_process";

import { OSASCRIPT_TIMEOUT_MS } from "../constants.js";
import {
  END_SESSION,
  IS_DISPLAY_SLEEP_ALLOWED,
  IS_SESSION_ACTIVE,
  parseBoolean,
  startInfiniteSession,
} from "./script.js";

/** Amphetamine に問い合わせられなかった。原因は `cause` に入る。 */
export class AmphetamineError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AmphetamineError";
  }
}

/** AppleScript を 1 本流して標準出力を返す関数。 */
export type RunScript = (script: string) => Promise<string>;

/** 本番で使う実行系。`osascript -e <script>` を起動する。 */
export const runWithOsascript: RunScript = (script) =>
  new Promise((resolve, reject) => {
    execFile(
      "osascript",
      ["-e", script],
      { timeout: OSASCRIPT_TIMEOUT_MS },
      (error, stdout, stderr) => {
        if (error !== null) {
          // 権限が無い場合は -1743、Amphetamine 未起動なら別のコードが stderr に出る。
          reject(new AmphetamineError(describeFailure(stderr), { cause: error }));
          return;
        }
        resolve(stdout);
      },
    );
  });

/** ユーザーに見せるメッセージ。詳細は元の例外に残す。 */
function describeFailure(stderr: string): string {
  if (stderr.includes("-1743")) {
    return "Amphetamine を操作する権限がありません（システム設定 → プライバシーとセキュリティ → オートメーション）";
  }
  return "Amphetamine に問い合わせできません";
}

export class AmphetamineClient {
  readonly #run: RunScript;

  constructor(run: RunScript = runWithOsascript) {
    this.#run = run;
  }

  /** セッションが動いているか。 */
  async isSessionActive(): Promise<boolean> {
    return this.#readBoolean(IS_SESSION_ACTIVE);
  }

  /** 画面スリープを許す設定になっているか。 */
  async isDisplaySleepAllowed(): Promise<boolean> {
    return this.#readBoolean(IS_DISPLAY_SLEEP_ALLOWED);
  }

  /**
   * 無期限セッションを始める。画面スリープの扱いは Amphetamine の現在値に合わせる
   * （spec/amphetamine-switch.md 2章）。
   */
  async startSession(): Promise<void> {
    const displaySleepAllowed = await this.isDisplaySleepAllowed();
    await this.#run(startInfiniteSession(displaySleepAllowed));
  }

  async endSession(): Promise<void> {
    await this.#run(END_SESSION);
  }

  async #readBoolean(script: string): Promise<boolean> {
    const value = parseBoolean(await this.#run(script));
    if (value === null) {
      throw new AmphetamineError("Amphetamine の応答を解釈できません");
    }
    return value;
  }
}
