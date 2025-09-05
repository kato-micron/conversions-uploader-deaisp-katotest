// import { CustomerListPipeline } from '@logic/types/customerlist'
import { S3Driver, S3DriverImpl } from '@logic/aws/s3'
import { 
    AppsFlyerRawDataForDataLocker,
    AdjustRawData,
 } from "@logic/types/rawdata";
import { GoogleAdsOfflineConversion, GoogleClickId } from "@logic/types/gclid";
import { GoogleAdsAPITypes } from "@logic/types/googleads";
import { stringify } from 'csv-stringify/sync'
// import { generateCustomerListCSVHeader, makeDataSyncFilename, makeCustomerListBackupFilename } from '@logic/domain'
import {
    generateConversionsListCsvHeader,
    generateGoogleAdsAPIFlattenedErrorCsvHeader,
    makeConversionsListBackupFilename,
    makeGoogleAdsAPIFlattenedErrorFilename,
    AngeRegistrationEventName,
} from "@logic/helpers";
import { appEnv } from "@logic/env";

export interface S3Repository {
    fetchAppsFlyerRawDataKeysWithJSTOffset(terms: GoogleAdsOfflineConversion.TermTypes): Promise<string[]>
    fetchAppsFlyerRawData(
        objectKeys: string[],
        mediaSource: AppsFlyerRawDataForDataLocker.MediaSource,
        campaign: AppsFlyerRawDataForDataLocker.CampaignType,
        eventType: AppsFlyerRawDataForDataLocker.EventTypes,
    ): Promise<AppsFlyerRawDataForDataLocker.Row[]>
    fetchAdjustRawDataKeysWithJSTOffset(terms: GoogleAdsOfflineConversion.TermTypes, appIds: string[]): Promise<string[]>
    fetchAdjustRawData(
        objectKeys: string[],
        networkName: AdjustRawData.NetworkName,
        campaign: AdjustRawData.CampaignName,
        eventType: AdjustRawData.EventTypes,
    ): Promise<AdjustRawData.Row[]>
    saveConversionsList(
        rows: GoogleClickId.Row[],
        terms: GoogleAdsOfflineConversion.TermTypes,
        name: 'marrish' | 'ange' | 'acctra' | 'pcmax',
        clickIdType: 'gclid' | 'wbraid',
        conversionType: 'install' | 'event'
      ): Promise<string | null>
      saveErrorLogList(
        errorRows: GoogleAdsAPITypes.FlattenedError[],
        terms: GoogleAdsOfflineConversion.TermTypes,
        name: 'marrish' | 'ange' | 'acctra' | 'pcmax',
        clickIdType: 'gclid' | 'wbraid',
        conversionType: 'install' | 'event'
      ): Promise<string | null>
        
}

export class S3RepositoryImpl implements S3Repository {
    private s3Driver: S3Driver

    constructor(_s3Driver: S3Driver = new S3DriverImpl()) {
        this.s3Driver = _s3Driver
    }


    // private createDateList(from: Date, to: Date): Date[] {
    //     const dateList: Date[] = [];
    //     let currentDate = new Date(from);

    //     while (currentDate <= to) {
    //         dateList.push(new Date(currentDate));
    //         currentDate.setDate(currentDate.getDate() + 1);
    //     }

    //     return dateList;
    // }
    private createDateList(from: Date, to: Date): Date[] {
        const dateList: Date[] = [];
        let currentDate = new Date(from.setHours(0, 0, 0, 0)); // 時間をリセット
        const endDate = new Date(to.setHours(0, 0, 0, 0)); // 時間をリセット
        while (currentDate <= endDate) {
            dateList.push(new Date(currentDate));
            currentDate.setDate(currentDate.getDate() + 1);
        }
        return dateList;
    }

