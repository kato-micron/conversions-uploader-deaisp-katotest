import { GoogleClickId } from '@logic/types/gclid'
import { GoogleAdsAPITypes } from '@logic/types/googleads'
import { GoogleAdsApi, services, resources, Customer, protobuf, errors } from 'google-ads-api'
import { googleAdsApiEnv } from '@logic/env'
import { googleAdsFlattenError } from '@logic/helpers'
import axios from 'axios'

const decodePartialFailureDetails = (details: protobuf.IAny[]): GoogleAdsAPITypes.FlattenedError[] => {
  const flattenedErrors: GoogleAdsAPITypes.FlattenedError[] = []

  details.forEach((detail) => {
    if (Buffer.isBuffer(detail.value)) {
      try {
        const gAdsFailure = errors.GoogleAdsFailure.decode(detail.value)
        if (gAdsFailure.errors.length > 0) {
          console.log(`Google Ads Decoded Partial Failure ${gAdsFailure.errors.length} Errors >> ...`)
          // サンプルエラーを出力
          console.log(`Sample Error:`, JSON.stringify(gAdsFailure.errors[0], null, 2))
          gAdsFailure.errors.forEach((error) => {
            // errorをフラットにしてCSVデータとして保存する
            const flattenedError = googleAdsFlattenError(error)
            // console.log(`Partial Failure Error:`, JSON.stringify(error, null, 2))
            // console.log(`Partial Failure Flattened Error:`, JSON.stringify(flattenedError, null, 2))
            flattenedErrors.push(flattenedError)
          })
        } else {
          console.log(`Google Ads Decoded Partial Failure Message:`, `No Errors Found.`)
        }
        // console.log(`Google Ads Decoded Partial Failure Message:`, JSON.stringify(gAdsFailure, null, 2))
      } catch (error) {
        console.error('Error decoding Google Ads Partial Failure Message:', error)
      }
    } else {
      console.error('detail.value is not a Buffer')
    }
  })

  return flattenedErrors
}

export interface GoogleAdsRepository {
  // createInstance(): Promise<GoogleAdsRepositoryImpl>
  uploadConversions(rows: GoogleClickId.Row[], clickIdType: 'gclid' | 'wbraid', conversionName: string): Promise<GoogleAdsAPITypes.ConversionsUploadingResults>
}

export class GoogleAdsRepositoryImpl implements GoogleAdsRepository {
  // private client: GoogleAdsApi
  private customer: Customer
  private customerId: string

  // constructor(){}

  // async initialize() {
  //     this.client = new GoogleAdsApi({
  //         client_id: await googleAdsApiEnv.clientId(),
  //         client_secret: await googleAdsApiEnv.clientSecret(),
  //         developer_token: await googleAdsApiEnv.developerToken(),
  //     });
  //     this.customer = this.client.customer({
  //         customer_id: await googleAdsApiEnv.customerId(),
  //         login_customer_id: await googleAdsApiEnv.loginCustomerId(),
  //         refresh_token: await googleAdsApiEnv.refreshToken(),
  //     });
  // }

  private constructor(customer: Customer) {
    // this.client = client;
    this.customer = customer
  }

  static async createInstance(): Promise<GoogleAdsRepositoryImpl> {
    const client = new GoogleAdsApi({
      client_id: await googleAdsApiEnv.clientId(),
      client_secret: await googleAdsApiEnv.clientSecret(),
      developer_token: await googleAdsApiEnv.developerToken(),
    })
    const customer = client.Customer({
      customer_id: await googleAdsApiEnv.customerId(),
      login_customer_id: await googleAdsApiEnv.loginCustomerId(),
      refresh_token: await googleAdsApiEnv.refreshToken(),
    })

    const instance = new GoogleAdsRepositoryImpl(customer)
    instance.customerId = await googleAdsApiEnv.customerId()
    return instance
  }

