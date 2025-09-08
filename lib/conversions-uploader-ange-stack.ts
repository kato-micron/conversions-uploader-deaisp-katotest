import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as events from 'aws-cdk-lib/aws-events'; // 追加
import * as targets from 'aws-cdk-lib/aws-events-targets'; // 追加


interface ConversionsUploaderDeaispForAngeStackProps extends cdk.StackProps {
  project: string;
  projectName: string;
  rawDataBucket: string;
  conversionsBackupBucket : string;
  secretManagerKey: string;
  adjustAppIdIOS: string;
  adjustAppIdAndroid: string;
  googleClickIdListConversionName: string;
  slackWebhookEndpoint: string;
  schedule: string; // cron式: ex. cron(5 5 ? * * *), // 05:05 UTC = 14:05 JST
  lambdaMemorySize: number;
  lambdaTimeout: number;
}


export class ConversionsUploaderDeaispForAngeStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: ConversionsUploaderDeaispForAngeStackProps) {
    super(scope, id, props);

    // Context からステージとリージョンを取得
    const stage = this.node.tryGetContext('APP_STAGE') || 'dev';
    const region = this.region;
    const account = this.account;
    const eventBridgeEnabled = this.node.tryGetContext('EVENT_BRIDGE') === 'true';
    const sendMode = this.node.tryGetContext('SEND_MODE') || 'google';
    const destEndpoint = this.node.tryGetContext('DEST_ENDPOINT') || '';

    const rawDataBucket = props?.rawDataBucket;
    if (!rawDataBucket) {
      throw new Error('rawDataBucket is required but not provided.');
    }

    // conversions-deaisp
    const backupBucket = props?.conversionsBackupBucket;
    if (!backupBucket) {
      throw new Error('backupBucket is required but not provided.');
    }

    const secretManagerKey = props?.secretManagerKey;
    if (!secretManagerKey) {
      throw new Error('secretManagerKey is required but not provided.');
    }
    // ${opt:stage}/ange_install/gclid_uploader
    const secretManagerKeyWithStage = `${stage}/${secretManagerKey}`;

    // プロジェクト名を取得    
    const projectName = props?.projectName || 'unknown';
    // Slack Webhook URL
    const slackWebhookEndpoint = props?.slackWebhookEndpoint || '';

    // Adjust App ID iOS
    const adjustAppIdIOS = props?.adjustAppIdIOS;
    if (!adjustAppIdIOS) {
      throw new Error('adjustAppIdIOS is required but not provided.');
    }
    // Adjust App ID Android
    const adjustAppIdAndroid = props?.adjustAppIdAndroid;
    if (!adjustAppIdAndroid) {
      throw new Error('adjustAppIdAndroid is required but not provided.');
    }

    // Google Click ID List Conversion Name
    const googleClickIdListConversionName = props?.googleClickIdListConversionName;
    if (!googleClickIdListConversionName) {
      throw new Error('googleClickIdListConversionName is required but not provided.');
    } 

    // Schedule
    const schedule = props?.schedule || null
    if (!schedule) {
      throw new Error('schedule is required but not provided.');
    }

    // Lambda Memory Size
    const lambdaMemorySize = props?.lambdaMemorySize || 256;
    const lambdaTimeout = props?.lambdaTimeout || 60;
    
    // Lambda 関数を定義
    const projectId = props?.project || 'unknown';
    const baseFunctionName = `${projectId}-${this.stackName}-${stage}-run`;
    const functionName = baseFunctionName.length > 64 ? baseFunctionName.slice(0, 64) : baseFunctionName;
    const runFunction = new lambdaNodejs.NodejsFunction(this, 'RunFunction', {
      functionName: functionName, // Lambda 関数名（コンソールで表示される名前）
      entry: 'src/functions/cv-uploader-for-ange.ts', // Lambda 関数のエントリーポイント
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_20_X,
      memorySize: lambdaMemorySize,
      timeout: cdk.Duration.seconds(lambdaTimeout),
      bundling: {
        minify: false,
        sourceMap: true,
        externalModules: ['aws-sdk'],
        target: 'node20',
        define: { 'require.resolve': 'undefined' },
      },
      environment: {
        APP_STAGE: stage,
        PROJECT_NAME: projectName,
        AWS_NODEJS_CONNECTION_REUSE_ENABLED: '1',
        NODE_OPTIONS: '--enable-source-maps --stack-trace-limit=1000',
        AWS_REGION_NAME: region,
        AWS_S3_BUCKET_NAME_RAWDATA: rawDataBucket,
        AWS_S3_BUCKET_NAME_CV_BACKUP: backupBucket,
        AWS_SECRETMANAGER_SECRET_KEY: secretManagerKeyWithStage,
        ADJUST_APP_ID_IOS: adjustAppIdIOS,
        ADJUST_APP_ID_ANDROID: adjustAppIdAndroid,  
        GOOGLE_CLICK_ID_LIST_CONVERSION_NAME: googleClickIdListConversionName,
        SLACK_WEBHOOK_ENDPOINT: slackWebhookEndpoint,
        SEND_MODE: sendMode,
        DEST_ENDPOINT: destEndpoint,
      },
    });

