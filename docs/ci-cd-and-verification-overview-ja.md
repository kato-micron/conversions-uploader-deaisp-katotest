# CI/CD 全体像と検証環境・S3取扱（統合版）

本ドキュメントは、以下2点の内容を重複を整理して1つに統合したものです。
- 最終的な目標とCI/CDの大まかな実装方針（旧: ci-cd-workflow-proposal-ja.md）
- 開発初期段階の構想とCI/CD前の検証環境・S3取扱（旧: verification-env-and-s3-overview-ja.md）

対象リポジトリ: `conversions-uploader-deaisp`

開発初心者でも段階的に導入できることを目的に、以下の3点について方針案と実装順序（非コード）を整理したものです。

1) 追加する仕様（GitHub Actions による CI/CD）
2) git push 時のコマンド/運用設計（サービス×環境の切り分け）
3) 検証環境（安全に試せて簡単に戻せる仕組み）

必要に応じて、詳細な手順やサンプルは `docs/ci-cd-beginner-guide-ja.md` を参照してください（こちらはコード例も含みます）。

---

## 1. 追加する仕様（CI/CD の全体像）

- 目的: git push をトリガーに、自動でビルド・差分確認・デプロイが走る仕組みを作る。
- 対象: 本リポジトリ `conversions-uploader-deaisp`（CDK で各サービスのスタックをデプロイ）。
- 最低限の流れ（初心者向け）:
  - リポジトリに push → GitHub Actions が起動
  - 依存インストール → ビルド
  - CDK の差分確認（cdk diff）で変更内容を把握
  - 承認/条件に応じて CDK デプロイ（cdk deploy）
- 認証方式の推奨: GitHub OIDC + IAM ロール（長期キー不要・セキュア）。
  - 補足: 既存ドキュメントにある「AWS アクセスキーを Secrets 登録」は簡単だが、セキュリティの観点では OIDC を推奨。

導入フェーズ（非コード、決める→設定する順）:
- フェーズA: まずは「push でビルドと cdk diff だけ」動かす
- フェーズB: dev へ自動デプロイ（安全運用: スケジュール無効、承認なし）
- フェーズC: prod へデプロイ（本番環境: レビュー/承認を必須、環境保護を有効化）

---

## 2. git push 時のコマンド設計（サービス×環境の切り分け）

このプロジェクトでは `package.json` にサービス・環境ごとのデプロイスクリプトが定義済みです（例）。
- サービス: marrish / ange / acctra / pcmax
- 環境: dev / prod（加えて dry=テンプレート生成のみ、events=イベント用スタック有）
- 例（把握用）: `deploy:marrish:dev`, `deploy:marrish:prod`, `deploy:ange:dev`, `deploy:acctra:dev`, `deploy:pcmax:prod` など

push を「どのサービス・どの環境のデプロイ」に結び付ける方法には、主に次の3案があります。チームの好み・安全度で選べます。

- 案A: ブランチ名で分岐（シンプル）
  - `develop` → dev、`main` → prod。対象サービスは「全サービス」または「変更があったサービスのみ」
  - メリット: 学習コストが低い／慣れやすい
  - デメリット: 「特定サービスだけ」即時デプロイしたい時に融通が利きづらい

- 案B: タグで明示（おすすめ）
  - `deploy/<service>/<env>` というタグ push をトリガーに、該当サービス・環境だけ配備
  - 例: `deploy/marrish/dev`、`deploy/pcmax/prod`
  - メリット: 意図が一目で分かる／誤配備を減らせる／prod 用タグに保護を掛けられる
  - デメリット: タグ運用に慣れが必要

- 案C: 手動実行（workflow_dispatch）で入力指定
  - GitHub Actions を「手動起動」して、サービスと環境を入力で選ぶ
  - メリット: 事故が少ない／初心者に分かりやすい
  - デメリット: 完全自動ではない（push=即配備にはならない）

初心者・安全性・明確さのバランスから、本提案では「案B: タグ運用」を基本としつつ、補助として「案C: 手動実行」も用意することを推奨します。既存の `develop/main` ブランチ連動を使いたい場合は、開発段階のみ「案A」を併用してもOKです。

実装時の考慮ポイント（非コード）:
- サービス名の正規化: スタック命名とズレないように service 値は `marrish | ange | acctra | pcmax` に固定。
- 環境の正規化: `dev | prod`。`dev` は `EVENT_BRIDGE=false`、`prod` は `EVENT_BRIDGE=true` を一貫させる。
- 「events」スタックも将来対象にする場合は、`component=events` など第3軸を追加（段階2で拡張）。
- 本番タグ（例: `deploy/*/prod`）には保護ルールを設定（レビュー必須・作成権限制限）。

