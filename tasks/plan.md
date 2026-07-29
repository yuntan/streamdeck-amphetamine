# 実装計画: Amphetamine オンオフスイッチ

対象仕様: `spec/amphetamine-switch.md` (APPROVED)

各タスクは RED → GREEN → 回帰 → ビルド → コミット の順で進め、1 タスク 1 コミットとする。

---

## T1. プロジェクト雛形とビルド基盤

依存: なし

`package.json` / `tsconfig.json` / `rollup.config.mjs` / `vitest.config.ts` / `.gitignore` と `manifest.json`、アイコン素材、Property Inspector を用意する。

**受け入れ条件**
- `npm run build` が成功する
- `npx streamdeck validate com.github.yuntan.amphetamine.sdPlugin` が成功する
- `manifest.json` の `OS` が mac のみ（Amphetamine は macOS 専用）

---

## T2. AppleScript の組み立てと出力の解釈

依存: T1

`src/amphetamine/script.ts` に、各コマンドの AppleScript 文字列と `parseBoolean()`。

**受け入れ条件（先にテストを書く）**
- 無期限セッションが `{duration:0, interval:0, displaySleepAllowed:...}` になる
- `displaySleepAllowed` に渡した真偽値がそのまま埋まる
- `parseBoolean()` が `true` / `false` を解釈し、前後の空白を無視する
- 空文字や想定外の文字列は `null` を返す（呼び出し側が「不明」に落とせる）

---

## T3. osascript クライアント

依存: T2

`src/amphetamine/client.ts` に `AmphetamineClient`。`isSessionActive()` / `isDisplaySleepAllowed()` / `startSession()` / `endSession()`。`execFile` は注入して差し替えられるようにする。

**受け入れ条件（フェイクで検証）**
- `osascript -e <script>` の形で呼ぶ
- 失敗（非 0 終了）は `AmphetamineError` になり、原因を保持する
- タイムアウトを設定している
- `isSessionActive()` が解釈できない出力を受けたら例外にする

---

## T4. 状態のポーリング

依存: T3

`src/amphetamine/monitor.ts` に `SessionMonitor`。

**受け入れ条件（フェイクタイマー）**
- 購読者が 0 のときはポーリングしない
- 購読した瞬間に 1 回読む
- 3 秒間隔で読み直す
- 値が変わったときだけ通知する
- 読み取りに失敗したら `unknown` として通知する
- 解除後は通知が飛ばない

---

## T5. トグルアクション

依存: T4

`src/actions/session.ts` を実装し `src/plugin.ts` に登録する。

**受け入れ条件**
- 押下時に状態を読み直してから切り替える
- 切り替え後すぐに表示が更新される
- 失敗時は `showAlert()` を出し、表示は「不明」になる
- `onWillDisappear` で購読を解除する

---

## T6. README

依存: T5

インストール手順、オートメーション権限が要ること、無期限セッションのみ扱うことを書く。
