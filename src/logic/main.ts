import { googleAdsEnv, adjustEnv, mConEnv } from "@logic/env";
import {
    recommendedConversionsTermDate,
    convertToClickIdListFromAdjustRawData,
    convertToClickIdListFromDataLocker,
    convertToClickIdListFromMConCVList,
    convertToClickIdListFromMConCVListByTimestamp,
    getCustomDateRangeFromString,
    convertToClickIdListDynamicValueFromDataLocker,
    convertToClickIdListDynamicValueFromAdjustRawData,
} from "@logic/helpers";
import { S3RepositoryImpl } from "@logic/aws/s3Repository";
import { GoogleAdsRepositoryImpl } from "./google/googleAdsRepository";
import { GoogleAdsAPITypes } from "@logic/types/googleads";
import { NotificationRepositoryImpl } from "@logic/slack/notificationRepository";
import { MConRepositoryImpl } from "@logic/mcon/mconRepository";
import { MCon } from "@logic/types/mcon";
import { 
    AppsFlyerRawDataForDataLocker,
 } from "@logic/types/rawdata";

// ***************
// ***************
// marrish
export const uploadConversionsForMarrish = async () => {

    const projectName = `出会いサーチ × marrish`

    // 対象期間を取得
    const targetTerm = recommendedConversionsTermDate()
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()

    try {
        // DataLockerからデータを取得
        // データをフィルタ
        const s3Repo = new S3RepositoryImpl()
        const targetAllKeys = await s3Repo.fetchAppsFlyerRawDataKeysWithJSTOffset(targetTerm)
        console.log(`Target Keys Length: ${targetAllKeys.length}`);        
        const targetRawData = await s3Repo.fetchAppsFlyerRawData(
            targetAllKeys,
            'deaispcom',
            'deai-sp.com',
            'install',
        )
        // データのサンプルを表示
        console.log(`DeaiSP Filtered Data Length: ${targetRawData.length}`);
        if (targetRawData.length > 0) {
            const randomIndex = Math.floor(Math.random() * targetRawData.length);
            const sampleRow = targetRawData[randomIndex];
            console.log(`Sample Row at Random Index ${randomIndex}:`, sampleRow);
        } else {
            console.log('No data available to display a sample row.');
        }
        
        // gclid と wbrqid のリストを別々で作成する必要あり
        // Save to S3 for backup
        // アップロード処理が失敗する場合もあるのでこのタイミングでバックアップを取る
        // ローデータをGoogleオフラインコンバージョンにフォーマット（スプシ向け）に変換する
        const backupGCLID = convertToClickIdListFromDataLocker(targetRawData, 'spreadsheet', 'gclid', googleAdsEnv.conversionNameMarrish)
        const backupNameGCLID = await s3Repo.saveConversionsList(backupGCLID, targetTerm, 'marrish', 'gclid')
        console.log('GCLID Rows Length:', backupGCLID.length);        
        console.log(`Backup File Name >> ${backupNameGCLID}`);
        const backupWBRAID = convertToClickIdListFromDataLocker(targetRawData, 'spreadsheet', 'wbraid', googleAdsEnv.conversionNameMarrish)
        const backupNameWBRAID = await s3Repo.saveConversionsList(backupWBRAID, targetTerm, 'marrish', 'wbraid')
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        console.log(`Backup File Name >> ${backupNameWBRAID}`);

        // API用を作成
        const gclidForApi = convertToClickIdListFromDataLocker(targetRawData, 'api', 'gclid', googleAdsEnv.conversionNameMarrish)
        const wbraidForApi = convertToClickIdListFromDataLocker(targetRawData, 'api', 'wbraid', googleAdsEnv.conversionNameMarrish)
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionNameMarrish)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionNameMarrish)

        // 実行ログ保存
        const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'marrish', 'gclid')
        const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'marrish', 'wbraid')
        console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }


}