---

## 3. 検証環境の提案（安全に試す）

「本番と同形状で繰り返し検証したいが、影響は避けたい」という要望に対し、次の3案を用意します。導入コストと安全性のバランスで選択してください。

- 方案1: 別 AWS アカウントに dev/sandbox を作る（最も安全・推奨）
  - 長所: 物理的にアカウントが分かれるため誤配備リスクが小さい / コスト・権限・監査も分離できる
  - 短所: アカウント準備や OIDC ロール作成など初期手間がかかる
  - ポイント: GitHub OIDC の AssumeRole を環境ごとに分ける（`prod` と `sandbox` で異なるロール）

- 方案2: 同一アカウント内に「サフィックス付きの一時スタック」を作る
  - 例: `CVUploaderDeaispForMarrishStack-test123` のように、命名サフィックス/プレフィックスを CDK コンテキストで可変化
  - 長所: 準備が容易 / 既存アカウントを使い回せる
  - 短所: 名前衝突や上限（数制限）に注意 / 命名の一貫性（全リソースにサフィックス適用）が必要
  - ポイント: 破棄（cdk destroy）をワークフロー終盤に用意するとコスト抑止に有効

- 方案3: 既存の `dev` を「安全モード」で使う
  - 送信系を無効化またはモック化（例: `EVENT_BRIDGE=false`, 送信リポジトリのモック実装, 重要エンドポイントは環境変数でダミー化）
  - 長所: すぐに始められる / 追加コストが少ない
  - 短所: dev と本番の差異が増えやすい / 完全な隔離ではない

本提案の初期段階では「方案3」で開始し、運用が落ち着いたら「方案1」への移行を検討する二段構えを推奨します。短期的な負担を抑えつつ、中長期の安全性も確保できます。

---

## 段階的な導入プラン（手順リスト：非コード）

- 段階0: 前提確認
  - CDK bootstrap 状態（対象アカウント/リージョン）
  - `package.json` スクリプトの把握（サービスと環境）

- 段階1: ビルドと差分だけ（push で cdk diff）
  - 目的: CI が安定して回ることを確認（まだデプロイはしない）
  - 成果: 変更の可視化ができ、レビューの下地が整う

- 段階2: dev へ自動デプロイ
  - 方式: タグ（`deploy/<service>/dev`）または develop ブランチ
  - 安全: `EVENT_BRIDGE=false` 固定、必要に応じてモック送信

- 段階3: prod へデプロイ
  - 方式: タグ（`deploy/<service>/prod`）推奨
  - 安全: GitHub の Environment 保護（レビュー必須）、ロール分離、`cdk diff` の常時実行

- 段階4: 運用の磨き込み（任意）
  - 変更のあったサービスだけ配備（パスフィルター）
  - events スタックの配備分離（必要に応じて）
  - 一時スタック（方案2）の導入と自動破棄

---

## 使い分けの整理（初心者向けの結論）

- まずは「push で cdk diff」を回すところから（段階1）。
- dev 配備は「タグ or develop ブランチ」から始める（段階2）。
- 本番は「タグ + 承認フロー」で安全重視（段階3）。
- 検証環境は、当面は dev を安全モードで利用（方案3）→ 余裕ができたら別アカウント（方案1）へ移行。

---

## 決めてほしいこと（合意事項）

- トリガー方式: ブランチ／タグ／手動のどれを主軸にするか（推奨: タグ）
- 本番の承認ルール: 誰がレビュー/承認するか（Environment 保護）
- 検証環境の段取り: まずは dev 安全モード → 将来的に別アカウント移行で合意できるか
- events スタックの扱い: いつ段階的に対象に含めるか

---

## 参考: 現在のスクリプト（把握用）

- dev 配備: `deploy:<service>:dev`（`APP_STAGE=dev`, `EVENT_BRIDGE=false`）
- dry-run: `deploy:<service>:dry`（テンプレート生成のみ）
- prod 配備: `deploy:<service>:prod`（`APP_STAGE=prod`, `EVENT_BRIDGE=true`）
- events 系（marrish/ange のみ）も dev/dry/prod が存在

（CI では OIDC で AssumeRole するため、`--profile` は使わない設計にするのが無難です）

