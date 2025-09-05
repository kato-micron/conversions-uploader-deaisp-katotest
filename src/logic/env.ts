import { SecretsManager } from '@aws-sdk/client-secrets-manager'

type Stage = 'dev' | 'prod'

const secretsManager = new SecretsManager({
    region: process.env.AWS_REGION_NAME! as string,
})

// ************
// App Env
interface AppEnv {
    projectName: string
    stage: Stage
    test(): Promise<string>
}

export const appEnv: AppEnv = {
    projectName: process.env.PROJECT_NAME! as any,
    stage: process.env.APP_STAGE! as any,

    async test(stage: Stage = process.env.APP_STAGE! as Stage): Promise<string> {
        try {
            const resp = await secretsManager.getSecretValue({
                SecretId: process.env.AWS_SECRETMANAGER_SECRET_KEY! as string,
            })
            if (!resp.SecretString) {
                return ''
            }
            const secrets = JSON.parse(resp.SecretString)
            switch (stage) {
                case 'dev':
                    return secrets.TEST_DEV
                case 'prod':
                    return secrets.TEST_PROD
                default:
                    return ''
            }
        } catch (error) {
            console.log(`Env SecretManager Error: ${error}`)
            return ''
        }
    },
}

// AWS
interface AmazonWebServiceEnv {
    regionName: string
    s3BucketNameRawDataForMarrish: string
    s3BucketNameRawDataForAdjust: string
    s3BucketNameCVBackup: string      
}

export const AWSEnv: AmazonWebServiceEnv = {
    regionName: process.env.AWS_S3_REGION_NAME! as any,
    s3BucketNameRawDataForMarrish: process.env.AWS_S3_BUCKET_NAME_RAWDATA! as any, // TODO: RawDataのバケットは共通で良かった。Stackが別なので
    s3BucketNameRawDataForAdjust: process.env.AWS_S3_BUCKET_NAME_RAWDATA! as any, // TODO: RawDataのバケットは共通で良かった。Stackが別なので
    s3BucketNameCVBackup: process.env.AWS_S3_BUCKET_NAME_CV_BACKUP! as any,
}

// ************
// Adjust
interface AdjustEnv {
    appIdIOS: string
    appIdAndroid: string
    // attributionsNetworkName: string
}

export const adjustEnv: AdjustEnv = {
    appIdIOS: process.env.ADJUST_APP_ID_IOS! as any,
    appIdAndroid: process.env.ADJUST_APP_ID_ANDROID! as any,
    // attributionsNetworkName: process.env.ADJUST_ATTR_NETWORK_NAME! as any,
}

// AppsFlyer
interface AppsFlyerEnv {
    dataLockerObjPrefix: string
    dataLockerObjPrefixEvents: string
    dataLockerObjPrefixRetargeting: string
}
export const appsFlyerEnv: AppsFlyerEnv = {
    // dataLockerObjPrefix: '68b1-acc-t2tBMTTk-68b1/data-locker-hourly/t=inapps',
    dataLockerObjPrefix: process.env.APPSFLYER_DATALOCKER_OBJ_PREFIX! as any,
    dataLockerObjPrefixEvents: process.env.APPSFLYER_DATALOCKER_OBJ_PREFIX_EVENTS! as any,
    dataLockerObjPrefixRetargeting: process.env.APPSFLYER_DATALOCKER_OBJ_PREFIX_RETARGETING! as any,

}

// ************
// Google Ads
interface GoogleAdsEnv {
    conversionNameMarrish: string
    conversionName: string
    conversionValueRegistrationMale: string
    conversionValueRegistrationFemale: string
}

export const googleAdsEnv: GoogleAdsEnv = {
    conversionNameMarrish: process.env.GOOGLE_CLICK_ID_LIST_CONVERSION_NAME_MARRISH! as any,
    conversionName: process.env.GOOGLE_CLICK_ID_LIST_CONVERSION_NAME! as any,
    conversionValueRegistrationMale: process.env.GOOGLE_CLICK_ID_LIST_CONVERSION_VALUE_REGISTRATION_MALE! as any,
    conversionValueRegistrationFemale: process.env.GOOGLE_CLICK_ID_LIST_CONVERSION_VALUE_REGISTRATION_FEMALE! as any,
}

// Slack
interface SlackEnv {
    webhookEndpoint: string
}

