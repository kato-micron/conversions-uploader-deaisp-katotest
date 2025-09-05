import { AdjustRawData, AppsFlyerRawDataForDataLocker } from '@logic/types/rawdata'
import { GoogleClickId } from '@logic/types/gclid'
import { googleAdsEnv } from '@logic/env'
import { GoogleAdsOfflineConversion } from '@logic/types/gclid'
import { errors } from 'google-ads-api'
import { GoogleAdsAPITypes } from '@logic/types/googleads'


export enum AngeRegistrationEventName {
  registrationMale = '男性会員登録',
  registrationFemale = '女性会員登録'
}

export const recommendedConversionsTermDate = (): GoogleAdsOfflineConversion.TermTypes => {
    // 過去２日を重複させて指定する
    // https://support.google.com/google-ads/answer/7014069
    const getBeforeNdays = (beforeDay: number): Date => {
      const baseDay = new Date()
      baseDay.setDate(baseDay.getDate() - beforeDay)
      return baseDay
    }
    const yesterday = getBeforeNdays(1)
    const beforeYesterday = getBeforeNdays(2)
  
    return {
      from: beforeYesterday,
      to: yesterday,
    }
  }

// ex. `2024-12-24`から`2025-01-06`
export const getCustomDateRangeFromString = (startDateStr: string, endDateStr: string): GoogleAdsOfflineConversion.TermTypes => {
    const parseDate = (dateStr: string): Date => {
        const [year, month, day] = dateStr.split('-').map(Number)
        return new Date(year, month - 1, day) // 月は0から始まるため、1を引く
    }

    const startDate = parseDate(startDateStr)
    const endDate = parseDate(endDateStr)

    return {
        from: startDate,
        to: endDate,
    }
}  
  
// TODO: AppsFlyerように治す必要あり
// GCLID用の日付フォーマット
// AppsFlyerのフォーマットはそのまま使える
const formatDateStyleForGCLIDList = (dateStr: string, formatType: 'spreadsheet' | 'api'): string => {
  
    switch (formatType) {
      default:
      case 'spreadsheet':
        // return `${y}-${m}-${d} ${h}:${minutes}:${sec}+9:00`
        return `${dateStr}+0000`
      case 'api':
        // G Ads API だとちょっとフォーマットが違う。+0000 ではなく +00:00
        return `${dateStr}+00:00`
    }
  }

const formatDateStyleForGCLIDListForAdjust = (date: Date, formatType: 'spreadsheet' | 'api'): string => {
    // JST  「2012-08-14 13:00:00+0900」
    const y = date.getFullYear()
    const m = ('00' + (date.getMonth() + 1)).slice(-2)
    const d = ('00' + date.getDate()).slice(-2)
    const h = ('00' + date.getHours()).slice(-2)
    const minutes = ('00' + date.getMinutes()).slice(-2)
    const sec = ('00' + date.getSeconds()).slice(-2)
  
    switch (formatType) {
      default:
      case 'spreadsheet':
        // return `${y}-${m}-${d} ${h}:${minutes}:${sec}+9:00`
        return `${y}-${m}-${d} ${h}:${minutes}:${sec}+0000`
      case 'api':
        // G Ads API だとちょっとフォーマットが違う。+0000 ではなく +00:00
        return `${y}-${m}-${d} ${h}:${minutes}:${sec}+00:00`
    }
  }

const formatDateStyleForGCLIDListForMCon = (dateStr: string, formatType: 'spreadsheet' | 'api'): string => {
  switch (formatType) {
    case 'spreadsheet':
      return dateStr; // そのまま返す
    case 'api':
      // +0900を+09:00に変換
      const formatted = dateStr.replace(/(\+\d{2})00$/, '$1:00')
      // console.log(`formatted >> ${formatted} / Before >> ${dateStr}`);      
      return formatted;
    default:
      throw new Error('Invalid format type');
  }
}

const formatDateStyleForGCLIDListForMConByDate = (date: Date, formatType: 'spreadsheet' | 'api'): string => {
  // JST  「2012-08-14 13:00:00+0900」
  const y = date.getFullYear()
  const m = ('00' + (date.getMonth() + 1)).slice(-2)
  const d = ('00' + date.getDate()).slice(-2)
  const h = ('00' + date.getHours()).slice(-2)
  const minutes = ('00' + date.getMinutes()).slice(-2)
  const sec = ('00' + date.getSeconds()).slice(-2)

  switch (formatType) {
    default:
    case 'spreadsheet':
      // return `${y}-${m}-${d} ${h}:${minutes}:${sec}+9:00`
      return `${y}-${m}-${d} ${h}:${minutes}:${sec}+0000`
    case 'api':
      // G Ads API だとちょっとフォーマットが違う。+0000 ではなく +00:00
      return `${y}-${m}-${d} ${h}:${minutes}:${sec}+00:00`
  }
}