---

この草案についてフィードバックをお願いします。確定後、`docs/ci-cd-beginner-guide-ja.md` の手順に沿って具体的なワークフロー（YAML）を追加していきます。


---

# 検証環境（方案2+3）と S3 バケット取扱 まとめ

本ドキュメントは、以下の2点を初心者にも分かる形で要約したものです。
- 検証環境の方針（方案2と方案3の併用）
- 当プロジェクトにおける S3 バケットの扱い（取得元/取得先）

対象リポジトリ: `conversions-uploader-deaisp`

---

## 結論（要点）

- 既存の prod/dev には干渉しない: サフィックス付きの一時スタック＋送信無効/モックで分離運用する前提なら問題なし。
- 送信先の切替は容易: 環境変数やモック実装でテスト送信先に差し替え可能。prod では本番値に戻すだけ。
- すぐ本番復帰できる: サフィックスを外す＋送信先 ENV を本番値に戻すの2点で OK。
- S3 の取得元は変更なし: 取得元バケットは読み取りのみ。EventBridge などの自動トリガーは検証では無効化（`EVENT_BRIDGE=false`）。

---

## 検証環境の方針（方案2+3 併用）

### 実装方針
- 方案2: 同一アカウント内に「サフィックス付き一時スタック」を作る
  - 例: `CVUploaderDeaispForMarrishStack-katotest` のように、スタック名/リソース名へサフィックス（`-katotest`）を付与
  - 検証後は `cdk destroy` で破棄（コスト/上限対策）
- 方案3: 既存 dev を「安全モード」で使う
  - `EVENT_BRIDGE=false`（スケジュール無効）
  - 送信処理はモック化 or 重要エンドポイントを ENV でダミー値に設定

### 成立条件（影響を避けるための注意）
- 明示名のあるリソースは全てサフィックス適用（Lambda、IAM、LogGroup、EventBridge ルール、SQS/SNS、DynamoDB、API GW など）。
- 共有トリガーをぶら下げない（S3 イベント通知など）。検証ではスケジュールのみでも `enabled=false` にする。
- 送信先は ENV で切替（例: `SEND_MODE=mock` / `DEST_ENDPOINT=https://test-endpoint` など）し、本番では本番値に戻す。
- 取得元 S3 は読み取りのみ。もし書き込みや別ストレージを更新する処理がある場合は、そのリソースも検証用に分離（サフィックス）。

### CDK 初心者向けチェックリスト
- サフィックス統一: `stackSuffix='-katotest'` を CDK の context 1カ所で管理し、明示名のある全リソースへ適用。
- トリガー分離: `EVENT_BRIDGE=false` を徹底。S3 通知の追加は禁止（必要ならプレフィックス限定で手動実行）。
- 送信先切替: `SEND_MODE` / `DEST_ENDPOINT` のような ENV で「mock ↔ 本番」をスイッチ（実装案）。
- 復帰手順の単純化: 「サフィックスを外す」「ENV を本番値に戻す」の2操作で prod 配備可能に設計。
- 片付け: 検証後は `cdk destroy` で一時スタック破棄。

### よくある落とし穴
- ハードコード名の見落とし → 名前衝突で既存に影響。明示名のあるリソースは全て見直し。
- 共有ストレージの副作用 → DynamoDB/SQS 等の状態は検証用に分離。送信をモックしても状態は衝突し得る。
- 二重トリガー → 共有 S3 に検証 Lambda をぶら下げると prod/dev と同時実行の恐れ。検証は手動実行 or 限定プレフィックス推奨。

参考（コード上のスイッチ）
- EventBridge の有効/無効: `EVENT_BRIDGE` context で制御（`this.node.tryGetContext('EVENT_BRIDGE') === 'true'`）。
  - 参照: `lib/conversions-uploader-marrish-stack.ts:33`
- ステージ切替: `APP_STAGE` context により `dev | prod` を切替。
  - 参照: `lib/conversions-uploader-marrish-stack.ts:30`

> 注: `SEND_MODE`/`DEST_ENDPOINT` は実装案（現状のコードには未導入）。検証モードで Google 送信を完全停止したい場合に有効です。

---

## S3 バケットの取扱（取得元/取得先）

