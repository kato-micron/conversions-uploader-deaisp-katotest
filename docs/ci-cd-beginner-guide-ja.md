# はじめての CI/CD とテスト運用ガイド（conversions-uploader-deaisp）

このドキュメントは、開発初心者の方向けに「git push で CDK デプロイが回る CI/CD」と「安全に検証できるテスト運用」を段階的に導入する手順をまとめたものです。

---

## ゴール（できること）

1. GitHub Actions を使って、ブランチへ `push` すると AWS へ自動デプロイできる
2. サービス（marrish / ange / acctra / pcmax）と環境（dev / prod）を安全に切り分けできる
3. テスト中は Google 広告 API に送らず、デバッグ送信やドライランで挙動確認できる

---

## まず現状を把握（確認だけ）

- コマンドの種類（`package.json`）
  - 例: `npm run deploy:marrish:dev`（dev にデプロイ）、`npm run deploy:marrish:prod`（prod にデプロイ）
  - サービスごと・環境ごとにコマンドが分かれています
- 環境の切替
  - `APP_STAGE` が `prod` のときは本番スタック名、`dev` のときは `-dev` サフィックスが付く作りです
  - 例: `CVUploaderDeaispForMarrishStack`（prod）/ `CVUploaderDeaispForMarrishStack-dev`（dev）
- 自動実行（スケジュール）の可否
  - `EVENT_BRIDGE=true`（prod）は有効、`false`（dev）は無効（= 手動実行のみ）

---

## 導入の進め方（フェーズ別で少しずつ）

### フェーズ0: 事前準備（初回だけ必要）

CDK はアカウント/リージョンごとに一度だけ「ブートストラップ」が必要です。未実施の場合は管理者に依頼するか、権限を持つ方が以下を実行してください。

```bash
# OIDC 役割 or 管理者プロファイルでサインイン済みで実行
npx cdk bootstrap aws://185168971689/ap-northeast-1
```

これにより、CDK が内部で利用する S3 バケット等が作成され、`cdk deploy` が可能になります。

### フェーズ1: まずは「差分の確認（cdk diff）」だけ自動化

1) GitHub にこのリポジトリを push 済みであることを確認
2) 新規ブランチ `develop` を用意（任意）
3) 次のファイルを作成（ローカル → push）

```
.github/workflows/cdk-deploy.yml
```

4) ひとまず「差分確認」だけする最低限のワークフロー（AWS 権限はまだ不要）

```yaml
name: CDK Diff (Develop)

on:
  push:
    branches: [ develop ]
  workflow_dispatch: {}

jobs:
  diff:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Install deps
        run: npm ci
      - name: Build
        run: npm run build --if-present
      - name: CDK Diff (no deploy)
        run: npx cdk diff
```

→ ここまでで、`develop` に push すると CDK の差分が見えるようになります。

---

### フェーズ2: AWS 連携（管理者がやる設定）

次の設定は「AWS アカウント管理者」作業です。初心者の方は管理者へ依頼してください。

- GitHub OIDC 用の IAM ロールを 1 つ作成
  - 信頼ポリシーに GitHub の OIDC を追加
  - 最小権限（CloudFormation、CDK が使うサービス、S3 読書き、Secrets Manager の読み取りなど）を付与
  - ロール ARN を控える（例: `arn:aws:iam::185168971689:role/GitHubActionsCdkRole`）
- GitHub 側の設定
  - リポジトリの Settings → Environments で `prod` 環境を作成し、Required reviewers を設定（本番デプロイに承認が必要になります）

この設定ができると、GitHub Actions から安全に AWS にデプロイできます（長期キー不要）。

---

### フェーズ3: develop への push で「dev 環境へデプロイ」

以下のワークフローに差し替え（または拡張）して、`develop` へ push → `dev` に自動デプロイします。

ポイント（初心者向けの理解メモ）
- サービスは `marrish / ange / acctra / pcmax` を matrix で並列デプロイ
- ステージは `develop` → `dev` 固定、スケジュールは無効（`EVENT_BRIDGE=false`）
- 本番のような自動実行が動かない安全な環境