// 指定した期間のwbraidのみをGoogle広告にアップロードする
export const uploadConversionsForMarrishSpecificRecovery = async () => {

    const projectName = `出会いサーチ × marrish: SpecificRecovery`

    // 対象期間を取得
    const targetTerm = getCustomDateRangeFromString('2024-12-24', '2025-01-06')
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()

    try {
        // DataLockerからデータを取得
        // データをフィルタ
        const s3Repo = new S3RepositoryImpl()
        const targetAllKeys = await s3Repo.fetchAppsFlyerRawDataKeysWithJSTOffset(targetTerm)
        console.log(`Target Keys Length: ${targetAllKeys.length}`);        
        const targetRawData = await s3Repo.fetchAppsFlyerRawData(
            targetAllKeys,
            'deaispcom',
            'deai-sp.com',
            'install',
        )
        // データのサンプルを表示
        console.log(`DeaiSP Filtered Data Length: ${targetRawData.length}`);
        // if (targetRawData.length > 0) {
        //     const randomIndex = Math.floor(Math.random() * targetRawData.length);
        //     const sampleRow = targetRawData[randomIndex];
        //     console.log(`Sample Row at Random Index ${randomIndex}:`, sampleRow);
        // } else {
        //     console.log('No data available to display a sample row.');
        // }
        
        // gclid と wbrqid のリストを別々で作成する必要あり
        // Save to S3 for backup
        // アップロード処理が失敗する場合もあるのでこのタイミングでバックアップを取る
        // ローデータをGoogleオフラインコンバージョンにフォーマット（スプシ向け）に変換する
        // const backupGCLID = convertToClickIdListFromDataLocker(targetRawData, 'spreadsheet', 'gclid', googleAdsEnv.conversionNameMarrish)
        // const backupNameGCLID = await s3Repo.saveConversionsList(backupGCLID, targetTerm, 'marrish', 'gclid')
        // console.log('GCLID Rows Length:', backupGCLID.length);        
        // console.log(`Backup File Name >> ${backupNameGCLID}`);
        const backupWBRAID = convertToClickIdListFromDataLocker(targetRawData, 'spreadsheet', 'wbraid', googleAdsEnv.conversionNameMarrish)
        // const backupNameWBRAID = await s3Repo.saveConversionsList(backupWBRAID, targetTerm, 'marrish', 'wbraid')
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        // console.log(`Backup File Name >> ${backupNameWBRAID}`);
        console.log('WBRAID Rows:', backupWBRAID);
        
        // return

        // API用を作成
        // const gclidForApi = convertToClickIdListFromDataLocker(targetRawData, 'api', 'gclid', googleAdsEnv.conversionNameMarrish)
        const wbraidForApi = convertToClickIdListFromDataLocker(targetRawData, 'api', 'wbraid', googleAdsEnv.conversionNameMarrish)
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        // const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionNameMarrish)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionNameMarrish)

        // // 実行ログ保存
        // const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'marrish', 'gclid')
        // const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'marrish', 'wbraid')
        // console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        // console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        // await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }


}


// marrish Events
export const uploadConversionsForMarrishEvents = async () => {

    const projectName = `出会いサーチ × marrish Event Conversion`

    // 対象期間を取得
    const targetTerm = recommendedConversionsTermDate()
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()

    try {
        // DataLockerからデータを取得
        // データをフィルタ
        const s3Repo = new S3RepositoryImpl()
        const targetAllKeys = await s3Repo.fetchAppsFlyerRawDataKeysWithJSTOffsetEvents(targetTerm)
        console.log(`Target Keys Length: ${targetAllKeys.length}`);        

        const targetRawDataMale = await s3Repo.fetchAppsFlyerRawData(
            targetAllKeys,
            'deaispcom',
            'deai-sp.com',
            'male_registration',
        )
        const targetRawDataFemale = await s3Repo.fetchAppsFlyerRawData(
            targetAllKeys,
            'deaispcom',
            'deai-sp.com',
            'female_registration',
        )
        // データを結合
        const targetRawDataBeforeDeduplication = [...targetRawDataMale, ...targetRawDataFemale]

        // *************
        // *************
        // 重複データの分析とログ出力
        const duplicationAnalysis = analyzeAndLogDuplication(targetRawDataBeforeDeduplication, "marrish イベントデータ重複分析");        
        // フィルタを適用する場合は以下をコメントアウト解除
        const targetRawData = duplicationAnalysis.deduplicated;
        // *************
        // *************
        // return


        // データのサンプルを表示
        console.log(`Deaisp Filtered Data Length: ${targetRawData.length}`);
        if (targetRawData.length > 0) {
            const randomIndex = Math.floor(Math.random() * targetRawData.length);
            const sampleRow = targetRawData[randomIndex];
            console.log(`Sample Row at Random Index ${randomIndex}:`, sampleRow);
        } else {
            console.log('No data available to display a sample row.');
        }
        
        // 動的Value対応
        // gclid と wbrqid のリストを別々で作成する必要あり
        // Save to S3 for backup
        // アップロード処理が失敗する場合もあるのでこのタイミングでバックアップを取る
        // ローデータをGoogleオフラインコンバージョンにフォーマット（スプシ向け）に変換する
        const backupGCLID = convertToClickIdListDynamicValueFromDataLocker(targetRawData, 'spreadsheet', 'gclid', googleAdsEnv.conversionNameMarrish)
        const backupNameGCLID = await s3Repo.saveConversionsList(backupGCLID, targetTerm, 'marrish', 'gclid', 'event')
        console.log('GCLID Rows Length:', backupGCLID.length);        
        console.log(`Backup File Name >> ${backupNameGCLID}`);
        const backupWBRAID = convertToClickIdListDynamicValueFromDataLocker(targetRawData, 'spreadsheet', 'wbraid', googleAdsEnv.conversionNameMarrish)
        const backupNameWBRAID = await s3Repo.saveConversionsList(backupWBRAID, targetTerm, 'marrish', 'wbraid', 'event')
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        console.log(`Backup File Name >> ${backupNameWBRAID}`);

        // API用を作成
        const gclidForApi = convertToClickIdListDynamicValueFromDataLocker(targetRawData, 'api', 'gclid', googleAdsEnv.conversionNameMarrish)
        const wbraidForApi = convertToClickIdListDynamicValueFromDataLocker(targetRawData, 'api', 'wbraid', googleAdsEnv.conversionNameMarrish)
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionNameMarrish)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionNameMarrish)

        // 実行ログ保存
        const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'marrish', 'gclid', 'event')
        const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'marrish', 'wbraid', 'event')
        console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }


}
// 指定した期間のデータをアップロード
export const uploadConversionsForMarrishEventsSpecificRecovery = async () => {

    const projectName = `出会いサーチ × marrish Event Conversion Specific Recovery`

    // 対象期間を取得
    const targetTerm = getCustomDateRangeFromString('2025-07-01', '2025-07-02')
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()

    try {
        // DataLockerからデータを取得
        // データをフィルタ
        const s3Repo = new S3RepositoryImpl()
        const targetAllKeys = await s3Repo.fetchAppsFlyerRawDataKeysWithJSTOffsetEvents(targetTerm)
        console.log(`Target Keys Length: ${targetAllKeys.length}`);        

        const targetRawDataMale = await s3Repo.fetchAppsFlyerRawData(
            targetAllKeys,
            'deaispcom',
            'deai-sp.com',
            'male_registration',
        )
        const targetRawDataFemale = await s3Repo.fetchAppsFlyerRawData(
            targetAllKeys,
            'deaispcom',
            'deai-sp.com',
            'female_registration',
        )
        // データを結合
        const targetRawDataBeforeDeduplication = [...targetRawDataMale, ...targetRawDataFemale]

        // *************
        // *************
        // 重複データの分析とログ出力
        const duplicationAnalysis = analyzeAndLogDuplication(targetRawDataBeforeDeduplication, "marrish イベントデータ重複分析");        
        // フィルタを適用する場合は以下をコメントアウト解除
        const targetRawData = duplicationAnalysis.deduplicated;
        // *************
        // *************
        // return



        // データのサンプルを表示
        console.log(`Deaisp Filtered Data Length: ${targetRawData.length}`);
        if (targetRawData.length > 0) {
            const randomIndex = Math.floor(Math.random() * targetRawData.length);
            const sampleRow = targetRawData[randomIndex];
            console.log(`Sample Row at Random Index ${randomIndex}:`, sampleRow);
        } else {
            console.log('No data available to display a sample row.');
        }
        
        // 動的Value対応
        // gclid と wbrqid のリストを別々で作成する必要あり
        // Save to S3 for backup
        // アップロード処理が失敗する場合もあるのでこのタイミングでバックアップを取る
        // ローデータをGoogleオフラインコンバージョンにフォーマット（スプシ向け）に変換する
        const backupGCLID = convertToClickIdListDynamicValueFromDataLocker(targetRawData, 'spreadsheet', 'gclid', googleAdsEnv.conversionNameMarrish)
        const backupNameGCLID = await s3Repo.saveConversionsList(backupGCLID, targetTerm, 'marrish', 'gclid', 'event')
        console.log('GCLID Rows Length:', backupGCLID.length);        
        console.log(`Backup File Name >> ${backupNameGCLID}`);
        const backupWBRAID = convertToClickIdListDynamicValueFromDataLocker(targetRawData, 'spreadsheet', 'wbraid', googleAdsEnv.conversionNameMarrish)
        const backupNameWBRAID = await s3Repo.saveConversionsList(backupWBRAID, targetTerm, 'marrish', 'wbraid', 'event')
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        console.log(`Backup File Name >> ${backupNameWBRAID}`);

        // API用を作成
        const gclidForApi = convertToClickIdListDynamicValueFromDataLocker(targetRawData, 'api', 'gclid', googleAdsEnv.conversionNameMarrish)
        const wbraidForApi = convertToClickIdListDynamicValueFromDataLocker(targetRawData, 'api', 'wbraid', googleAdsEnv.conversionNameMarrish)
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionNameMarrish)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionNameMarrish)

        // 実行ログ保存
        const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'marrish', 'gclid', 'event')
        const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'marrish', 'wbraid', 'event')
        console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }


}