// export const convertToGCLIDListForDataLocker = (rows: AppsFlyerRawDataForDataLocker.Row[], formatType: 'spreadsheet' | 'api'): GoogleClickId.Row[] => {
//     // const makeCVDate = (at: string | number): Date | null => {
//     //   let atTimestamp = 0
//     //   if (typeof at === 'string' && at.length > 0) {
//     //     atTimestamp = parseInt(at)
//     //   } else if (typeof at === 'number') atTimestamp = at
//     //   if (isNaN(atTimestamp) === false && atTimestamp > 0) {
//     //     return new Date(atTimestamp * 1000)
//     //   }
//     //   return null
//     // }

//     // Sub Param5からGCLIDを取得する
//     const grabGCLID = ( subParam: string | null ): string | null => {
//         // ここでバリでする？
//         if( subParam !== null && subParam.length > 10){ return subParam }
//         return null
//     }    
  
//     const gclidList: GoogleClickId.Row[] = []
//     for (let idx = 0; idx < rows.length; idx++) {
//       const row = rows[idx]
//       const cvDateStr = row.event_time // 2024-10-15 00:54:26 → このままGoogleで使える
//       const gclid = grabGCLID(row.af_sub5)
//       if (gclid !== null) {
//         // GCLIDがなければリストに追加しない
//         // console.log(`GCLID On Convert >> ${gclid}`);
//         const gclidRow: GoogleClickId.Row = {
//           'Google Click ID': gclid,
//           'Conversion Name': googleAdsEnv.conversionNameMarrish,
//           'Conversion Time': formatDateStyleForGCLIDList(cvDateStr, formatType),
//           'Conversion Value': '', // stringでOK
//           'Conversion Currency': '',
//         }
//         gclidList.push(gclidRow)
//       }
//     }
//     return gclidList
// }

export const convertToClickIdListFromDataLocker = (rows: AppsFlyerRawDataForDataLocker.Row[], formatType: 'spreadsheet' | 'api', clickIdType: 'gclid' | 'wbraid', conversionName: string): GoogleClickId.Row[] => {

  const gclidList: GoogleClickId.Row[] = []
  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx]
    const cvDateStr = row.event_time // 2024-10-15 00:54:26 → このままGoogleで使える
    // Sub Param5からGCLIDを取得する
    const clickId = extractGoogleClickId(row.af_sub5, clickIdType)

    if (clickId !== null && clickId.length > 0) {
      // GCLIDがなければリストに追加しない
      // console.log(`GCLID On Convert >> ${gclid}`);
      const gclidRow: GoogleClickId.Row = {
        'Google Click ID': clickId,
        'Conversion Name': conversionName,
        'Conversion Time': formatDateStyleForGCLIDList(cvDateStr, formatType),
        'Conversion Value': '', // stringでOK
        'Conversion Currency': '',
      }
      gclidList.push(gclidRow)
    }
  }
  return gclidList
}

export const convertToClickIdListDynamicValueFromDataLocker = (rows: AppsFlyerRawDataForDataLocker.Row[], formatType: 'spreadsheet' | 'api', clickIdType: 'gclid' | 'wbraid', conversionName: string): GoogleClickId.Row[] => {

  const gclidList: GoogleClickId.Row[] = []
  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx]
    const cvDateStr = row.event_time // 2024-10-15 00:54:26 → このままGoogleで使える
    // Sub Param5からGCLIDを取得する
    const clickId = extractGoogleClickId(row.af_sub5, clickIdType)

    if (clickId !== null && clickId.length > 0) {
      // GCLIDがなければリストに追加しない
      // console.log(`GCLID On Convert >> ${gclid}`);

      // EventNameでvalueを変更する
      // console.log(`eventName >> ${row.event_name}`);
      const eventName = row.event_name
      let value = ''
      if(eventName === 'male_registration'){
        value = googleAdsEnv.conversionValueRegistrationMale
      }else if(eventName === 'female_registration'){
        value = googleAdsEnv.conversionValueRegistrationFemale
      }

      const gclidRow: GoogleClickId.Row = {
        'Google Click ID': clickId,
        'Conversion Name': conversionName,
        'Conversion Time': formatDateStyleForGCLIDList(cvDateStr, formatType),
        'Conversion Value': value, // string指定
        'Conversion Currency': 'JPY',
      }
      gclidList.push(gclidRow)
    }
  }
  return gclidList
}