    private filterAppsFlyerRawDataRowsInstalls(rows: AppsFlyerRawDataForDataLocker.Row[], mediaSource: AppsFlyerRawDataForDataLocker.MediaSource, campaign: AppsFlyerRawDataForDataLocker.CampaignType, eventType: AppsFlyerRawDataForDataLocker.EventTypes | null = null ): AppsFlyerRawDataForDataLocker.Row[] {

        const isInstallEvent = (row: AppsFlyerRawDataForDataLocker.Row): boolean => {
            return row.event_name === 'install'
        }
        const isPurchaseEvent = (row: AppsFlyerRawDataForDataLocker.Row): boolean => {
            return row.event_name === 'af_subscribe'
        }
        const isRegistrationMaleEvent = (row: AppsFlyerRawDataForDataLocker.Row): boolean => {
            return row.event_name === 'male_registration'
        }
        const isRegistrationFemaleEvent = (row: AppsFlyerRawDataForDataLocker.Row): boolean => {
            return row.event_name === 'female_registration'
        }
        // Event filter
        const isExpectedEvent = (row: AppsFlyerRawDataForDataLocker.Row): boolean => {
            switch (eventType) {
                case 'purchase':
                    return isPurchaseEvent(row)
                case 'male_registration':
                    return isRegistrationMaleEvent(row)
                case 'female_registration':
                    return isRegistrationFemaleEvent(row)
                case 'install':
                    return isInstallEvent(row)
                case null:
                    return true
                default:
                    return false
            }
        }



        const isTargetedMediaSource = (row: AppsFlyerRawDataForDataLocker.Row, _mediaSource: AppsFlyerRawDataForDataLocker.MediaSource): boolean => {
            if(_mediaSource === 'all') {
                return true
            }
            return row.media_source === _mediaSource
        }
        const isTargetCampaign = (row: AppsFlyerRawDataForDataLocker.Row, _campaign: AppsFlyerRawDataForDataLocker.CampaignType): boolean => {
            if(_campaign === 'all') {
                return true
            }
            return row.campaign === _campaign
        }

        const results: AppsFlyerRawDataForDataLocker.Row[] = []
        rows.forEach(row => {
            if( isTargetedMediaSource(row, mediaSource) && isTargetCampaign(row, campaign) && isExpectedEvent(row) ){
                results.push(row)
            }
        })
        return results
    }

    private filterAdjustRawDataRowsInstalls = (rows: AdjustRawData.Row[], networkName: AdjustRawData.NetworkName, campaign: AdjustRawData.CampaignName): AdjustRawData.Row[] => {
        // リファラがある？
        // // for GCLID
        // const hasRef = (row: AdjustRawData.Row): boolean => {
        //   const ref = row['{click_referer}']
        //   if (ref && ref.length > 0) {
        //     return true
        //   }
        //   return false
        // }
        // labelにGCLIDがあるか？チェック
        const hasGCLID = (row: AdjustRawData.Row ): boolean => {
            const ref = row["{label}"]
            if( ref && ref.length > 0 ){
                return true
            }
            return false
        }

      
        // 出会いサーチ
        // deai-sp.com
        // google
        const isTargetMedia = (row: AdjustRawData.Row): boolean => {
          const name = row['{network_name}']
          const cpName = row['{campaign_name}']
          if (name === networkName && cpName === campaign) {
            return true
          }
          return false
        }
      
        // Event
        // Installはevent_name存在しない
        // 他に判別なさそう？？
        const isInstallEvent = (row: AdjustRawData.Row): boolean => {
          const eventName = row['{event_name}']
          // console.log(`Event Name is >> ${eventName}`);
          if (eventName.length === 0) {
            // console.log(`Event Name is 0 >> ${eventName} / GCLID >> ${row["{label}"]}`);
            return true
          }
          return false
        }
      
        // 必要なデータ選別
        const results: AdjustRawData.Row[] = []
        for (let idx = 0; idx < rows.length; idx++) {
          const row = rows[idx]
          if (isInstallEvent(row) && isTargetMedia(row) && hasGCLID(row)) {
            results.push(row)
          }
        }
        return results
      }
      
      private filterAdjustRawDataRowsRegistration = (rows: AdjustRawData.Row[], networkName: AdjustRawData.NetworkName, campaign: AdjustRawData.CampaignName): AdjustRawData.Row[] => {
        // labelにGCLIDがあるか？チェック
        const hasGCLID = (row: AdjustRawData.Row ): boolean => {
            const ref = row["{label}"]
            if( ref && ref.length > 0 ){
                return true
            }
            return false
        }

        // Ex.出会いサーチ
        // deai-sp.com
        // google
        const isTargetMedia = (row: AdjustRawData.Row): boolean => {
            const name = row['{network_name}']
            const cpName = row['{campaign_name}']
            if (name === networkName && cpName === campaign) {
            return true
            }
            return false
        }
        
        // Event name is 女性会員登録 or 男性会員登録
        // const isRegistrationEvent = (row: AdjustRawData.Row): boolean => {
        //     const eventName = row['{event_name}']
        //     if (eventName === '女性会員登録' || eventName === '男性会員登録') {
        //         return true
        //     }
        //     return false
        // }
        const isRegistrationEvent = (row: AdjustRawData.Row): boolean => {
            const eventName = row['{event_name}']
            if (eventName === AngeRegistrationEventName.registrationFemale || eventName === AngeRegistrationEventName.registrationMale) {
                return true
            }
            return false
        }
        
        // 必要なデータ選別
        const results: AdjustRawData.Row[] = []
        for (let idx = 0; idx < rows.length; idx++) {
            const row = rows[idx]
            if (isRegistrationEvent(row) && isTargetMedia(row) && hasGCLID(row)) {
                results.push(row)
            }
        }
        return results
    }