  async uploadConversions(
    rows: GoogleClickId.Row[],
    clickIdType: 'gclid' | 'wbraid',
    conversionName: string
  ): Promise<GoogleAdsAPITypes.ConversionsUploadingResults> {
    console.log(`GoogleAdsRepositoryImpl.uploadConversions() / ${clickIdType} >> ${rows.length} rows`)

    // SEND_MODE switching (google | http | mock)
    const sendMode = (process.env.SEND_MODE || 'google').toLowerCase()
    const destEndpoint = process.env.DEST_ENDPOINT || ''
    console.log(`SEND_MODE=${sendMode}${sendMode === 'http' ? `, DEST_ENDPOINT=${destEndpoint}` : ''}`)

    // Mock: no external calls, just pretend success
    if (sendMode === 'mock') {
      console.log(`[MOCK] Skipping external send. rows=${rows.length}, type=${clickIdType}, cv=${conversionName}`)
      return { result: 'success', count: rows.length, hasPartialFailure: false, flattenedErrors: [] }
    }

    // HTTP: send summary to external endpoint instead of Google Ads
    if (sendMode === 'http') {
      if (!destEndpoint || !/^https?:\/\//i.test(destEndpoint)) {
        console.log(`[HTTP] Invalid DEST_ENDPOINT. Aborting.`)
        return { result: 'failed', count: 0, hasPartialFailure: false, flattenedErrors: [] }
      }
      try {
        // Keep payload modest: send summary and a small preview
        const previewCount = Math.min(rows.length, 50)
        const payload = {
          mode: 'http-proxy',
          source: 'conversions-uploader-deaisp',
          customerId: this.customerId,
          clickIdType,
          conversionName,
          rows_count: rows.length,
          rows_preview: rows.slice(0, previewCount),
          timestamp: new Date().toISOString(),
        }
        const resp = await axios.post(destEndpoint, payload, { timeout: 15000 })
        console.log(`[HTTP] Sent to ${destEndpoint} status=${resp.status}`)
        // Treat any 2xx as success
        if (resp.status >= 200 && resp.status < 300) {
          return { result: 'success', count: rows.length, hasPartialFailure: false, flattenedErrors: [] }
        }
        console.log(`[HTTP] Non-2xx response received`)
        return { result: 'failed', count: 0, hasPartialFailure: false, flattenedErrors: [] }
      } catch (error) {
        console.log(`[HTTP] Error sending to endpoint: ${error}`)
        return { result: 'failed', count: 0, hasPartialFailure: false, flattenedErrors: [] }
      }
    }

    let hasPartialFailure = false
    // conversion_actionの指定フォーマット
    // 'customers/{customer_id}/conversionActions/{ConversionType.conversion_type_id}'

    // Conversion NameでConversion Actionを取得
    const conversionActions = await this.fetchCustomerConversionActions()
    if (conversionActions.length === 0) {
      console.log(`Error Conversion Actions is Empty`)
      return { result: 'failed', count: 0, hasPartialFailure: hasPartialFailure, flattenedErrors: [] }
    }
    const conversionActionInstall = this.conversionActionByName(conversionName, conversionActions)
    console.log(`Conversion Action Install >> ${JSON.stringify(conversionActionInstall, null, 2)}`)

    if (conversionActionInstall === null) {
      console.log(`Error Conversion Actions are not found`)
      return { result: 'failed', count: 0, hasPartialFailure: hasPartialFailure, flattenedErrors: [] }
    }

    // GoogleClickId.Row -> services.IClickConversion[]の変換処理
    const clickConversions: services.IClickConversion[] = []
    rows.forEach((row) => {
      const cvAction = this.conversionActionByName(row['Conversion Name'], conversionActions)
      if (cvAction) {

        let baseCV: services.IClickConversion
        if(row['Conversion Value'].length > 0 && !isNaN(Number(row['Conversion Value'])) && row['Conversion Currency'].length > 0){
          // CV値がある場合
          baseCV = {
            conversion_action: cvAction.resource_name,
            conversion_date_time: row['Conversion Time'],
            conversion_value: parseInt(row['Conversion Value']),
            currency_code: row['Conversion Currency'],
          }  
        }else{
          // CV値がない場合
          baseCV = {
            conversion_action: cvAction.resource_name,
            conversion_date_time: row['Conversion Time'],
          }  
        }

        switch (clickIdType) {
          case 'gclid':
            clickConversions.push({
              ...baseCV,
              gclid: row['Google Click ID'],
            })
            break

          case 'wbraid':
            clickConversions.push({
              ...baseCV,
              wbraid: row['Google Click ID'],
            })
            break
        }
      }
    })
    console.log(`${clickIdType} Click Conversions Count >> ${clickConversions.length}`)
    if (clickConversions.length === 0) {
      console.log(`Click Conversions Type of ${clickIdType} is Empty`)
      return { result: 'success', count: 0, hasPartialFailure: hasPartialFailure, flattenedErrors: [] }
    }

    const request = new services.UploadClickConversionsRequest({
      customer_id: this.customerId,
      conversions: clickConversions,
      partial_failure: true, // true に設定する必要がある。https://developers.google.com/google-ads/api/docs/best-practices/partial-failures?hl=ja
    })

    try {
      const resp = await this.customer.conversionUploads.uploadClickConversions(request)
      // console.log(`Conversions Uploading Results : ${JSON.stringify(resp.results, null, 2)}`)
      console.log(`Conversions Uploading Results : ${resp.results.length}, Click ID Type: ${clickIdType}`)
      console.log(`Conversions Uploading Job ID : ${resp.job_id}, Click ID Type: ${clickIdType}`)

      let flattenedErrors: GoogleAdsAPITypes.FlattenedError[] = []
      if (resp.partial_failure_error) {
        console.log(`Conversions Uploading Partial Failure / Click ID Type: ${clickIdType}: ${resp.partial_failure_error.message}`)
        // Show Partial Failure Details
        if (resp.partial_failure_error.details && resp.partial_failure_error.details.length > 0) {
          console.log(`Conversions Uploading Partial Failure Details / Click ID Type: ${clickIdType} >> ...`)
          flattenedErrors = decodePartialFailureDetails(resp.partial_failure_error.details)
        } else {
          console.log(`Conversions Uploading Partial Failure Details is Empty / Click ID Type: ${clickIdType}`)
        }
        hasPartialFailure = true
      } else {
        console.log(`Conversions Uploading Partial NO Failure / Click ID Type: ${clickIdType}`)
      }
      return {
        result: 'success',
        count: clickConversions.length,
        hasPartialFailure: hasPartialFailure,
        flattenedErrors: flattenedErrors,
      }
    } catch (error) {
      console.log(`Conversions Uploading Error : ${JSON.stringify(error, null, 2)}`)
      return { result: 'failed', count: 0, hasPartialFailure: hasPartialFailure, flattenedErrors: [] }
    }
  }

  async fetchCustomerConversionActions(): Promise<services.IGoogleAdsRow[]> {
    const cvActions = await this.customer.query(`
            SELECT 
            conversion_action.id, 
            conversion_action.name, 
            conversion_action.status, 
            conversion_action.type 
            FROM conversion_action    
        `)
    // console.log(`Customer Conversion Actions : ${JSON.stringify(cvActions, null, 2)}`);

    if (cvActions && cvActions.length > 0) {
      return cvActions
    }
    console.log(`Customer Conversion Actions is Empty`)
    return []
  }

  conversionActionByName(name: string, conversionActions: services.IGoogleAdsRow[]): resources.IConversionAction | null {
    // const row = conversionActions.find((cvAction) => cvAction.conversion_action.name === name)
    const row = conversionActions.find((cvAction) => cvAction.conversion_action && cvAction.conversion_action.name === name)
    if (row && row.conversion_action) {
      return row.conversion_action
    }
    console.log(`Conversion Action is not found >> ${name}`)
    return null
  }
}