// ***************
// ***************
// ange
export const uploadConversionsForAnge = async () => {

    const projectName = `出会いサーチ × Ange`

    // 対象期間を取得
    const targetTerm = recommendedConversionsTermDate()
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()

    try {
        // Adjust Rawdata on S3からデータを取得
        // データをフィルタ
        const s3Repo = new S3RepositoryImpl()
        const targetAllKeys = await s3Repo.fetchAdjustRawDataKeysWithJSTOffset(
            targetTerm,
            [adjustEnv.appIdIOS, adjustEnv.appIdAndroid]
        )
        console.log(`Target Keys Length: ${targetAllKeys.length}`);        
        const targetRawData = await s3Repo.fetchAdjustRawData(
            targetAllKeys,
            '出会いサーチ',
            'deai-sp.com',
            'install',
        )
        // データのサンプルを表示
        console.log(`DeaiSP × Ange Filtered Data Length: ${targetRawData.length}`);
        if (targetRawData.length > 0) {
            const randomIndex = Math.floor(Math.random() * targetRawData.length);
            const sampleRow = targetRawData[randomIndex];
            console.log(`Sample Row at Random Index ${randomIndex}:`, sampleRow);
        } else {
            console.log('No data available to display a sample row.');
        }
        
        // gclid と wbrqid のリストを別々で作成する必要あり
        // Save to S3 for backup
        // アップロード処理が失敗する場合もあるのでこのタイミングでバックアップを取る
        // ローデータをGoogleオフラインコンバージョンにフォーマット（スプシ向け）に変換する
        const backupGCLID = convertToClickIdListFromAdjustRawData(targetRawData, 'spreadsheet', 'gclid', googleAdsEnv.conversionName)
        const backupNameGCLID = await s3Repo.saveConversionsList(backupGCLID, targetTerm, 'ange', 'gclid')
        console.log('GCLID Rows Length:', backupGCLID.length);        
        console.log(`Backup File Name >> ${backupNameGCLID}`);
        const backupWBRAID = convertToClickIdListFromAdjustRawData(targetRawData, 'spreadsheet', 'wbraid', googleAdsEnv.conversionName)
        const backupNameWBRAID = await s3Repo.saveConversionsList(backupWBRAID, targetTerm, 'ange', 'wbraid')
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        console.log(`Backup File Name >> ${backupNameWBRAID}`);

        // API用を作成
        const gclidForApi = convertToClickIdListFromAdjustRawData(targetRawData, 'api', 'gclid', googleAdsEnv.conversionName)
        const wbraidForApi = convertToClickIdListFromAdjustRawData(targetRawData, 'api', 'wbraid', googleAdsEnv.conversionName)
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionName)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionName)

        // 実行ログ保存
        const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'ange', 'gclid')
        const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'ange', 'wbraid')
        console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }


}