    async fetchAppsFlyerRawDataKeysWithJSTOffset(terms: GoogleAdsOfflineConversion.TermTypes): Promise<string[]> {
        // fromとtoが同じ日付の場合はfromのみを取得する
        if (terms.from.getTime() === terms.to.getTime()) {
            console.log(`Target Date: ${terms.from}`);            
            // return await this.s3Driver.fetchRawDataObjectKeysForDataLocker(terms.from)
            return await this.s3Driver.fetchRawDataObjectKeysForDataLockerWithJSTOffset(terms.from)
        }
        // fromからtoまでの日付のリストを作成
        const dateList = this.createDateList(terms.from, terms.to)
        // console.log(`Target Date List: ${dateList}`);
        // 日付のリストからObjectKeyを取得してconcatして結合する
        let keys: string[] = []
        for (const date of dateList) {
            console.log(`Target Date: ${date}`);            
            // const key = await this.s3Driver.fetchRawDataObjectKeysForDataLocker(date)
            const key = await this.s3Driver.fetchRawDataObjectKeysForDataLockerWithJSTOffset(date)
            keys = keys.concat(key)
        }
        return keys
    }

    async fetchAppsFlyerRawDataKeysWithJSTOffsetEvents(terms: GoogleAdsOfflineConversion.TermTypes): Promise<string[]> {
        // fromとtoが同じ日付の場合はfromのみを取得する
        if (terms.from.getTime() === terms.to.getTime()) {
            console.log(`Target Date: ${terms.from}`);            
            // return await this.s3Driver.fetchRawDataObjectKeysForDataLocker(terms.from)
            return await this.s3Driver.fetchRawDataObjectKeysForDataLockerWithJSTOffsetEvents(terms.from)
        }
        // fromからtoまでの日付のリストを作成
        const dateList = this.createDateList(terms.from, terms.to)
        // console.log(`Target Date List: ${dateList}`);
        // 日付のリストからObjectKeyを取得してconcatして結合する
        let keys: string[] = []
        for (const date of dateList) {
            console.log(`Target Date: ${date}`);            
            // const key = await this.s3Driver.fetchRawDataObjectKeysForDataLocker(date)
            const key = await this.s3Driver.fetchRawDataObjectKeysForDataLockerWithJSTOffsetEvents(date)
            keys = keys.concat(key)
        }
        return keys
    }



    async fetchAppsFlyerRawData(objectKeys: string[], mediaSource: AppsFlyerRawDataForDataLocker.MediaSource, campaign: AppsFlyerRawDataForDataLocker.CampaignType, eventType: AppsFlyerRawDataForDataLocker.EventTypes): Promise<AppsFlyerRawDataForDataLocker.Row[]> {
        let rows: AppsFlyerRawDataForDataLocker.Row[] = []
        for (const key of objectKeys) {
            try {
                const rawDataRows: AppsFlyerRawDataForDataLocker.Row[] = await this.s3Driver.fetchRawDataCSVFileForDataLocker(key)
                rows = rows.concat(
                    // フィルタリング処理
                    // this.filterAppsFlyerRawDataRows(rawDataRows, mediaSource)
                    this.filterAppsFlyerRawDataRowsInstalls(
                        rawDataRows,
                        mediaSource,
                        campaign,
                        eventType,
                    )
                )
            } catch (error) {
                console.log(`fetchAppsFlyerRawData Error: ${error}`);                
            }
        }
        return rows
        
    }

    async fetchAdjustRawDataKeysWithJSTOffset(terms: GoogleAdsOfflineConversion.TermTypes, appIds: string[]): Promise<string[]> {

        const objKeys: string[] = []
        // fromとtoが同じ日付の場合はfromのみを取得する
        if (terms.from.getTime() === terms.to.getTime()) {
            console.log(`Target Date: ${terms.from}`);            
            for (const appId of appIds) {
                const key = await this.s3Driver.fetchRawDataObjectKeysForAdjustWithJSTOffset(terms.from, appId)
                objKeys.push(...key)
            }
            return objKeys
        }

        // fromからtoまでの日付のリストを作成
        const dateList = this.createDateList(terms.from, terms.to)
        // console.log(`Target Date List: ${dateList}`);
        // 日付のリストからObjectKeyを取得してconcatして結合する
        // let keys: string[] = []
        for (const date of dateList) {
            console.log(`Target Date: ${date}`);
            for (const appId of appIds) {
                const key = await this.s3Driver.fetchRawDataObjectKeysForAdjustWithJSTOffset(date, appId)
                objKeys.push(...key)
            }
        }
        return objKeys        
    }