export const convertToClickIdListFromAdjustRawData = (rows: AdjustRawData.Row[], formatType: 'spreadsheet' | 'api', clickIdType: 'gclid' | 'wbraid', conversionName: string): GoogleClickId.Row[] => {

  const gclidList: GoogleClickId.Row[] = []

  // Adjustはタイムスタンプ
  const makeCVDate = (at: string | number): Date | null => {
    let atTimestamp = 0
    if (typeof at === 'string' && at.length > 0) {
      atTimestamp = parseInt(at)
    } else if (typeof at === 'number') atTimestamp = at
    if (isNaN(atTimestamp) === false && atTimestamp > 0) {
      return new Date(atTimestamp * 1000)
    }
    return null
  }

  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx]
    const cvDate = makeCVDate(row['{installed_at}'])

    // labelからGCLIDを取得する
    const clickId = extractGoogleClickId(row['{label}'], clickIdType)

    if (cvDate !== null && clickId.length > 0) {
      // cvDate or GCLIDがなければリストに追加しない
      // console.log(`GCLID On Convert >> ${gclid}`);
      const gclidRow: GoogleClickId.Row = {
        'Google Click ID': clickId,
        'Conversion Name': conversionName,
        'Conversion Time': formatDateStyleForGCLIDListForAdjust(cvDate, formatType),
        'Conversion Value': '', // stringでOK
        'Conversion Currency': '',
      }
      gclidList.push(gclidRow)
    }
  }
  return gclidList
}

export const convertToClickIdListDynamicValueFromAdjustRawData = (rows: AdjustRawData.Row[], formatType: 'spreadsheet' | 'api', clickIdType: 'gclid' | 'wbraid', conversionName: string): GoogleClickId.Row[] => {

  const gclidList: GoogleClickId.Row[] = []

  // Adjustはタイムスタンプ
  const makeCVDate = (at: string | number): Date | null => {
    let atTimestamp = 0
    if (typeof at === 'string' && at.length > 0) {
      atTimestamp = parseInt(at)
    } else if (typeof at === 'number') atTimestamp = at
    if (isNaN(atTimestamp) === false && atTimestamp > 0) {
      return new Date(atTimestamp * 1000)
    }
    return null
  }

  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx]
    // const cvDate = makeCVDate(row['{installed_at}'])
    let timestamp = row['{created_at}']
    if (!timestamp) {
      timestamp = row['{received_at}']
      // TODO: デバッグ用
      if(extractGoogleClickId(row['{label}'], clickIdType).length > 0){
        // 対象レコードのみ
        console.log(
          `[INFO] Row index ${idx}: Using {received_at} as a fallback, because {created_at} is missing.`
        )  
      }
    }
    const cvDate = makeCVDate(timestamp)

    // labelからGCLIDを取得する
    const clickId = extractGoogleClickId(row['{label}'], clickIdType)

    if (cvDate !== null && clickId.length > 0) {
      // cvDate or GCLIDがなければリストに追加しない
      // console.log(`GCLID On Convert >> ${gclid}`);

      // EventNameでvalueを変更する
      let value = ''
      let currency = ''
      const eventName = row['{event_name}']
      if(eventName === AngeRegistrationEventName.registrationMale){
        value = googleAdsEnv.conversionValueRegistrationMale
        currency = 'JPY'
      }else if(eventName === AngeRegistrationEventName.registrationFemale){
        value = googleAdsEnv.conversionValueRegistrationFemale
        currency = 'JPY'
      }

      const gclidRow: GoogleClickId.Row = {
        'Google Click ID': clickId,
        'Conversion Name': conversionName,
        'Conversion Time': formatDateStyleForGCLIDListForAdjust(cvDate, formatType),
        'Conversion Value': value,
        'Conversion Currency': currency,
      }
      gclidList.push(gclidRow)
    }
  }
  return gclidList
}