export const uploadConversionsForAngeSpecificRecovery = async () => {

    const projectName = `出会いサーチ × Ange`

    // 対象期間を取得
    const targetTerm = getCustomDateRangeFromString('2024-12-24', '2025-01-14')
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()

    try {
        // Adjust Rawdata on S3からデータを取得
        // データをフィルタ
        const s3Repo = new S3RepositoryImpl()
        const targetAllKeys = await s3Repo.fetchAdjustRawDataKeysWithJSTOffset(
            targetTerm,
            [adjustEnv.appIdIOS, adjustEnv.appIdAndroid]
        )
        console.log(`Target Keys Length: ${targetAllKeys.length}`);   
        const targetRawData = await s3Repo.fetchAdjustRawData(
            targetAllKeys,
            '出会いサーチ',
            'deai-sp.com',
            'install',
        )
        // データのサンプルを表示
        console.log(`DeaiSP × Ange Filtered Data Length: ${targetRawData.length}`);
        
        // gclid と wbrqid のリストを別々で作成する必要あり
        // const backupGCLID = convertToClickIdListFromAdjustRawData(targetRawData, 'spreadsheet', 'gclid', googleAdsEnv.conversionName)        
        // console.log('GCLID Rows Length:', backupGCLID.length);        
        const backupWBRAID = convertToClickIdListFromAdjustRawData(targetRawData, 'spreadsheet', 'wbraid', googleAdsEnv.conversionName)
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        console.log('WBRAID Rows:', backupWBRAID);

        // API用を作成
        // const gclidForApi = convertToClickIdListFromAdjustRawData(targetRawData, 'api', 'gclid', googleAdsEnv.conversionName)
        const wbraidForApi = convertToClickIdListFromAdjustRawData(targetRawData, 'api', 'wbraid', googleAdsEnv.conversionName)
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        // const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionName)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionName)

        // // 実行ログ保存
        // const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'ange', 'gclid')
        // const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'ange', 'wbraid')
        // console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        // console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        // await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }


}

// ange events
export const uploadConversionsForAngeEvents = async () => {

    const projectName = `出会いサーチ × Ange Events`
    console.log(`Project Name: ${projectName}`);

    // 対象期間を取得
    const targetTerm = recommendedConversionsTermDate()
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()

    try {
        // Adjust Rawdata on S3からデータを取得
        // データをフィルタ
        const s3Repo = new S3RepositoryImpl()
        const targetAllKeys = await s3Repo.fetchAdjustRawDataKeysWithJSTOffset(
            targetTerm,
            [adjustEnv.appIdIOS, adjustEnv.appIdAndroid]
        )
        console.log(`Target Keys Length: ${targetAllKeys.length}`);        
        const targetRawData = await s3Repo.fetchAdjustRawData(
            targetAllKeys,
            '出会いサーチ',
            'deai-sp.com',
            'registration',
        )
        // データのサンプルを表示
        console.log(`DeaiSP × Ange Filtered Data Length: ${targetRawData.length}`);
        if (targetRawData.length > 0) {
            const randomIndex = Math.floor(Math.random() * targetRawData.length);
            const sampleRow = targetRawData[randomIndex];
            console.log(`Sample Row at Random Index ${randomIndex}:`, sampleRow);
        } else {
            console.log('No data available to display a sample row.');
        }
        
        // gclid と wbrqid のリストを別々で作成する必要あり
        // Save to S3 for backup
        // アップロード処理が失敗する場合もあるのでこのタイミングでバックアップを取る
        // ローデータをGoogleオフラインコンバージョンにフォーマット（スプシ向け）に変換する
        const backupGCLID = convertToClickIdListDynamicValueFromAdjustRawData(targetRawData, 'spreadsheet', 'gclid', googleAdsEnv.conversionName)
        const backupNameGCLID = await s3Repo.saveConversionsList(backupGCLID, targetTerm, 'ange', 'gclid', 'event')
        console.log('GCLID Rows Length:', backupGCLID.length);        
        console.log(`Backup File Name >> ${backupNameGCLID}`);
        const backupWBRAID = convertToClickIdListDynamicValueFromAdjustRawData(targetRawData, 'spreadsheet', 'wbraid', googleAdsEnv.conversionName)
        const backupNameWBRAID = await s3Repo.saveConversionsList(backupWBRAID, targetTerm, 'ange', 'wbraid', 'event')
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        console.log(`Backup File Name >> ${backupNameWBRAID}`);

        // API用を作成
        const gclidForApi = convertToClickIdListDynamicValueFromAdjustRawData(targetRawData, 'api', 'gclid', googleAdsEnv.conversionName)
        const wbraidForApi = convertToClickIdListDynamicValueFromAdjustRawData(targetRawData, 'api', 'wbraid', googleAdsEnv.conversionName)
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionName)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionName)

        // 実行ログ保存
        const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'ange', 'gclid', 'event')
        const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'ange', 'wbraid', 'event')
        console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }


}