    async fetchAdjustRawData(objectKeys: string[], networkName: AdjustRawData.NetworkName, campaign: AdjustRawData.CampaignName, eventType: AdjustRawData.EventTypes): Promise<AdjustRawData.Row[]> {
        let rows: AdjustRawData.Row[] = []
        for (const key of objectKeys) {
            try {
                const rawDataRows: AdjustRawData.Row[] = await this.s3Driver.fetchRawDataCSVFileForAdjust(key)
                // rows = rows.concat(
                //     // フィルタリング処理
                //     this.filterAdjustRawDataRowsInstalls(
                //         rawDataRows,
                //         networkName,
                //         campaign
                //     )
                // )
                switch (eventType) {
                    case 'registration':
                        rows = rows.concat(this.filterAdjustRawDataRowsRegistration(rawDataRows, networkName, campaign))
                        break
                    case 'install':
                        rows = rows.concat(this.filterAdjustRawDataRowsInstalls(rawDataRows, networkName, campaign))
                        break
                    default:
                        rows = rows.concat(this.filterAdjustRawDataRowsInstalls(rawDataRows, networkName, campaign))
                        break
                }
            } catch (error) {
                console.log(`fetchAdjustRawData Error: ${error}`);                
            }
        }
        return rows
        
    }

    async saveConversionsList(
        rows: GoogleClickId.Row[],
        terms: GoogleAdsOfflineConversion.TermTypes,
        name: 'marrish' | 'ange' | 'acctra' | 'pcmax',
        clickIdType: 'gclid' | 'wbraid',
        conversionType: 'install' | 'event' = 'install',
    ): Promise<string | null> {
        // rowsをCSVに変換
        let csvString = ''
        if (rows.length > 0) {
        // ヘッダーのフィールド名「Google Click ID」はwbraidであっても変更しない
        // なぜ？： CSVからのリカバリー時にGoogleClickId.Row[]がそのまま使える＝既存の処理系が使える
        csvString = stringify(rows, {
            header: true,
            quoted: true,
            quoted_empty: true,
        })
        } else {
        // NOTE: ０件であっても動作ログとしてファイルを保存する
        // length === 0 の場合はヘッダーのみのCSVファイルを作成する
        // GoogleClickId.Rowのキー名を使ってCSVヘッダーを作成
        csvString = generateConversionsListCsvHeader()
        // console.log(`Empty CSV Header >> ${csvString}`)
        }

        // File Naming Format
        // - `yyyyMMdd-yyyyMMdd_ange_conversions_[ClickIdType].csv`
        // const filename = makeConversionsListBackupFilename(terms, name, clickIdType)
        const filename = makeConversionsListBackupFilename(terms, name, clickIdType, conversionType)


        try {
        // 保存
        // ex.'ange/dev'
        const folderPath = `${name}/${appEnv.stage}`
        await this.s3Driver.saveConversionsList(filename, folderPath, csvString)
        return filename
        } catch (error) {
        console.log(error)
        return null
        }
    }

    async saveErrorLogList(
        errorRows: GoogleAdsAPITypes.FlattenedError[],
        terms: GoogleAdsOfflineConversion.TermTypes,
        name: 'marrish' | 'ange' | 'acctra' | 'pcmax',
        clickIdType: 'gclid' | 'wbraid',
        conversionType: 'install' | 'event' = 'install'
    ): Promise<string | null> {
        // rowsをCSVに変換
        let csvString = ''
        if (errorRows.length > 0) {
        csvString = stringify(errorRows, {
            header: true,
            quoted: true,
            quoted_empty: true,
        })
        } else {
        // NOTE: ０件であっても動作ログとしてファイルを保存する
        // length === 0 の場合はヘッダーのみのCSVファイルを作成する
        csvString = generateGoogleAdsAPIFlattenedErrorCsvHeader()
        }

        // file naming format
        // `yyyyMMdd-yyyyMMdd_ange_conversions_[ClickIdType]_errors.csv`
        // const filename = makeGoogleAdsAPIFlattenedErrorFilename(terms, name, clickIdType)
        const filename = makeGoogleAdsAPIFlattenedErrorFilename(terms, name, clickIdType, conversionType)

        // 保存
        try {
        // ex.'ange/errors/dev'
        const folderPath = `${name}/errors/${appEnv.stage}`
        await this.s3Driver.saveErrorList(filename, folderPath, csvString)
        return filename
        } catch (error) {
        console.log(error)
        return null
        }
    }



}
