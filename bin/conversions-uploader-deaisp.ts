#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { 
  ConversionsUploaderDeaispForMarrishStack,
  GCLIDUploaderDeaispForMarrishEventsStack,
} from '../lib/conversions-uploader-marrish-stack';
import {
  ConversionsUploaderDeaispForAngeStack,
  ConversionsUploaderDeaispForAngeEventsStack,
} from '../lib/conversions-uploader-ange-stack';
import {
  ConversionsUploaderDeaispForAcctraStack,
} from "../lib/conversions-uploader-acctra-stack";
import {
  ConversionsUploaderDeaispForPcmaxStack,
} from "../lib/conversions-uploader-pcmax-stack";

const app = new cdk.App();

// StackName Switcher
const stage = app.node.tryGetContext('APP_STAGE') as string;
const stackSuffix = app.node.tryGetContext('STACK_SUFFIX') as string | undefined;
const backupBucketFromCtx = app.node.tryGetContext('BACKUP_BUCKET') as string | undefined;
console.log(`Stage: ${stage}`);
const stackNameSwitcher = (stackName: string): string => {
  // If STACK_SUFFIX is explicitly provided, prioritize it for clarity
  if (stackSuffix && stackSuffix.length > 0) {
    return `${stackName}${stackSuffix}`;
  }
  // fallback to legacy behavior: add -dev suffix for non-prod
  if (stage === 'prod') {
    return stackName;
  }
  return `${stackName}-dev`;
}

// marrish
new ConversionsUploaderDeaispForMarrishStack(app, stackNameSwitcher('CVUploaderDeaispForMarrishStack'), {
    env: { 
      region: 'ap-northeast-1',
      account: '185168971689',
    },
    project: 'deaisp-marrish',
    projectName: 'Deaisp Conversions Uploader for Marrish',
    rawDataBucket: 'af-datalocker-2024-09-17-16-00-rawdata-marrish',
    conversionsBackupBucket: backupBucketFromCtx ?? 'conversions-deaisp',
    secretManagerKey: 'marrish_install/gclid_uploader',
    datalockerObjPrefix: '68b1-acc-t2tBMTTk-68b1/data-locker-hourly/t=installs', // Installs Event
    googleClickIdListConversionName: 'marrish_cv',
    slackWebhookEndpoint: '/services/TA7PP9D6F/B094YPJQ7UJ/MGPxXTUBTdPGAFeTlC5yeyOp',
    schedule: 'cron(5 0 ? * * *)', // UTC 00:05 = JST 09:05 取得するフォルダはJST基準
    lambdaMemorySize: 3000, // 3GB
    lambdaTimeout: 120, // 2min
});
new GCLIDUploaderDeaispForMarrishEventsStack(app, stackNameSwitcher('CVUploaderDeaispForMarrishEvents'), {
  env: { 
    region: 'ap-northeast-1',
    account: '185168971689',
  },
  project: 'deaisp-marrish',
  projectName: 'Deaisp Conversions Uploader for Marrish Events',
  rawDataBucket: 'af-datalocker-2024-09-17-16-00-rawdata-marrish',
  conversionsBackupBucket: backupBucketFromCtx ?? 'conversions-deaisp',
  secretManagerKey: 'marrish_install/gclid_uploader',
  datalockerObjPrefixEvents: '68b1-acc-t2tBMTTk-68b1/data-locker-hourly/t=inapps', // Event
  datalockerObjPrefixRetargeting: '68b1-acc-t2tBMTTk-68b1/data-locker-hourly/t=inapps_retargeting', // Retargeting Event
  googleClickIdListConversionName: 'marrish_reg',
  googleClickIdListConversionValueRegistrationMale: '6000',
  googleClickIdListConversionValueRegistrationFemale: '2000',
  slackWebhookEndpoint: '/services/TA7PP9D6F/B094YPJQ7UJ/MGPxXTUBTdPGAFeTlC5yeyOp',
  schedule: 'cron(9 0 ? * * *)', // UTC 00:05 = JST 09:05 取得するフォルダはJST基準
  lambdaMemorySize: 3000, // 3GB
  lambdaTimeout: 240, // 4min
});