    // EventBridge ルールを定義
    // DataLockerのlateフォルダ問題があるのでUTC5:00以降が必須(JST 14:00以降)
    const rule = new events.Rule(this, 'RunFunctionScheduleRule', {
      schedule: events.Schedule.expression(schedule), // 05:05 UTC = 14:05 JST
      enabled: eventBridgeEnabled,
    });

    // Lambda 関数をターゲットとして追加
    rule.addTarget(new targets.LambdaFunction(runFunction, {
      event: events.RuleTargetInput.fromObject({ key1: 'value1' }),
    }));


    // IAM ポリシーの定義とアタッチ
    const s3PolicyRawDataBucket = new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['s3:GetObject', 's3:ListBucket'],
      resources: [
        `arn:aws:s3:::${rawDataBucket}`,
        `arn:aws:s3:::${rawDataBucket}/*`,
      ],
    });

    const s3PolicyBackupBucket = new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['s3:GetObject', 's3:ListBucket', 's3:PutObject'],
      resources: [
        `arn:aws:s3:::${backupBucket}`,
        `arn:aws:s3:::${backupBucket}/*`,
      ],
    });

    const secretsManagerPolicy = new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['secretsmanager:GetSecretValue'],
      resources: [
        `arn:aws:secretsmanager:${this.region}:${account}:secret:${secretManagerKeyWithStage}-*`,
      ],
    });

    runFunction.addToRolePolicy(s3PolicyRawDataBucket);
    runFunction.addToRolePolicy(s3PolicyBackupBucket);
    runFunction.addToRolePolicy(secretsManagerPolicy);    


  }
}


// 男女登録条件
interface ConversionsUploaderDeaispForAngeEventsStackProps extends cdk.StackProps {
  project: string;
  projectName: string;
  rawDataBucket: string;
  conversionsBackupBucket : string;
  secretManagerKey: string;
  adjustAppIdIOS: string;
  adjustAppIdAndroid: string;
  googleClickIdListConversionName: string;
  googleClickIdListConversionValueRegistrationMale: string;
  googleClickIdListConversionValueRegistrationFemale: string;
  slackWebhookEndpoint: string;
  schedule: string; // cron式: ex. cron(5 5 ? * * *), // 05:05 UTC = 14:05 JST
  lambdaMemorySize: number;
  lambdaTimeout: number;
}

export class ConversionsUploaderDeaispForAngeEventsStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: ConversionsUploaderDeaispForAngeEventsStackProps) {
    super(scope, id, props);

    // Context からステージとリージョンを取得
    const stage = this.node.tryGetContext('APP_STAGE') || 'dev';
    const region = this.region;
    const account = this.account;
    const eventBridgeEnabled = this.node.tryGetContext('EVENT_BRIDGE') === 'true';
    const sendMode = this.node.tryGetContext('SEND_MODE') || 'google';
    const destEndpoint = this.node.tryGetContext('DEST_ENDPOINT') || '';

    const rawDataBucket = props?.rawDataBucket;
    if (!rawDataBucket) {
      throw new Error('rawDataBucket is required but not provided.');
    }

    // conversions-deaisp
    const backupBucket = props?.conversionsBackupBucket;
    if (!backupBucket) {
      throw new Error('backupBucket is required but not provided.');
    }

    const secretManagerKey = props?.secretManagerKey;
    if (!secretManagerKey) {
      throw new Error('secretManagerKey is required but not provided.');
    }
    // ${opt:stage}/ange_install/gclid_uploader
    const secretManagerKeyWithStage = `${stage}/${secretManagerKey}`;

    // プロジェクト名を取得    
    const projectName = props?.projectName || 'unknown';
    // Slack Webhook URL
    const slackWebhookEndpoint = props?.slackWebhookEndpoint || '';

    // Adjust App ID iOS
    const adjustAppIdIOS = props?.adjustAppIdIOS;
    if (!adjustAppIdIOS) {
      throw new Error('adjustAppIdIOS is required but not provided.');
    }
    // Adjust App ID Android
    const adjustAppIdAndroid = props?.adjustAppIdAndroid;
    if (!adjustAppIdAndroid) {
      throw new Error('adjustAppIdAndroid is required but not provided.');
    }

    // Google Click ID List Conversion Name
    const googleClickIdListConversionName = props?.googleClickIdListConversionName;
    if (!googleClickIdListConversionName) {
      throw new Error('googleClickIdListConversionName is required but not provided.');
    } 

