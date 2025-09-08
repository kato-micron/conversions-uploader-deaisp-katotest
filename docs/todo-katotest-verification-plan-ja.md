# -katotest 検証環境 TODO 計画（GitHub ワークフローなし）

このファイルは、現行の本番・既存 dev に一切影響を与えず、-katotest サフィックスを付けた検証環境を用意するためのチェックリストです。初心者向けに、できるだけやさしい言葉でまとめています。

ゴール
- 本番・既存 dev へ影響ゼロ（別名スタック、スケジュール無効）
- すべての検証スタック名に「-katotest」を付与して明確に分離
- 送信先は Google ではなく別 URL に切替（ENV で制御）
- すぐに本番へ戻せる（サフィックスと ENV を元に戻すだけ）

やらないこと（この段階）
- GitHub Actions（ワークフロー）導入・修正
- 既存 prod/dev の命名や設定の変更

---

## 0. 事前確認（インフラ）

- [x] AWS アカウントとリージョンを確認（`ap-northeast-1`）
- [x] 検証用 S3 バケットが用意済みか確認（`conversions-deaisp-katotest`）
- [x] テスト送信先の URL を用意（`https://kato.noah2.com/post_watcher.php`）
- [ ] Secrets Manager の dev 用シークレットが存在（現行の dev を流用）

参考: バケットは「名前で切替」。サフィックスで自動生成はしません。

---

## 1. CDK の小さな拡張（サフィックスとバケット差し替え）

- [x] `STACK_SUFFIX` コンテキストを導入（未指定なら従来通り `-dev`）
  - 目的: スタック名末尾に任意のサフィックスを付与（`-katotest`）
  - 対象: `bin/conversions-uploader-deaisp.ts` のスタック名スイッチ
- [x] `BACKUP_BUCKET` コンテキストを導入
  - 目的: バックアップ先を `conversions-deaisp-katotest` に切替
  - 対象: bin から各スタック Props（`conversionsBackupBucket`）へ流す
- [x] 既存の `APP_STAGE=dev`、`EVENT_BRIDGE=false` を維持（検証ではスケジュール無効）
- [x] スタック名に `-katotest` を付けても名前長すぎにならないことを確認

想定される命名（例）
- スタック名: `CVUploaderDeaispForMarrishStack-katotest`
- Lambda 関数名: `deaisp-marrish-CVUploaderDeaispForMarrishStack-katotest-dev-run`

---

## 2. 送信先の切替（Google → 別 URL）

最小構成のどちらかを選択します。

- [x] 方式A: ENV で送信モードを切替（おすすめ）
  - [x] Lambda 環境変数に `SEND_MODE`（`google|http|mock`）を追加
  - [x] `DEST_ENDPOINT`（http の送信先 URL）を追加
  - [x] 実装: `SEND_MODE=http` のときは `axios.post(DEST_ENDPOINT, payload)` で送信、`mock` は送信スキップ

- [ ] 方式B: まずは送信コードを走らせず、S3 へのバックアップ/ログだけ検証
  - [ ] Google 送信呼び出し前に return する暫定フラグ（デバッグ用）
  - [ ] 後で方式Aへ移行

補足: 現行の Google 送信は `src/logic/google/googleAdsRepository.ts`。ここに薄い分岐か小さなアダプタを追加する想定です。

具体的なデプロイ例（marrish, httpモード）
- `cdk deploy CVUploaderDeaispForMarrishStack-katotest \
   -c APP_STAGE=dev -c EVENT_BRIDGE=false -c STACK_SUFFIX=-katotest \
   -c BACKUP_BUCKET=conversions-deaisp-katotest \
   -c SEND_MODE=http -c DEST_ENDPOINT=https://kato.noah2.com/post_watcher.php`

---

## 3. marrish を対象に最小デプロイ（手動）