### 種別
- 取得元（読み取り）
  - marrish: `af-datalocker-2024-09-17-16-00-rawdata-marrish`
    - 参照: `bin/conversions-uploader-deaisp.ts:39`
  - ange: `adjust-rawdata-ange`
    - 参照: `bin/conversions-uploader-deaisp.ts:79`
  - acctra/pcmax: S3 取得元は使わず、m-con.net API または静的 CSV を利用
    - 参照: `bin/conversions-uploader-deaisp.ts:120`, `bin/conversions-uploader-deaisp.ts:140`
- 取得先（書き込み）
  - 共通: `conversions-deaisp` バケット（各サービス/ステージはフォルダで分割）
    - 参照: `bin/conversions-uploader-deaisp.ts:40`, `bin/conversions-uploader-deaisp.ts:57`, `bin/conversions-uploader-deaisp.ts:80`, `bin/conversions-uploader-deaisp.ts:98`, `bin/conversions-uploader-deaisp.ts:122`, `bin/conversions-uploader-deaisp.ts:143`

### 実際のアクセス内容（コード根拠）
- 取得元（読み取りのみ）
  - List/Get のみ実施（.gz を展開して CSV 読み込み）
  - 参照: `src/logic/aws/s3.ts:213`, `src/logic/aws/s3.ts:317`, `src/logic/aws/s3.ts:336`
- 取得先（書き込みのみ）
  - Put でバックアップ CSV とエラーログを保存
  - 参照: `src/logic/aws/s3.ts:382`, `src/logic/aws/s3.ts:401`

### バックアップ→送信→エラーログの順序
- 1) バックアップ CSV を S3 保存 → 2) Google 広告へ送信 → 3) エラーログを S3 保存
- 参照: `src/logic/main.ts:61`, `src/logic/main.ts:74`, `src/logic/main.ts:78`

### ENV/Context のマッピング例
- Lambda ENV（読み取り/書き込み先の指定）
  - `AWS_S3_BUCKET_NAME_RAWDATA`（取得元）/ `AWS_S3_BUCKET_NAME_CV_BACKUP`（取得先）
  - 参照: `lib/conversions-uploader-marrish-stack.ts:103`, `lib/conversions-uploader-marrish-stack.ts:104`
- ランタイム参照定義
  - `AWSEnv.s3BucketNameRawDataForMarrish` / `AWSEnv.s3BucketNameRawDataForAdjust` / `AWSEnv.s3BucketNameCVBackup`
  - 参照: `src/logic/env.ts:53`

### 前提と制約
- 取得元/取得先バケットは CDK で新規作成しません（既存前提）。
- CDK は必要な IAM 権限（List/Get/Put）を Lambda に付与するのみ。
  - 参照: `lib/conversions-uploader-marrish-stack.ts:125`, `lib/conversions-uploader-marrish-stack.ts:135`

---

## Q&A（認識の確認）

1) 既存の prod/dev へ影響は？
- 影響しません。サフィックス付き一時スタック＋`EVENT_BRIDGE=false`（送信モック）運用で分離できます。

2) 送信先をテスト用に差し替えられる？
- 可能です。モック実装やダミーエンドポイントを ENV で指定すれば、本番に触れずに検証できます。

3) テスト用送信先から本番（Google 広告）へ戻すのは容易？
- 容易です。サフィックスを外し、送信関連の ENV を本番値に戻して配備するだけです。

4) 取得元 S3 は変更なし？
- 読み取り専用の前提で変更不要です。S3 通知など共有イベントの追加は避けてください（二重実行の恐れ）。

---

## 今後の拡張（任意）
- 送信モードの ENV 化（例: `SEND_MODE=mock|googleads`、`DEST_ENDPOINT`）。
- CI/CD で dev は常に `EVENT_BRIDGE=false`、prod は `true` を強制するガード追加。
- 一時スタック（サフィックス）の自動破棄ジョブ（コストと上限対策）。

---

## 追加メモ（初心者向けまとめと検証用サフィックス運用）

### 用語の整理（スタックとLambda）
- スタック: `CVUploaderDeaispFor*****Stack` は CDK（CloudFormation）のスタック名です。スタックの中で Lambda や EventBridge ルール、IAM 権限などの「一式」を作ります。
- Lambda: 各スタック内で `NodejsFunction` が1つ作られます。関数名は `${projectId}-${stackName}-${stage}-run` 形式（例: `deaisp-marrish-CVUploaderDeaispForMarrishStack-dev-run`）。

### 既存仕様（dev のサフィックス）
- dev 配備では、スタック名の末尾に `-dev` を自動付与する実装になっています（bin のスイッチャ）。
- スクリプトも `APP_STAGE=dev` かつ `EVENT_BRIDGE=false` を指定しており、スケジュール実行は無効です。

