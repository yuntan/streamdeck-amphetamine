---
type: Spec
status: APPROVED
---

# Amphetamine オンオフスイッチ Stream Deck プラグイン

## 1. 目的とスコープ

macOS のスリープを抑止する [Amphetamine](https://apps.apple.com/app/amphetamine/id937984704) のセッションを、Stream Deck のキー 1 つで入切する。メニューバーを開かずに、今スリープを抑止しているかどうかがキーの見た目で分かる。

**対象ユーザー**: macOS で Amphetamine と Stream Deck を使う本人（個人利用）。

### スコープ内

| アクション | 説明 |
| --- | --- |
| セッション (`session`) | 押すたびに無期限セッションを開始 / 終了する。稼働中かどうかをキーの見た目で表示する |

### スコープ外（今回は作らない）

- 時間指定のセッション（15 分 / 1 時間 など）。無期限のみ扱う
- 画面スリープ・スクリーンセーバー・クローズドディスプレイモードの個別設定。Amphetamine 側の設定に従う
- Trigger / Drive Alive の操作
- macOS 以外。Amphetamine は macOS 専用

## 2. 前提となる外部仕様

### Amphetamine の AppleScript

`/Applications/Amphetamine.app/Contents/Resources/Amphetamine.sdef` より、使うコマンドは次の 4 つ。

| コマンド | 返り値 | 用途 |
| --- | --- | --- |
| `session is active` | boolean | セッションが動いているか |
| `display sleep allowed` | boolean | 画面スリープを許すかどうかの現在値 |
| `start new session with options {…}` | — | セッション開始 |
| `end session` | — | セッション終了 |

**オプションのレコードは 3 つのキーをすべて渡す必要がある**（実測）。`{duration:0, interval:0}` だけだと `-10000` で失敗する。無期限は `{duration:0, interval:0, displaySleepAllowed:<bool>}`。

`displaySleepAllowed` は省略できないが、独自の設定項目にはしない。開始直前に `display sleep allowed` を読み、その値をそのまま渡す。こうすると Amphetamine のメニューから入切したときと同じ挙動になる。

### 状態の取り方

Amphetamine は状態変化を通知しない。よって **ポーリング**する。`osascript` の起動は 1 回あたり数十 ms かかるため、キーが表示されている間だけ、**3 秒間隔**で問い合わせる。自分でキーを押した直後は即座に読み直す。

### 権限

Stream Deck のプラグインプロセスから Amphetamine を操作するには、macOS の「オートメーション」許可が要る。初回の押下時にシステムのダイアログが出る。拒否された場合 `osascript` は `-1743` で失敗するので、キーに警告を出してログに残す。

## 3. 成功基準（受け入れ条件）

1. Amphetamine のセッションが止まっているときにキーを押すと無期限セッションが始まり、キーの表示が 1 秒以内に「入」へ変わる
2. 動いているときに押すとセッションが終わり、表示が「切」へ変わる
3. Amphetamine のメニューバーから入切しても、**3 秒以内**にキーの表示が追随する
4. Amphetamine が起動していない / 応答しない場合、キーに警告を出し、表示は「不明」になる
5. オートメーション権限が拒否されている場合も 4 と同じ扱いで、無言で失敗しない
6. キーが表示されていない間はポーリングしない
7. `npm run build` と `streamdeck validate` が成功する

## 4. 技術スタックとプロジェクト構成

- 言語: TypeScript（strict）
- SDK: `@elgato/streamdeck`、ビルドは Rollup、テストは `vitest`
- プラグイン UUID: `com.github.yuntan.amphetamine`
- 追加の実行時依存は入れない（Node 標準の `child_process` で `osascript` を呼ぶ）

```
streamdeck-amphetamine/
├── spec/amphetamine-switch.md          # 本書
├── tasks/plan.md
├── src/
│   ├── plugin.ts                       # エントリポイント
│   ├── constants.ts                    # UUID / ポーリング間隔
│   ├── amphetamine/
│   │   ├── script.ts                   # AppleScript の組み立てと出力の解釈（純関数）
│   │   ├── client.ts                   # osascript の実行
│   │   └── monitor.ts                  # 状態のポーリングと配信
│   └── actions/session.ts
└── com.github.yuntan.amphetamine.sdPlugin/
    ├── manifest.json
    ├── imgs/
    └── ui/session.html
```

## 5. 設計

### 5.1 状態

キーが取りうる状態は 3 つ。

| 状態 | 見た目 | 意味 |
| --- | --- | --- |
| `on` | 明るいカプセル | セッションが動いている |
| `off` | 暗いカプセルの輪郭 | 動いていない |
| `unknown` | 「?」付き | Amphetamine に問い合わせられない |

`unknown` を `off` と混ぜない。押しても何も起きない状態を、止まっている状態と同じ見た目にしないため。

キーのタイトルは既定で「スリープ抑止」を出す（両方の状態で同じ文字列）。入切は絵で分かるので、タイトルは何のキーかを示すことに使う。アイコンは下 1/4 を空けてタイトルに重ならないようにする。タイトルは Stream Deck の標準の入力欄でユーザーが変えられる。

### 5.2 ポーリング

`SessionMonitor` をプラグインプロセスに 1 つ置き、全キーで共有する。

- 購読者が 1 つ以上あるときだけ 3 秒間隔で `session is active` を読む（`onWillAppear` で購読、`onWillDisappear` で解除）
- 値が変わったときだけ購読者へ通知する
- 押下直後は `refresh()` で即座に読み直し、次のポーリングを待たない

### 5.3 切り替え

押下時は、キャッシュした状態ではなく **その場で読み直してから**切り替える。Amphetamine 側で操作された直後でも取り違えないため。

1. `session is active` を読む
2. 動いていれば `end session`、止まっていれば `display sleep allowed` を読んでから `start new session with options {duration:0, interval:0, displaySleepAllowed:<読んだ値>}`
3. もう一度読み直して表示を更新する

## 6. コーディング規約

- **不変性**: 状態オブジェクトは書き換えず、新しい値へ差し替える
- 関数は 50 行未満、ネストは 4 段まで
- ハードコードした値（ポーリング間隔、タイムアウト）は `constants.ts` に集約する
- `osascript` の出力は信頼せず、境界で解釈してから使う
- エラーを握り潰さない。ユーザーに見せるメッセージは日本語、詳細は `streamDeck.logger` に出す

## 7. テスト戦略

| 対象 | 方法 |
| --- | --- |
| AppleScript の組み立て | 純関数の単体テスト。無期限セッションの指定、`displaySleepAllowed` の埋め込み |
| 出力の解釈 | `true` / `false` / 空 / 想定外の文字列 |
| クライアント | `execFile` をフェイクに差し替え、引数と失敗時の例外を検証 |
| モニタ | フェイクタイマー。購読 0 で止まること、値が変わったときだけ通知すること |
| 実機確認 | 実際の Stream Deck に配置し、成功基準 1〜6 を手動で確認 |

## 8. 境界

### Always（常にやる）

- セッション開始前に `display sleep allowed` を読み、Amphetamine 側の設定に合わせる
- 押下時は状態を読み直してから切り替える
- 失敗は必ずキーに出す（`showAlert()`）とともにログに残す
- キーが表示されていない間はポーリングを止める

### Ask First（先に確認する）

- ポーリング間隔を本仕様の値から変える場合
- スコープ外の機能（時間指定、Trigger、画面スリープの個別設定）を追加する場合
- 依存パッケージを追加する場合

### Never（やらない）

- Amphetamine の設定（Preferences）を書き換える
- ユーザー操作なしにセッションを開始・終了する
- `give molecule` を使う（光の点滅を出すコマンド）