```yaml
name: CDK Deploy (Develop → dev)

on:
  push:
    branches: [ develop ]
  workflow_dispatch: {}

permissions:
  id-token: write   # GitHub OIDC を使うため
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        service: [ marrish, ange, acctra, pcmax ]
    env:
      AWS_REGION: ap-northeast-1
      STAGE: dev
      EVENT_BRIDGE: 'false'
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Configure AWS Credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::185168971689:role/GitHubActionsCdkRole
          aws-region: ${{ env.AWS_REGION }}
      - name: Install deps
        run: npm ci
      - name: Build
        run: npm run build --if-present
      - name: Compute Stack Name
        id: name
        run: |
          case "${{ matrix.service }}" in
            marrish) SVC_PASCAL="Marrish" ;;
            ange)    SVC_PASCAL="Ange" ;;
            acctra)  SVC_PASCAL="Acctra" ;;
            pcmax)   SVC_PASCAL="Pcmax" ;;
            *) echo "Unknown service" >&2; exit 1 ;;
          esac
          STACK="CVUploaderDeaispFor${SVC_PASCAL}Stack-dev"
          echo "STACK=$STACK" >> $GITHUB_OUTPUT
      - name: CDK Diff
        run: npx cdk diff "${{ steps.name.outputs.STACK }}"
      - name: CDK Deploy (dev, no approval)
        run: |
          npx cdk deploy "${{ steps.name.outputs.STACK }}" \
            -c APP_STAGE=${{ env.STAGE }} \
            -c EVENT_BRIDGE=${{ env.EVENT_BRIDGE }} \
            --require-approval=never
    concurrency:
      group: deploy-${{ matrix.service }}-develop
      cancel-in-progress: false
```

---

### フェーズ4: main への push で「prod 環境へデプロイ（承認あり）」

運用の安全のため、`main → prod` は GitHub の `prod` Environment で承認ステップを必須にします。

```yaml
name: CDK Deploy (Main → prod)

on:
  push:
    branches: [ main ]
  workflow_dispatch: {}

permissions:
  id-token: write
  contents: read

env:
  AWS_REGION: ap-northeast-1

jobs:
  deploy:
    environment: prod
    runs-on: ubuntu-latest
    strategy:
      matrix:
        service: [ marrish, ange, acctra, pcmax ]
    env:
      STAGE: prod
      EVENT_BRIDGE: 'true'
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Configure AWS Credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::185168971689:role/GitHubActionsCdkRole
          aws-region: ${{ env.AWS_REGION }}
      - name: Install deps
        run: npm ci
      - name: Build
        run: npm run build --if-present
      - name: Compute Stack Name
        id: name
        run: |
          case "${{ matrix.service }}" in
            marrish) SVC_PASCAL="Marrish" ;;
            ange)    SVC_PASCAL="Ange" ;;
            acctra)  SVC_PASCAL="Acctra" ;;
            pcmax)   SVC_PASCAL="Pcmax" ;;
            *) echo "Unknown service" >&2; exit 1 ;;
          esac
          STACK="CVUploaderDeaispFor${SVC_PASCAL}Stack"
          echo "STACK=$STACK" >> $GITHUB_OUTPUT
      - name: CDK Diff
        run: npx cdk diff "${{ steps.name.outputs.STACK }}"
      - name: CDK Deploy (prod)
        run: |
          npx cdk deploy "${{ steps.name.outputs.STACK }}" \
            -c APP_STAGE=${{ env.STAGE }} \
            -c EVENT_BRIDGE=${{ env.EVENT_BRIDGE }} \
            --require-approval=never
    concurrency:
      group: deploy-${{ matrix.service }}-main
      cancel-in-progress: false
```

これで、`main` へ push → reviewers の承認後に prod へデプロイされます。

---

### フェーズ5（応用）: 変更のあったサービスだけ配備する

慣れてきたら、`dorny/paths-filter` を使って「関係するファイルを変更したサービスのみ」を対象にできます。

- 例）`lib/conversions-uploader-marrish-stack.ts` や `src/functions/cv-uploader-for-marrish.ts` を変更したら marrish だけ配備
- `src/logic/**`（共通ロジック）に変更が入った場合は全サービス配備、など

導入の流れ（概要）
1) `dorny/paths-filter@v3` でどのサービスに関係する変更か判定
2) その結果に応じて `matrix.service` を絞り込み

---

## 追記: 既存スクリプト（package.json）の活用ポイント

- 既存には以下のローカル用スクリプトがあります（例）。
  - `deploy:<service>:dev` … dev へデプロイ（`APP_STAGE=dev`, `EVENT_BRIDGE=false`）
  - `deploy:<service>:dry` … CDK の `synth`（テンプレート生成のみ、非破壊）
  - `deploy:<service>:prod` … prod へデプロイ（`APP_STAGE=prod`, `EVENT_BRIDGE=true`）
- これらには `--profile k.sawatari` が付いています。CI（GitHub Actions）では OIDC で AssumeRole するため、`--profile` は使いません（ワークフロー内は AWS 環境変数で実行）。
- CI では `npx cdk diff / deploy` を直接実行し、必要な `-c APP_STAGE` と `-c EVENT_BRIDGE` を明示的に渡します。

---

## 追加オプション: フィーチャーブランチは「dry-run のみ」

`feature/*` ブランチはデプロイせずにテンプレート生成（`cdk synth`）だけ行うことで安全に開発できます。