// ange
new ConversionsUploaderDeaispForAngeStack(app, stackNameSwitcher('CVUploaderDeaispForAngeStack'), {
    env: { 
      region: 'ap-northeast-1',
      account: '185168971689',
    },
    project: 'deaisp-ange',
    projectName: 'Deaisp Conversions Uploader for Ange',
    rawDataBucket: 'adjust-rawdata-ange',
    conversionsBackupBucket: backupBucketFromCtx ?? 'conversions-deaisp',
    secretManagerKey: 'ange_install/gclid_uploader',
    adjustAppIdIOS: 'a2krp3yejcw0',
    adjustAppIdAndroid: 'ysu7giorz0g0',
    googleClickIdListConversionName: 'ange_cv',
    slackWebhookEndpoint: '/services/TA7PP9D6F/B094YPJQ7UJ/MGPxXTUBTdPGAFeTlC5yeyOp',
    schedule: 'cron(6 0 ? * * *)', // UTC 05:05 = JST 14:05 取得するフォルダはJST基準
    lambdaMemorySize: 3000, // 3GB
    lambdaTimeout: 300, // 5min
});
new ConversionsUploaderDeaispForAngeEventsStack(app, stackNameSwitcher('CVUploaderDeaispAngeEvents'), {
  env: { 
    region: 'ap-northeast-1',
    account: '185168971689',
  },
  project: 'deaisp-ange-events',
  projectName: 'Deaisp Conversions Uploader for Ange Events',
  rawDataBucket: 'adjust-rawdata-ange',
  conversionsBackupBucket: backupBucketFromCtx ?? 'conversions-deaisp',
  secretManagerKey: 'ange_install/gclid_uploader',
  adjustAppIdIOS: 'a2krp3yejcw0',
  adjustAppIdAndroid: 'ysu7giorz0g0',
  googleClickIdListConversionName: 'ange_reg',
  googleClickIdListConversionValueRegistrationMale: '5000',
  googleClickIdListConversionValueRegistrationFemale: '2500',
  slackWebhookEndpoint: '/services/TA7PP9D6F/B094YPJQ7UJ/MGPxXTUBTdPGAFeTlC5yeyOp',
  schedule: 'cron(10 0 ? * * *)', // UTC 00:10 = JST 09:10 取得するフォルダはJST基準
  lambdaMemorySize: 3000, // 3GB
  lambdaTimeout: 300, // 5min
});


// AccessTrade
new ConversionsUploaderDeaispForAcctraStack(app, stackNameSwitcher('CVUploaderDeaispForAcctraStack'), {
    env: { 
      region: 'ap-northeast-1',
      account: '185168971689',
    },
    project: 'deaisp-accesstrade',
    projectName: 'Deaisp Conversions Uploader for AccessTrade',
    mConClientId: 'acctra',
    mConAPIBaseURL: 'https://m-con.net/csv',
    conversionsBackupBucket: backupBucketFromCtx ?? 'conversions-deaisp',
    secretManagerKey: 'acctra_deaisp/gclid_uploader',
    googleClickIdListConversionName: 'accesstrade_cv', // 本番用
    // googleClickIdListConversionName: 'test_cv_action_name', // テスト用
    slackWebhookEndpoint: '/services/TA7PP9D6F/B094YPJQ7UJ/MGPxXTUBTdPGAFeTlC5yeyOp',
    schedule: 'cron(7 0 ? * * *)', // UTC 06:05 = JST 15:05 取得するフォルダはJST基準
    lambdaMemorySize: 3000, // 3GB
    lambdaTimeout: 120, // 2min
});

// PCMAX
new ConversionsUploaderDeaispForPcmaxStack(app, stackNameSwitcher('CVUploaderDeaispForPcmaxStack'), {
    env: { 
      region: 'ap-northeast-1',
      account: '185168971689',
    },
    project: 'deaisp-pcmax',
    projectName: 'Deaisp Conversions Uploader for PCMAX',
    mConClientId: 'pmdeai', // 本番用クライアントID
    // mConClientId: 'test_client', // テスト用クライアントID
    mConAPIBaseURL: 'https://m-con.net/csv',
    conversionsBackupBucket: backupBucketFromCtx ?? 'conversions-deaisp',
    secretManagerKey: 'pcmax_deaisp/gclid_uploader',
    googleClickIdListConversionName: 'pcmax_cv', // 本番用
    // googleClickIdListConversionName: 'test_cv_action_name', // テスト用
    slackWebhookEndpoint: '/services/TA7PP9D6F/B094YPJQ7UJ/MGPxXTUBTdPGAFeTlC5yeyOp',
    schedule: 'cron(8 0 ? * * *)', // UTC 07:05 = JST 16:05 取得するフォルダはJST基準
    lambdaMemorySize: 3000, // 3GB
    lambdaTimeout: 120, // 2min
});