- [ ] cdk synth（テンプレート生成）で新規スタックが出るか確認
  - 例）`cdk synth CVUploaderDeaispForMarrishStack-katotest -c APP_STAGE=dev -c EVENT_BRIDGE=false -c STACK_SUFFIX=-katotest -c BACKUP_BUCKET=conversions-deaisp-katotest`
- [ ] cdk diff（差分確認）で既存スタックを壊さないことを確認
- [ ] cdk deploy（手動デプロイ）
  - 例）`cdk deploy CVUploaderDeaispForMarrishStack-katotest -c APP_STAGE=dev -c EVENT_BRIDGE=false -c STACK_SUFFIX=-katotest -c BACKUP_BUCKET=conversions-deaisp-katotest`
- [ ] EventBridge が無効（`enabled=false`）であることを確認（CDK 出力 / コンソール）

---

## 4. 手動実行と確認

- [ ] AWS コンソールから katotest の Lambda を手動実行（Test イベントで OK）
- [ ] CloudWatch Logs の出力先が katotest 関数名になっているか確認
- [ ] S3 のバックアップ/エラーログが `conversions-deaisp-katotest` に保存されたか確認
- [ ] 方式A の場合: `DEST_ENDPOINT` にリクエストが届いているか確認（webhook.site など）
- [ ] Google 送信が一切発生していないことを確認（方式A は http/mocking、方式B は送信コード未実行）

---

## 5. 他サービスへ横展開（必要なら）

- [ ] ange 用の katotest デプロイ（同じパラメータで）
- [ ] pcmax 用の katotest デプロイ（同じパラメータで）
- [ ] acctra 用の katotest デプロイ（同じパラメータで）

---

## 6. 片付けとロールバック手順（いつでも戻せる）

- [ ] 検証終了したら `cdk destroy <StackName-katotest>` で削除（例: `CVUploaderDeaispForMarrishStack-katotest`）
- [ ] 方式A の ENV を元に戻す（`SEND_MODE=google`、`DEST_ENDPOINT` は未使用化）
- [ ] `STACK_SUFFIX` 指定をやめる（未指定なら従来の `-dev` 運用 / prod はサフィックスなし）
- [ ] 検証用 S3 バケットの中身を整理（必要ならライフサイクル/手動削除）

---

## 補足（初心者向けのポイント）

- サフィックスは「AWS リソースの見える名前」に効かせます。ソースコードのファイル名やクラス名は変えません。
- スケジュール（EventBridge）は常に無効（`EVENT_BRIDGE=false`）。手動実行だけにします。
- 取得元 S3 は読み取りのみ。通知設定（イベント連携）は追加しないでください（二重実行の恐れ）。
- IAM 権限は「指定したバケット名」に対して自動付与されます。バケット名を変えれば、権限の付与先も変わります。

---

## 参考コマンド（例）

- marrish の検証スタックをデプロイ
  - `cdk deploy CVUploaderDeaispForMarrishStack-katotest -c APP_STAGE=dev -c EVENT_BRIDGE=false -c STACK_SUFFIX=-katotest -c BACKUP_BUCKET=conversions-deaisp-katotest`
- 事前に synth（雛形出力）だけ試す
  - `cdk synth CVUploaderDeaispForMarrishStack-katotest -c APP_STAGE=dev -c EVENT_BRIDGE=false -c STACK_SUFFIX=-katotest -c BACKUP_BUCKET=conversions-deaisp-katotest`
- 片付け（削除）
  - `cdk destroy CVUploaderDeaispForMarrishStack-katotest`

---

## 完了の判断（チェック）

- [ ] katotest スタックのデプロイ/実行が成功
- [ ] Google 送信が発生していないことを確認
- [ ] S3 バックアップ/ログが検証バケットにある
- [ ] すぐに destroy して現状復帰できる

以上です。迷ったら「スケジュールは無効」「S3 は検証バケットに保存」「送信は http/mocking」だけを守れば、安全に繰り返し試せます。