```yaml
name: CDK Synth (Feature only)

on:
  push:
    branches:
      - 'feature/**'
  workflow_dispatch: {}

jobs:
  synth:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        service: [ marrish, ange, acctra, pcmax ]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Install deps
        run: npm ci
      - name: Build
        run: npm run build --if-present
      - name: Compute Stack Name (dev)
        id: name
        run: |
          case "${{ matrix.service }}" in
            marrish) SVC_PASCAL="Marrish" ;;
            ange)    SVC_PASCAL="Ange" ;;
            acctra)  SVC_PASCAL="Acctra" ;;
            pcmax)   SVC_PASCAL="Pcmax" ;;
            *) echo "Unknown service" >&2; exit 1 ;;
          esac
          echo "STACK=CVUploaderDeaispFor${SVC_PASCAL}Stack-dev" >> $GITHUB_OUTPUT
      - name: CDK Synth only
        run: npx cdk synth "${{ steps.name.outputs.STACK }}" -c APP_STAGE=dev -c EVENT_BRIDGE=false
```

---

## サービス/環境の分け方（復習）

- サービス: `marrish`, `ange`, `acctra`, `pcmax`（matrix で並列）
- 環境:
  - `develop` ブランチ → `dev` へデプロイ（`EVENT_BRIDGE=false` でスケジュール無効）
  - `main` ブランチ → `prod` へデプロイ（`EVENT_BRIDGE=true` でスケジュール有効）
- スタック名（自動切替）
  - prod: `CVUploaderDeaispFor<Service>Stack`
  - dev: `CVUploaderDeaispFor<Service>Stack-dev`

---

## 安全なテスト運用（Google 広告 API に送らない）

テスト中に本番の Google 広告へデータを送らないため、次の「モード切替」を提案します（後日実装）。

- 追加する環境変数（例）
  - `ADS_UPLOAD_MODE=real | mock | dry-run`
    - dev の既定: `mock`（＝送信しない）
    - prod の既定: `real`（＝送信する）
  - `DEBUG_POST_URL`（任意）
    - 指定時は mock/dry-run で整形済みデータをこの URL へ POST（受け皿サーバを別途用意）

- 実装イメージ（やること）
  1) Google 送信部のリポジトリを切替できるようにする
     - 既存: `GoogleAdsRepositoryImpl`（実送信用）
     - 新設: `MockGoogleAdsRepository`（送信せずログ/POST だけ）
  2) Lambda の環境変数に `ADS_UPLOAD_MODE` / `DEBUG_POST_URL` を付与（CDK スタックで dev は `mock` をセット）
  3) `ADS_UPLOAD_MODE=mock` でも S3 バックアップや Slack 通知は実行し、挙動確認できるようにする

- CI の使い分け
  - `develop` → `ADS_UPLOAD_MODE=mock` を既定（安全）
  - `main` → `ADS_UPLOAD_MODE=real` を既定（本番）
  - 手動実行（workflow_dispatch）では `dry-run` も選べるようにする

---

## 注意点（ローカルと CI の違い）

- ローカル: `--profile` による認証。CI: OIDC で IAM ロール Assume（`aws-actions/configure-aws-credentials`）。
- `--require-approval=never` は CI での無人デプロイ用。リソース変更の確認は必ず `cdk diff` でレビュー。
- Node バージョンは 20 を使用し、`npm ci`（再現性の高いインストール）を推奨。
- 依存が大きく変わる場合は `npm run build` の失敗に注意（型や CDK バージョンの不整合）。

---

## よく使うローカルコマンド（参考）

- 差分の確認

```bash
npx cdk diff CVUploaderDeaispForMarrishStack-dev -c APP_STAGE=dev -c EVENT_BRIDGE=false
```

- dev へデプロイ（ローカル／既存スクリプト）

```bash
npm run deploy:marrish:dev
```

- prod へデプロイ（ローカル／既存スクリプト）

```bash
npm run deploy:marrish:prod
```

---

## 導入チェックリスト

- [ ] develop で CDK Diff が動作する
- [ ] AWS 側の OIDC ロールが作成され、Actions から Assume できる
- [ ] develop で dev 配備（EVENT_BRIDGE=false）できる
- [ ] main で prod 配備（EVENT_BRIDGE=true）できる（承認フロー込み）
- [ ] （今後）`ADS_UPLOAD_MODE` によるモード切替が使える

---

## トラブルシュート（困ったとき）

- `cdk bootstrap が未実行` と出る → 「フェーズ0」を実施（アカウント/リージョンごとに一度だけ必要）。
- AssumeRole に失敗する → OIDC ロールの信頼ポリシーや `permissions: id-token: write` 設定を確認。
- `context APP_STAGE/EVENT_BRIDGE が取れない` → `-c` オプションの渡し漏れを確認。
- 依存関係エラー → `npm ci` を使い、Node 20 を使用しているか確認。CDK の major 差異がないかも確認。

---

## 次の一歩（お願い）

- このガイドに沿って `.github/workflows/cdk-deploy.yml` を作成してみてください
- OIDC ロール作成が必要なため、AWS 管理者へご相談ください
- ご希望があれば、`ADS_UPLOAD_MODE` の実装（Mock 送信）まで、このリポジトリに追記します