export const convertToClickIdListFromMConCVList = (rows: GoogleClickId.Row[], formatType: 'spreadsheet' | 'api', clickIdType: 'gclid' | 'wbraid', conversionName: string): GoogleClickId.Row[] => {

  const gclidList: GoogleClickId.Row[] = []

  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx]
    const clickId = extractGoogleClickId(row['Google Click ID'], clickIdType)
    // Conversion Acrtionは、m-conのCSVを見て、指定されたconversionNameに対応するものだけを取得する
    // 同一ClientIdに対して、複数のConversion Actionが設定されている場合がある
    // そのため、Conversion Nameでフィルタリングする
    if (row['Conversion Name'] === conversionName && clickId.length > 0) {
      const gclidRow: GoogleClickId.Row = {
        'Google Click ID': clickId,
        'Conversion Name': row['Conversion Name'],
        'Conversion Time': formatDateStyleForGCLIDListForMCon(row['Conversion Time'], formatType),
        'Conversion Value': row['Conversion Value'],
        'Conversion Currency': row['Conversion Currency'],
      }
      gclidList.push(gclidRow)
    }
  }
  return gclidList
}

export const convertToClickIdListFromMConCVListByTimestamp = (rows: GoogleClickId.Row[], formatType: 'spreadsheet' | 'api', clickIdType: 'gclid' | 'wbraid', conversionName: string): GoogleClickId.Row[] => {

  const gclidList: GoogleClickId.Row[] = []

  // Timestamp -> Date
  const makeCVDate = (at: string | number): Date | null => {
    let atTimestamp = 0
    if (typeof at === 'string' && at.length > 0) {
      atTimestamp = parseInt(at)
    } else if (typeof at === 'number') atTimestamp = at
    if (isNaN(atTimestamp) === false && atTimestamp > 0) {
      return new Date(atTimestamp * 1000)
    }
    return null
  }
  

  for (let idx = 0; idx < rows.length; idx++) {
    const row = rows[idx]
    const clickId = extractGoogleClickId(row['Google Click ID'], clickIdType)

    const cvDate = makeCVDate(row['Conversion Time'])    
    // Conversion Acrtionは、m-conのCSVを見て、指定されたconversionNameに対応するものだけを取得する
    // 同一ClientIdに対して、複数のConversion Actionが設定されている場合がある
    // そのため、Conversion Nameでフィルタリングする
    if (row['Conversion Name'] === conversionName && clickId.length > 0 && cvDate !== null) {
      const gclidRow: GoogleClickId.Row = {
        'Google Click ID': clickId,
        'Conversion Name': row['Conversion Name'],
        'Conversion Time': formatDateStyleForGCLIDListForMConByDate(cvDate, formatType),
        'Conversion Value': row['Conversion Value'],
        'Conversion Currency': row['Conversion Currency'],
      }
      gclidList.push(gclidRow)
    }
  }
  return gclidList
}



const extractGoogleClickId = (param: string | null, clickIdType: 'gclid' | 'wbraid'): string => {
  if (param === null || param.length < 10) {
      return ''
  }
  const prefixMap = {
      gclid: '',
      wbraid: 'wbraid_',
  }
  const wbraidPrefix = prefixMap['wbraid']

  if (clickIdType === 'wbraid') {
      // 'wbraid'モード：'wbraid_'プレフィックスがあればトリミングして返す。なければ空文字
      if (param.startsWith(wbraidPrefix)) {
          // console.log(`target wbraid >> ${label}`)
          return param.slice(wbraidPrefix.length)
      }
      return ''
  } else {
      // 'gclid'モード（デフォルト）： 'wbraid_'プレフィックスまたは、YSS. YJAD. があれば、空文字で返す
      if (param.startsWith(wbraidPrefix) || param.startsWith('YSS.') || param.startsWith('YJAD.') || param.startsWith('line_')) {
          return ''
      }
      return param
  }
}

  