// ***************
// ***************
// AccessTrade
export const uploadConversionsForAccessTrade = async () => {

    const projectName = `出会いサーチ × AccessTrade`

    // 対象期間を取得
    const targetTerm = recommendedConversionsTermDate()
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()


    try {
        // m-con.netからCSVデータを取得
        const mConRepo = new MConRepositoryImpl()
        // const mConClientId: MCon.ClientIdTypes = 'test_client' // テスト用クライアントID        
        const mConClientId: MCon.ClientIdTypes = 'acctra' // アクトレ用クライアントID
        const cvList = await mConRepo.fetchConversionList(mConClientId, targetTerm)

        // データのサンプルを表示
        console.log(`DeaiSP × AccessTrade Data Length: ${cvList.length}`);
        if (cvList.length > 0) {
            const randomIndex = Math.floor(Math.random() * cvList.length);
            const sampleRow = cvList[randomIndex];
            console.log(`Sample Row at Random Index ${randomIndex}:`, sampleRow);
        } else {
            console.log('No data available to display a sample row.');
        }
        
        // gclid と wbrqid のリストを別々で作成する必要あり
        // Save to S3 for backup
        const s3Repo = new S3RepositoryImpl()
        // アップロード処理が失敗する場合もあるのでこのタイミングでバックアップを取る
        // ローデータをGoogleオフラインコンバージョンにフォーマット（スプシ向け）に変換する
        const backupGCLID = convertToClickIdListFromMConCVList(cvList, 'spreadsheet', 'gclid', googleAdsEnv.conversionName)
        const backupNameGCLID = await s3Repo.saveConversionsList(backupGCLID, targetTerm, 'acctra', 'gclid')
        console.log('GCLID Rows Length:', backupGCLID.length);        
        console.log(`Backup File Name >> ${backupNameGCLID}`);
        const backupWBRAID = convertToClickIdListFromMConCVList(cvList, 'spreadsheet', 'wbraid', googleAdsEnv.conversionName)
        const backupNameWBRAID = await s3Repo.saveConversionsList(backupWBRAID, targetTerm, 'acctra', 'wbraid')
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        console.log(`Backup File Name >> ${backupNameWBRAID}`);

        // API用を作成
        const gclidForApi = convertToClickIdListFromMConCVList(cvList, 'api', 'gclid', googleAdsEnv.conversionName)
        const wbraidForApi = convertToClickIdListFromMConCVList(cvList, 'api', 'wbraid', googleAdsEnv.conversionName)
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionName)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionName)

        // 実行ログ保存
        const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'acctra', 'gclid')
        const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'acctra', 'wbraid')
        console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }




}

