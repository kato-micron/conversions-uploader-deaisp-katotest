# Offline Conversion Uploader for DeaiSP

## Overview

出会いサーチのオフラインコンバージョンデータをGoogle広告API経由でアップロードする。

サポートするクリックID
- GCLID
- WBRAID


## `marrish`

Data Source
- AppsFlyer RawData from DataLocker on S3

Schedule
- 09:05 JST

Deploy
```bash
# Deploy to dev
npm run deploy:marrish:dev

# Dry-run
npm run deploy:marrish:dry

# Deploy to prod
npm run deploy:marrish:prod
```


## Author
- [k.sawatari](k.sawatari@micron-inc.co.jp)