// GoogleAdsAPIのエラーをフラット化する
export const googleAdsFlattenError = (error: errors.IGoogleAdsError): GoogleAdsAPITypes.FlattenedError => {
    const errorCode = error.error_code?.conversion_upload_error
    const errorCodeName =
      errorCode !== null && errorCode !== undefined ? errors.ConversionUploadErrorEnum.ConversionUploadError[errorCode] : null
  
    return {
      error_code:
        typeof errorCodeName === 'string'
          ? errorCodeName
          : errorCode !== null && errorCode !== undefined
          ? errorCode.toString()
          : 'Unknown Error', // 型ガードを追加
      message: error.message ?? 'Unknown message',
      trigger: error.trigger?.string_value ?? 'Unknown trigger',
      location: error.location?.field_path_elements
        ?.map((elem: any) => `${elem.field_name}${elem.index !== undefined ? `[${elem.index}]` : ''}`)
        .join(' > ') ?? 'Unknown location',
    }
  }
  
  export const generateGoogleAdsAPIFlattenedErrorCsvHeader = (): string => {
    const keys: (keyof GoogleAdsAPITypes.FlattenedError)[] = ['error_code', 'message', 'trigger', 'location']
    return keys.join(',')
  }
  
  // 実行時にインターフェースのキーを動的に取得することができないため
  export const generateConversionsListCsvHeader = (): string => {
    // GoogleClickId.Row のキーを手動で指定
    const keys: (keyof GoogleClickId.Row)[] = [
      'Google Click ID',
      'Conversion Name',
      'Conversion Time',
      'Conversion Value',
      'Conversion Currency',
    ]
    return keys.join(',')
  }
  
  // GCLIDリストのバックアップCSVファイル名用の日付フォーマット
  // 20240405
  const formatDateStyleForClickIdListFilename = (date: Date): string => {
    const y = date.getFullYear()
    const m = ('00' + (date.getMonth() + 1)).slice(-2)
    const d = ('00' + date.getDate()).slice(-2)
    return `${y}${m}${d}`
  }
  
  // // 指定された期間のバックアップ用ファイル名を生成
  // // - `yyyyMMdd-yyyyMMdd_ange_conversions_[ClickIdType].csv`
  // export const makeConversionsListBackupFilename = (
  //   terms: GoogleAdsOfflineConversion.TermTypes,
  //   name: string,
  //   clickIdType: 'gclid' | 'wbraid'
  // ): string => {
  //   const from = formatDateStyleForClickIdListFilename(terms.from)
  //   const to = formatDateStyleForClickIdListFilename(terms.to)
  //   return `${from}-${to}_${name}_conversions_${clickIdType}.csv`
  // }
  
  // // 指定された期間のエラーログ用ファイル名を生成
  // // - `yyyyMMdd-yyyyMMdd_ange_conversions_[ClickIdType]_errors.csv`
  // export const makeGoogleAdsAPIFlattenedErrorFilename = (
  //   terms: GoogleAdsOfflineConversion.TermTypes,
  //   name: string,
  //   clickIdType: 'gclid' | 'wbraid'
  // ): string => {
  //   const from = formatDateStyleForClickIdListFilename(terms.from)
  //   const to = formatDateStyleForClickIdListFilename(terms.to)
  //   return `${from}-${to}_${name}_conversions_${clickIdType}_errors.csv`
  // }
  
    // 指定された期間のバックアップ用ファイル名を生成
  // - `yyyyMMdd-yyyyMMdd_ange_conversions_[ClickIdType].csv`
  export const makeConversionsListBackupFilename = (
    terms: GoogleAdsOfflineConversion.TermTypes,
    name: string,
    clickIdType: 'gclid' | 'wbraid',
    conversionType: 'install' | 'event' = 'install'
  ): string => {
    const from = formatDateStyleForClickIdListFilename(terms.from)
    const to = formatDateStyleForClickIdListFilename(terms.to)

    // install時はそのまま
    if (conversionType !== 'install') {
      return `${from}-${to}_${name}_${conversionType}_conversions_${clickIdType}.csv`
    } else {
      return `${from}-${to}_${name}_conversions_${clickIdType}.csv`
    }
  }
  
  // 指定された期間のエラーログ用ファイル名を生成
  // - `yyyyMMdd-yyyyMMdd_ange_conversions_[ClickIdType]_errors.csv`
  export const makeGoogleAdsAPIFlattenedErrorFilename = (
    terms: GoogleAdsOfflineConversion.TermTypes,
    name: string,
    clickIdType: 'gclid' | 'wbraid',
    conversionType: 'install' | 'event' = 'install'
  ): string => {
    const from = formatDateStyleForClickIdListFilename(terms.from)
    const to = formatDateStyleForClickIdListFilename(terms.to)

    if (conversionType !== 'install') {
      return `${from}-${to}_${name}_${conversionType}_conversions_${clickIdType}_errors.csv`
    } else {
      return `${from}-${to}_${name}_conversions_${clickIdType}_errors.csv`
    }
  }