export const uploadConversionsForAccessTradeSpecificRecovery = async () => {

    const projectName = `出会いサーチ × AccessTrade Specific Recovery`

    // m-con.netから静的に出力したデータを使用するのでここでの期間設定は適用されない
    const targetTerm = getCustomDateRangeFromString('2024-12-24', '2025-01-19')
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()

    try {
        // m-con.netから静的に出力したデータを使用
        const mConRepo = new MConRepositoryImpl()
        const cvList = mConRepo.loadStaticCVList('accesstrade')

        // データのサンプルを表示
        console.log(`DeaiSP × AccessTrade Data Length: ${cvList.length}`);
        if (cvList.length > 0) {
            const randomIndex = Math.floor(Math.random() * cvList.length);
            const sampleRow = cvList[randomIndex];
            console.log(`Sample Row at Random Index ${randomIndex}:`, sampleRow);
        } else {
            console.log('No data available to display a sample row.');
        }
        
        // gclid と wbrqid のリストを別々で作成する必要あり
        // Save to S3 for backup
        const s3Repo = new S3RepositoryImpl()
        // アップロード処理が失敗する場合もあるのでこのタイミングでバックアップを取る
        // ローデータをGoogleオフラインコンバージョンにフォーマット（スプシ向け）に変換する
        // const backupGCLID = convertToClickIdListFromMConCVList(cvList, 'spreadsheet', 'gclid', googleAdsEnv.conversionName)
        // const backupNameGCLID = await s3Repo.saveConversionsList(backupGCLID, targetTerm, 'acctra', 'gclid')
        // console.log('GCLID Rows Length:', backupGCLID.length);        
        // console.log(`Backup File Name >> ${backupNameGCLID}`);
        const backupWBRAID = convertToClickIdListFromMConCVListByTimestamp(cvList, 'spreadsheet', 'wbraid', googleAdsEnv.conversionName)
        console.log(`Target Conversion Name: ${googleAdsEnv.conversionName}`);        
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        console.log('WBRAID Rows:', backupWBRAID);

        // API用を作成
        // const gclidForApi = convertToClickIdListFromMConCVList(cvList, 'api', 'gclid', googleAdsEnv.conversionName)
        const wbraidForApi = convertToClickIdListFromMConCVListByTimestamp(cvList, 'api', 'wbraid', googleAdsEnv.conversionName)
        console.log('WBRAID Rows:', wbraidForApi);
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        // const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionName)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionName)

        // // 実行ログ保存
        // const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'acctra', 'gclid')
        // const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'acctra', 'wbraid')
        // console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        // console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        // await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }




}


// ***************
// ***************
// PCMAX
export const uploadConversionsForPCMAX = async () => {

    const projectName = `出会いサーチ × PCMAX`

    // 対象期間を取得
    const targetTerm = recommendedConversionsTermDate()
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()


    try {
        // m-con.netからCSVデータを取得
        const mConRepo = new MConRepositoryImpl()
        const mConClientId: MCon.ClientIdTypes = mConEnv.clientId as MCon.ClientIdTypes
        const cvList = await mConRepo.fetchConversionList(mConClientId, targetTerm)

        // データのサンプルを表示
        console.log(`DeaiSP × PCMAX Data Length: ${cvList.length}`);
        if (cvList.length > 0) {
            const randomIndex = Math.floor(Math.random() * cvList.length);
            const sampleRow = cvList[randomIndex];
            console.log(`Sample Row at Random Index ${randomIndex}:`, sampleRow);
        } else {
            console.log('No data available to display a sample row.');
        }
        
        // gclid と wbrqid のリストを別々で作成する必要あり
        // Save to S3 for backup
        const s3Repo = new S3RepositoryImpl()
        // アップロード処理が失敗する場合もあるのでこのタイミングでバックアップを取る
        // ローデータをGoogleオフラインコンバージョンにフォーマット（スプシ向け）に変換する
        const backupGCLID = convertToClickIdListFromMConCVList(cvList, 'spreadsheet', 'gclid', googleAdsEnv.conversionName)
        const backupNameGCLID = await s3Repo.saveConversionsList(backupGCLID, targetTerm, 'pcmax', 'gclid')
        console.log('GCLID Rows Length:', backupGCLID.length);        
        console.log(`Backup File Name >> ${backupNameGCLID}`);
        const backupWBRAID = convertToClickIdListFromMConCVList(cvList, 'spreadsheet', 'wbraid', googleAdsEnv.conversionName)
        const backupNameWBRAID = await s3Repo.saveConversionsList(backupWBRAID, targetTerm, 'pcmax', 'wbraid')
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        console.log(`Backup File Name >> ${backupNameWBRAID}`);

        // API用を作成
        const gclidForApi = convertToClickIdListFromMConCVList(cvList, 'api', 'gclid', googleAdsEnv.conversionName)
        const wbraidForApi = convertToClickIdListFromMConCVList(cvList, 'api', 'wbraid', googleAdsEnv.conversionName)
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionName)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionName)

        // 実行ログ保存
        const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'pcmax', 'gclid')
        const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'pcmax', 'wbraid')
        console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }




}