### 今回の方針（検証用 `-katotest` の採用）
- 目的: 既存 prod/dev へ一切影響を与えずに検証したい。
- 命名: スタック名に `-katotest` を付与（例: `CVUploaderDeaispForMarrishStack-katotest`）。
- ステージ: APP_STAGE は `dev` 固定（より安全）。EventBridge は `false`（スケジュール起動なし）。
- バックアップ先 S3: 共通バケットではなく検証専用 `conversions-deaisp-katotest` を利用（ユーザー側で事前準備）。

### 推奨する小改修（柔軟なサフィックス運用）
現行の `-dev` 固定だと、`-katotest` と二重になり冗長化します。以下の2点を CDK に追加するだけで解消できます。

- `STACK_SUFFIX` コンテキストを導入
  - 意味: スタック名末尾に任意のサフィックスを付与（例: `-katotest`）。未指定時は従来どおり `stage === 'prod' ? '' : '-dev'` を使う。
  - 実装ポイント（概要）: `bin/conversions-uploader-deaisp.ts` のスタック名スイッチで `STACK_SUFFIX` を優先的に適用。

- `BACKUP_BUCKET` コンテキストを導入
  - 意味: バックアップ先バケット名を外から差し替え（例: `conversions-deaisp-katotest`）。
  - 実装ポイント（概要）: 既存のスタック props `conversionsBackupBucket` を `BACKUP_BUCKET` の値で上書きできるようにする。

これにより、Lambda 関数名も `...-katotest-run` のようにシンプルになります（`-dev-dev` のような冗長化を回避）。

### 運用フロー（サンプルコマンド）
- 事前準備: `conversions-deaisp-katotest` バケットを作成（手動）。
- 検証デプロイ（例: marrish）
  - `cdk deploy CVUploaderDeaispForMarrishStack-katotest -c APP_STAGE=dev -c EVENT_BRIDGE=false -c STACK_SUFFIX=-katotest -c BACKUP_BUCKET=conversions-deaisp-katotest`
- 検証イベント版（marrish events）
  - `cdk deploy CVUploaderDeaispForMarrishEvents-katotest -c APP_STAGE=dev -c EVENT_BRIDGE=false -c STACK_SUFFIX=-katotest -c BACKUP_BUCKET=conversions-deaisp-katotest`
- 他サービス（ange/pcmax/acctra）も同様に `STACK_SUFFIX` と `BACKUP_BUCKET` を指定可能。

注意: これらは「小改修後」のコマンド例です。現状のままでは `-dev` が自動で付くため、`CVUploaderDeaispForMarrishStack-katotest-dev` のような冗長名になります。

### 期待される命名結果（小改修後）
- スタック: `CVUploaderDeaispForMarrishStack-katotest`
- Lambda 関数: `deaisp-marrish-CVUploaderDeaispForMarrishStack-katotest-dev-run`
  - 備考: ステージ（APP_STAGE）は dev のままなので、関数名には `-dev-` の要素が1回だけ入ります。

### S3 バケットの扱い（検証時）
- 取得元（読み取り）
  - marrish: 既存の `af-datalocker-...-rawdata-marrish`（変更なし）
  - ange: 既存の `adjust-rawdata-ange`（変更なし）
  - acctra/pcmax: m-con.net API/静的CSV（S3 取得元なし）
- 取得先（書き込み）
  - 検証: `conversions-deaisp-katotest`（新規準備）
  - 本番/開発: 従来どおり `conversions-deaisp`
  - IAM は CDK が対象バケット（`conversionsBackupBucket`）に対して `s3:Get/List/Put` を付与するため、バケット名を差し替えれば権限も自動でそのバケットに向きます。

### 片付け（コスト対策）
- 検証が終わったら `cdk destroy CVUploaderDeaispForMarrishStack-katotest`（他スタックも同様）。
- バケット `conversions-deaisp-katotest` 内のオブジェクトは残るため、不要ならライフサイクルポリシー/手動削除で整理。

### ゼロ影響での検証チェックリスト
- `EVENT_BRIDGE=false`（スケジュール起動なし）
- 取得元 S3 に通知（イベント）を追加しない
- 送信先はモック/ダミー化可能（必要に応じて導入）
- バックアップ先は `conversions-deaisp-katotest`（混在回避）
- スタックは `-katotest` サフィックスで完全分離、終了後 destroy