    // Google Click ID List Conversion Value Registration Male
    const googleClickIdListConversionValueRegistrationMale = props?.googleClickIdListConversionValueRegistrationMale;
    if (!googleClickIdListConversionValueRegistrationMale) {
      throw new Error('googleClickIdListConversionValueRegistrationMale is required but not provided.');
    }
    
    // Google Click ID List Conversion Value Registration Female
    const googleClickIdListConversionValueRegistrationFemale = props?.googleClickIdListConversionValueRegistrationFemale;
    if (!googleClickIdListConversionValueRegistrationFemale) {
      throw new Error('googleClickIdListConversionValueRegistrationFemale is required but not provided.');
    }

    // Schedule
    const schedule = props?.schedule || null
    if (!schedule) {
      throw new Error('schedule is required but not provided.');
    }

    // Lambda Memory Size
    const lambdaMemorySize = props?.lambdaMemorySize || 256;
    const lambdaTimeout = props?.lambdaTimeout || 60;
    
    // Lambda 関数を定義
    const projectId = props?.project || 'unknown';
    const baseFunctionName = `${projectId}-${this.stackName}-${stage}-run`;
    const functionName = baseFunctionName.length > 64 ? baseFunctionName.slice(0, 64) : baseFunctionName;
    const runFunction = new lambdaNodejs.NodejsFunction(this, 'RunFunction', {
      functionName: functionName, // Lambda 関数名（コンソールで表示される名前）
      entry: 'src/functions/cv-uploader-for-ange-events.ts', // Lambda 関数のエントリーポイント
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_20_X,
      memorySize: lambdaMemorySize,
      timeout: cdk.Duration.seconds(lambdaTimeout),
      bundling: {
        minify: false,
        sourceMap: true,
        externalModules: ['aws-sdk'],
        target: 'node20',
        define: { 'require.resolve': 'undefined' },
      },
      environment: {
        APP_STAGE: stage,
        PROJECT_NAME: projectName,
        AWS_NODEJS_CONNECTION_REUSE_ENABLED: '1',
        NODE_OPTIONS: '--enable-source-maps --stack-trace-limit=1000',
        AWS_REGION_NAME: region,
        AWS_S3_BUCKET_NAME_RAWDATA: rawDataBucket,
        AWS_S3_BUCKET_NAME_CV_BACKUP: backupBucket,
        AWS_SECRETMANAGER_SECRET_KEY: secretManagerKeyWithStage,
        ADJUST_APP_ID_IOS: adjustAppIdIOS,
        ADJUST_APP_ID_ANDROID: adjustAppIdAndroid,  
        GOOGLE_CLICK_ID_LIST_CONVERSION_NAME: googleClickIdListConversionName,
        GOOGLE_CLICK_ID_LIST_CONVERSION_VALUE_REGISTRATION_MALE: googleClickIdListConversionValueRegistrationMale,
        GOOGLE_CLICK_ID_LIST_CONVERSION_VALUE_REGISTRATION_FEMALE: googleClickIdListConversionValueRegistrationFemale,
        SLACK_WEBHOOK_ENDPOINT: slackWebhookEndpoint,
        SEND_MODE: sendMode,
        DEST_ENDPOINT: destEndpoint,
      },
    });

    // EventBridge ルールを定義
    // DataLockerのlateフォルダ問題があるのでUTC5:00以降が必須(JST 14:00以降)
    const rule = new events.Rule(this, 'RunFunctionScheduleRule', {
      schedule: events.Schedule.expression(schedule), // 05:05 UTC = 14:05 JST
      enabled: eventBridgeEnabled,
    });

    // Lambda 関数をターゲットとして追加
    rule.addTarget(new targets.LambdaFunction(runFunction, {
      event: events.RuleTargetInput.fromObject({ key1: 'value1' }),
    }));


    // IAM ポリシーの定義とアタッチ
    const s3PolicyRawDataBucket = new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['s3:GetObject', 's3:ListBucket'],
      resources: [
        `arn:aws:s3:::${rawDataBucket}`,
        `arn:aws:s3:::${rawDataBucket}/*`,
      ],
    });

    const s3PolicyBackupBucket = new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['s3:GetObject', 's3:ListBucket', 's3:PutObject'],
      resources: [
        `arn:aws:s3:::${backupBucket}`,
        `arn:aws:s3:::${backupBucket}/*`,
      ],
    });

    const secretsManagerPolicy = new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['secretsmanager:GetSecretValue'],
      resources: [
        `arn:aws:secretsmanager:${this.region}:${account}:secret:${secretManagerKeyWithStage}-*`,
      ],
    });

    runFunction.addToRolePolicy(s3PolicyRawDataBucket);
    runFunction.addToRolePolicy(s3PolicyBackupBucket);
    runFunction.addToRolePolicy(secretsManagerPolicy);    


  }
}