export const uploadConversionsForPcmaxSpecificRecovery = async () => {

    const projectName = `出会いサーチ × PCMAX Specific Recovery`

    // m-con.netから静的に出力したデータを使用するのでここでの期間設定は適用されない
    const targetTerm = getCustomDateRangeFromString('2024-12-24', '2025-01-21')
    console.log(`Target Term: ${targetTerm.from} ~ ${targetTerm.to}`);
    
    const notificationRepo = new NotificationRepositoryImpl()

    try {
        // m-con.netから静的に出力したデータを使用
        const mConRepo = new MConRepositoryImpl()
        const cvList = mConRepo.loadStaticCVList('pcmax')

        // データのサンプルを表示
        console.log(`DeaiSP × PCMAX Data Length: ${cvList.length}`);
        if (cvList.length > 0) {
            const randomIndex = Math.floor(Math.random() * cvList.length);
            const sampleRow = cvList[randomIndex];
            console.log(`Sample Row at Random Index ${randomIndex}:`, sampleRow);
        } else {
            console.log('No data available to display a sample row.');
        }
        
        // gclid と wbrqid のリストを別々で作成する必要あり
        // Save to S3 for backup
        const s3Repo = new S3RepositoryImpl()
        // アップロード処理が失敗する場合もあるのでこのタイミングでバックアップを取る
        // ローデータをGoogleオフラインコンバージョンにフォーマット（スプシ向け）に変換する
        // const backupGCLID = convertToClickIdListFromMConCVList(cvList, 'spreadsheet', 'gclid', googleAdsEnv.conversionName)
        // const backupNameGCLID = await s3Repo.saveConversionsList(backupGCLID, targetTerm, 'acctra', 'gclid')
        // console.log('GCLID Rows Length:', backupGCLID.length);        
        // console.log(`Backup File Name >> ${backupNameGCLID}`);
        const backupWBRAID = convertToClickIdListFromMConCVListByTimestamp(cvList, 'spreadsheet', 'wbraid', googleAdsEnv.conversionName)
        console.log(`Target Conversion Name: ${googleAdsEnv.conversionName}`);        
        console.log('WBRAID Rows Length:', backupWBRAID.length);
        console.log('WBRAID Rows:', backupWBRAID);

        // API用を作成
        // const gclidForApi = convertToClickIdListFromMConCVList(cvList, 'api', 'gclid', googleAdsEnv.conversionName)
        const wbraidForApi = convertToClickIdListFromMConCVListByTimestamp(cvList, 'api', 'wbraid', googleAdsEnv.conversionName)
        console.log('WBRAID Rows:', wbraidForApi);
        // Google広告にアップロード
        const googleAdsApiRepo = await GoogleAdsRepositoryImpl.createInstance()
        // const resultsForGCLID = await googleAdsApiRepo.uploadConversions(gclidForApi, 'gclid', googleAdsEnv.conversionName)
        const resultsForWBRAID = await googleAdsApiRepo.uploadConversions(wbraidForApi, 'wbraid', googleAdsEnv.conversionName)

        // // 実行ログ保存
        // const logNameGCLID = await s3Repo.saveErrorLogList(resultsForGCLID.flattenedErrors, targetTerm, 'acctra', 'gclid')
        // const logNameWBRAID = await s3Repo.saveErrorLogList(resultsForWBRAID.flattenedErrors, targetTerm, 'acctra', 'wbraid')
        // console.log(`GCLID Log File Name >> ${logNameGCLID}`);
        // console.log(`WBRAID Log File Name >> ${logNameWBRAID}`);

        // 結果を通知
        // Notify to Slack
        const notifyResultToSlack = async (
            uploadingResult: GoogleAdsAPITypes.ConversionsUploadingResults,
            clickIdType: 'gclid' | 'wbraid' | 'unknown'
        ) => {
            const result = uploadingResult.result === 'success' ? true : false
            await notificationRepo.notifyToSlack(result, uploadingResult.count, targetTerm, clickIdType, projectName)
        }

        // await notifyResultToSlack(resultsForGCLID, 'gclid')
        await notifyResultToSlack(resultsForWBRAID, 'wbraid')
    } catch (error) {
        console.error('An error occurred during the conversion upload process:', error)
        await notificationRepo.notifyToSlack(
            false,
            0,
            targetTerm,
            'unknown',
            projectName,
        )

    }




}


// ***************
// ***************
// 重複データの確認と除去処理
// ***************
interface DuplicationAnalysisResult {
    original: AppsFlyerRawDataForDataLocker.Row[];
    deduplicated: AppsFlyerRawDataForDataLocker.Row[];
    duplicateCount: number;
    duplicateRate: number;
    duplicatedAfIds: Array<[string, number]>;
    sameEventTimeDuplicates: Array<[string, number]>; // event_timeが同じ重複
    differentEventTimeDuplicates: Array<[string, number]>; // event_timeが異なる重複
}

/**
 * AppsFlyerの生データから重複レコードを分析・除去する関数
 * 
 * 【処理仕様】
 * - 重複判定基準: appsflyer_id が同じレコードを重複と見なす
 * - 保持ルール: 同じ appsflyer_id を持つレコードのうち、event_time が最も古いものを保持
 * - event_time パース: 'YYYY-MM-DD HH:mm:ss' 形式を ISO 8601 形式 'YYYY-MM-DDTHH:mm:ssZ' に変換
 * - 同一時刻の処理: event_time が完全に同じ場合は、配列の先頭に近い方（先に処理された方）を保持
 * - エラーハンドリング: event_time のパースに失敗した場合はエラーログを出力し、そのレコードをスキップ
 * 
 * 【出力する統計情報】
 * - 元データ件数
 * - 重複除去後データ件数  
 * - 重複データ件数（除去された件数）
 * - 重複率（パーセント）
 * - 重複した appsflyer_id の数
 * - event_timeが同じ重複件数（想定している重複）
 * - event_timeが異なる重複件数（異なるイベントの重複）
 * - それぞれの重複例と上位3件
 * 
 * @param rows 分析対象のAppsFlyerの生データ配列
 * @param logPrefix ログ出力時のプレフィックス文字列
 * @returns 元データ、重複除去後データ、統計情報を含むオブジェクト
 */
