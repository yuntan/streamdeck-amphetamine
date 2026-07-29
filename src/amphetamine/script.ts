/**
 * Amphetamine に投げる AppleScript と、その出力の解釈。
 *
 * 文字列を組み立てるだけの純関数に切り出して、単体テストできるようにする。
 */

/** セッションが動いているかを返す。 */
export const IS_SESSION_ACTIVE = 'tell application "Amphetamine" to return session is active';

/** 画面スリープを許すかどうかの現在値を返す。 */
export const IS_DISPLAY_SLEEP_ALLOWED =
  'tell application "Amphetamine" to return display sleep allowed';

/** セッションを終える。 */
export const END_SESSION = 'tell application "Amphetamine" to end session';

/**
 * 無期限セッションを始める AppleScript を組み立てる。
 *
 * オプションのレコードは 3 つのキーをすべて渡さないと `-10000` で失敗する（実測）。
 * 無期限は duration と interval の両方が 0（sdef の記述どおり）。
 * `displaySleepAllowed` は独自の設定にせず、呼び出し側が Amphetamine の現在値を渡す。
 */
export function startInfiniteSession(displaySleepAllowed: boolean): string {
  return `tell application "Amphetamine" to start new session with options {duration:0, interval:0, displaySleepAllowed:${displaySleepAllowed}}`;
}

/**
 * `osascript` が返した真偽値を解釈する。
 * 解釈できない出力は null を返し、呼び出し側が「不明」に落とせるようにする。
 */
export function parseBoolean(output: string): boolean | null {
  const value = output.trim();
  if (value === "true") {
    return true;
  }
  if (value === "false") {
    return false;
  }
  return null;
}