export const slackEnv: SlackEnv = {
    webhookEndpoint: process.env.SLACK_WEBHOOK_ENDPOINT! as any,
}


// GoogleAdsEnv
interface GoogleAdsAPIEnv {
    clientId(): Promise<string>
    clientSecret(): Promise<string>
    refreshToken(): Promise<string>
    developerToken(): Promise<string>
    loginCustomerId(): Promise<string>
    customerId(): Promise<string>
  }
  
  export const googleAdsApiEnv: GoogleAdsAPIEnv = {
    async clientId(): Promise<string> {
      try {
        const resp = await secretsManager.getSecretValue({
          SecretId: process.env.AWS_SECRETMANAGER_SECRET_KEY! as string,
        })
        if (!resp.SecretString) {
            return ''
        }
        const secrets = JSON.parse(resp.SecretString)
        return secrets.GOOGLE_ADS_CLIENT_ID
      } catch (error) {
        return ''
      }
    },
    async clientSecret(): Promise<string> {
      try {
        const resp = await secretsManager.getSecretValue({
          SecretId: process.env.AWS_SECRETMANAGER_SECRET_KEY! as string,
        })
        if (!resp.SecretString) {
            return ''
        }

        const secrets = JSON.parse(resp.SecretString)
        return secrets.GOOGLE_ADS_CLIENT_SECRET
      } catch (error) {
        return ''
      }
    },
    async refreshToken(): Promise<string> {
      try {
        const resp = await secretsManager.getSecretValue({
          SecretId: process.env.AWS_SECRETMANAGER_SECRET_KEY! as string,
        })
        if (!resp.SecretString) {
            return ''
        }
        const secrets = JSON.parse(resp.SecretString)
        return secrets.GOOGLE_ADS_REFRESH_TOKEN
      } catch (error) {
        return ''
      }
    },
    async developerToken(): Promise<string> {
      try {
        const resp = await secretsManager.getSecretValue({
          SecretId: process.env.AWS_SECRETMANAGER_SECRET_KEY! as string,
        })
        if (!resp.SecretString) {
            return ''
        }
        const secrets = JSON.parse(resp.SecretString)
        return secrets.GOOGLE_ADS_DEVELOPER_TOKEN
      } catch (error) {
        return ''
      }
    },
  
    async loginCustomerId(): Promise<string> {
      try {
        const resp = await secretsManager.getSecretValue({
          SecretId: process.env.AWS_SECRETMANAGER_SECRET_KEY! as string,
        })
        if (!resp.SecretString) {
            return ''
        }
        const secrets = JSON.parse(resp.SecretString)
        return secrets.GOOGLE_ADS_LOGIN_CUSTOMER_ID
      } catch (error) {
        return ''
      }
    },
    async customerId(): Promise<string> {
      try {
        const resp = await secretsManager.getSecretValue({
          SecretId: process.env.AWS_SECRETMANAGER_SECRET_KEY! as string,
        })
        if (!resp.SecretString) {
            return ''
        }
      const secrets = JSON.parse(resp.SecretString)
        return secrets.GOOGLE_ADS_CUSTOMER_ID
      } catch (error) {
        return ''
      }
    },
  }
  

// m-con.net Env
interface MConEnv {
  clientId: string
  apiBaseUrl: string
  basicAuthUserName(): Promise<string>
  basicAuthPassword(): Promise<string>
}

export const mConEnv: MConEnv = {
  clientId: process.env.MCON_CLIENT_ID! as any,
  apiBaseUrl: process.env.MCON_API_BASE_URL! as any,

  async basicAuthUserName(): Promise<string> {
    try {
      const resp = await secretsManager.getSecretValue({
        SecretId: process.env.AWS_SECRETMANAGER_SECRET_KEY! as string,
      })
      if (!resp.SecretString) {
          return ''
      }
      const secrets = JSON.parse(resp.SecretString)
      return secrets.MCON_BASIC_AUTH_USERNAME
    } catch (error) {
      return ''
    }
  },

  async basicAuthPassword(): Promise<string> {
    try {
      const resp = await secretsManager.getSecretValue({
        SecretId: process.env.AWS_SECRETMANAGER_SECRET_KEY! as string,
      })
      if (!resp.SecretString) {
          return ''
      }
      const secrets = JSON.parse(resp.SecretString)
      return secrets.MCON_BASIC_AUTH_PASSWORD
    } catch (error) {
      return ''
    }
  },
}