const analyzeAndLogDuplication = (
    rows: AppsFlyerRawDataForDataLocker.Row[],
    logPrefix: string = "データ重複分析"
): DuplicationAnalysisResult => {
    console.log(`=== ${logPrefix} ===`);
    
    // 重複除去処理
    const keepEarliestAfId = (data: AppsFlyerRawDataForDataLocker.Row[]): AppsFlyerRawDataForDataLocker.Row[] => {
        const afIdToRow = new Map<string, AppsFlyerRawDataForDataLocker.Row>();
        
        // ヘルパー関数で日時パースを一元化
        const parseEventTime = (timeStr: string): Date => {
            // 入力検証を追加
            if (!timeStr || typeof timeStr !== 'string') {
                throw new Error(`Invalid event_time: ${timeStr}`);
            }
            return new Date(timeStr.replace(' ', 'T') + 'Z');
        };
      
        for (const row of data) {
            const afId = row.appsflyer_id;
            const existing = afIdToRow.get(afId);
            
            try {
                const eventTime = parseEventTime(row.event_time);
                
                if (!existing) {
                    afIdToRow.set(afId, row);
                } else {
                    const existingTime = parseEventTime(existing.event_time);
                    if (eventTime < existingTime) {
                        afIdToRow.set(afId, row);
                    }
                }
            } catch (error) {
                console.error(`Failed to parse event_time for afId ${afId}:`, error);
                // エラーハンドリング方針に応じて処理
            }
        }      
        return Array.from(afIdToRow.values());
    };


    // 統計情報の計算
    const deduplicatedData = keepEarliestAfId(rows);
    const duplicateCount = rows.length - deduplicatedData.length;
    const duplicateRate = (duplicateCount / rows.length) * 100;

    // appsflyer_idの重複状況分析
    const afIdCounts = new Map<string, number>();
    rows.forEach(row => {
        const count = afIdCounts.get(row.appsflyer_id) || 0;
        afIdCounts.set(row.appsflyer_id, count + 1);
    });
    const duplicatedAfIds = Array.from(afIdCounts.entries()).filter(([_, count]) => count > 1);

    // event_timeが同じ重複と異なる重複を分類
    const sameEventTimeDuplicates: Array<[string, number]> = [];
    const differentEventTimeDuplicates: Array<[string, number]> = [];

    duplicatedAfIds.forEach(([afId, count]) => {
        // 同じappsflyer_idのレコードを取得
        const sameAfIdRows = rows.filter(row => row.appsflyer_id === afId);
        
        // event_timeの重複状況を分析
        const eventTimeCounts = new Map<string, number>();
        sameAfIdRows.forEach(row => {
            const eventTime = row.event_time;
            const timeCount = eventTimeCounts.get(eventTime) || 0;
            eventTimeCounts.set(eventTime, timeCount + 1);
        });
        
        // event_timeが同じものが2つ以上あるかチェック
        const hasSameEventTime = Array.from(eventTimeCounts.values()).some(timeCount => timeCount > 1);
        
        if (hasSameEventTime) {
            sameEventTimeDuplicates.push([afId, count]);
        } else {
            differentEventTimeDuplicates.push([afId, count]);
        }
    });

    // ログ出力
    console.log(`元データ件数: ${rows.length}`);
    console.log(`重複除去後データ件数: ${deduplicatedData.length}`);
    console.log(`重複データ件数: ${duplicateCount}`);
    console.log(`重複率: ${duplicateRate.toFixed(2)}%`);
    console.log(`重複したappsflyer_idの数: ${duplicatedAfIds.length}`);
    
    // event_time別の重複統計
    console.log(`--- event_time分析 ---`);
    console.log(`event_timeが同じ重複: ${sameEventTimeDuplicates.length}件`);
    console.log(`event_timeが異なる重複: ${differentEventTimeDuplicates.length}件`);

    if (sameEventTimeDuplicates.length > 0) {
        console.log(`event_time同一重複例: appsflyer_id=${sameEventTimeDuplicates[0][0]}, 重複回数=${sameEventTimeDuplicates[0][1]}`);
        const topSameTimeDuplicates = sameEventTimeDuplicates
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);
        console.log('event_time同一重複上位3件:', topSameTimeDuplicates);
    }

    if (differentEventTimeDuplicates.length > 0) {
        console.log(`event_time異なる重複例: appsflyer_id=${differentEventTimeDuplicates[0][0]}, 重複回数=${differentEventTimeDuplicates[0][1]}`);
        const topDifferentTimeDuplicates = differentEventTimeDuplicates
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);
        console.log('event_time異なる重複上位3件:', topDifferentTimeDuplicates);
    }
    
    console.log(`=== ${logPrefix} 完了 ===`);

    return {
        original: rows,
        deduplicated: deduplicatedData,
        duplicateCount,
        duplicateRate,
        duplicatedAfIds,
        sameEventTimeDuplicates,
        differentEventTimeDuplicates
    };
};