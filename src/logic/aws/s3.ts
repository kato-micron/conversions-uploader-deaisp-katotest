import { S3Client, ListObjectsCommand, GetObjectCommand, GetObjectOutput, PutObjectCommand } from '@aws-sdk/client-s3'
import { AWSEnv, appsFlyerEnv } from '@logic/env'
import csv from 'csvtojson'
import * as zlib from 'zlib'
// import { AppsFlyerRawDataForDataLocker } from "@logic/types/rawdata";
import {
  // format,
  subDays,
} from 'date-fns';

export interface S3Driver {
    // fetchRawDataObjectKeysForDataLocker(targetDate: Date): Promise<string[]>
    fetchRawDataObjectKeysForDataLockerWithJSTOffset(targetDate: Date): Promise<string[]>
    fetchRawDataCSVFileForDataLocker<T>(objectKey: string): Promise<T[]>
    fetchRawDataObjectKeysForAdjustWithJSTOffset(targetDate: Date, appId: string): Promise<string[]>
    fetchRawDataCSVFileForAdjust<T>(objectKey: string): Promise<T[]>
    saveConversionsList(filename: string, folderPath: string, content: string): Promise<void>
    saveErrorList(filename: string, folderPath: string, content: string): Promise<void>  
    fetchRawDataObjectKeysForDataLockerWithJSTOffsetEvents(targetDate: Date): Promise<string[]>
}

// DataLockerの日付フォーマット
// ex) 2024-10-15
const formatDateStyleForDataLocker = (date: Date): string => {
    const y = date.getFullYear()
    const m = ('00' + (date.getMonth() + 1)).slice(-2)
    const d = ('00' + date.getDate()).slice(-2)
    return `${y}-${m}-${d}`
}

// ex) 2024-10-15
const formatDateStyleForAdjust = (date: Date): string => {
  const y = date.getFullYear()
  const m = ('00' + (date.getMonth() + 1)).slice(-2)
  const d = ('00' + date.getDate()).slice(-2)
  return `${y}-${m}-${d}`
}


const streamToBuf = (stream: any): Promise<Buffer> =>
    new Promise((resolve, reject) => {
        const chunks: Uint8Array[] = []
        stream.on('data', (chunk: Uint8Array) => chunks.push(chunk))
        stream.on('error', reject)
        stream.on('end', () => resolve(Buffer.concat(chunks)))
    })

const unzipStreamToString = async (output: GetObjectOutput): Promise<string> => {
    const buf = await streamToBuf(output.Body)
    const _body = zlib.gunzipSync(buf)
    return _body.toString('utf8')
}


// Hourly + Late Folders
const dataLockerGenerateHourlyFoldersWithJSTOffset = (targetDate: Date): string[] => {
  const folders: string[] = [];
  const previousStartHour = 15; // UTC 15:00 = JST 00:00
  
  // 前日の15:00から23:59までのフォルダ
  const previousDay = subDays(targetDate, 1);
  // const previousDayStr = format(previousDay, 'yyyy-MM-dd');
  const previousDayStr = formatDateStyleForDataLocker(previousDay)
  
  for (let hour = previousStartHour; hour <= 23; hour++) {
    folders.push(dataLockerGetHourlyFolderPath(previousDayStr, hour));
  }
  // 前日のlateフォルダ
  folders.push(dataLockerGetLateFolderPath(previousDayStr));

  // 当日の00:00から14:59までのフォルダ
  // const currentDayStr = format(targetDate, 'yyyy-MM-dd');
  const currentDayStr = formatDateStyleForDataLocker(targetDate)
  const currentLastHour = 14; // UTC 14:00 = JST 23:00
  
  for (let hour = 0; hour <= currentLastHour; hour++) {
    folders.push(dataLockerGetHourlyFolderPath(currentDayStr, hour));
  }

  return folders;
}

const dataLockerGenerateHourlyFoldersWithJSTOffsetEvents = (targetDate: Date): string[] => {
  const folders: string[] = [];
  const previousStartHour = 15; // UTC 15:00 = JST 00:00
  
  // 前日の15:00から23:59までのフォルダ
  const previousDay = subDays(targetDate, 1);
  // const previousDayStr = format(previousDay, 'yyyy-MM-dd');
  const previousDayStr = formatDateStyleForDataLocker(previousDay)
  
  for (let hour = previousStartHour; hour <= 23; hour++) {
    folders.push(dataLockerGetHourlyFolderPathEvents(previousDayStr, hour));
  }
  // 前日のlateフォルダ
  folders.push(dataLockerGetLateFolderPathEvents(previousDayStr));

  // 当日の00:00から14:59までのフォルダ
  // const currentDayStr = format(targetDate, 'yyyy-MM-dd');
  const currentDayStr = formatDateStyleForDataLocker(targetDate)
  const currentLastHour = 14; // UTC 14:00 = JST 23:00
  
  for (let hour = 0; hour <= currentLastHour; hour++) {
    folders.push(dataLockerGetHourlyFolderPathEvents(currentDayStr, hour));
  }

  return folders;
}

const dataLockerGenerateHourlyFoldersWithJSTOffsetRetargetingEvents = (targetDate: Date): string[] => {
  const folders: string[] = [];
  const previousStartHour = 15; // UTC 15:00 = JST 00:00
  
  // 前日の15:00から23:59までのフォルダ
  const previousDay = subDays(targetDate, 1);
  // const previousDayStr = format(previousDay, 'yyyy-MM-dd');
  const previousDayStr = formatDateStyleForDataLocker(previousDay)
  
  for (let hour = previousStartHour; hour <= 23; hour++) {
    folders.push(dataLockerGetHourlyFolderPathRetargeting(previousDayStr, hour));
  }
  // 前日のlateフォルダ
  folders.push(dataLockerGetLateFolderPathRetargeting(previousDayStr));

  // 当日の00:00から14:59までのフォルダ
  // const currentDayStr = format(targetDate, 'yyyy-MM-dd');
  const currentDayStr = formatDateStyleForDataLocker(targetDate)
  const currentLastHour = 14; // UTC 14:00 = JST 23:00
  
  for (let hour = 0; hour <= currentLastHour; hour++) {
    folders.push(dataLockerGetHourlyFolderPathRetargeting(currentDayStr, hour));
  }

  return folders;
}


// Hourly Object Prefixes
// 例) a2krp3yejcw0_2022-12-14T00, a2krp3yejcw0_2022-12-14T01, ...
const adjustGenerateHourlyPrefixesWithJSTOffset = (targetDate: Date, appId: string): string[] => {
  const prefixes: string[] = [];
  const previousStartHour = 15; // UTC 15:00 = JST 00:00
  
  // 前日の15:00から23:00まで
  const previousDay = subDays(targetDate, 1);
  const previousDayStr = formatDateStyleForAdjust(previousDay)
  
  for (let hour = previousStartHour; hour <= 23; hour++) {
    prefixes.push(adjustGetHourlyPrefix(appId, previousDayStr, hour));
  }

  // 当日の00:00から14:00まで
  const currentDayStr = formatDateStyleForAdjust(targetDate)
  const currentLastHour = 14; // UTC 14:00 = JST 23:00
  
  for (let hour = 0; hour <= currentLastHour; hour++) {
    prefixes.push(adjustGetHourlyPrefix(appId, currentDayStr, hour));
  }
  return prefixes;
}


const dataLockerGetHourlyFolderPath = (date: string, hour: number): string => {
    return `${appsFlyerEnv.dataLockerObjPrefix}/dt=${date}/h=${hour}/`;
}

const dataLockerGetLateFolderPath = (date: string): string => {
    return `${appsFlyerEnv.dataLockerObjPrefix}/dt=${date}/h=late/`;
}

const dataLockerGetHourlyFolderPathEvents = (date: string, hour: number): string => {
  return `${appsFlyerEnv.dataLockerObjPrefixEvents}/dt=${date}/h=${hour}/`;
}

const dataLockerGetLateFolderPathEvents = (date: string): string => {
  return `${appsFlyerEnv.dataLockerObjPrefixEvents}/dt=${date}/h=late/`;
}

// Retargeting
const dataLockerGetHourlyFolderPathRetargeting = (date: string, hour: number): string => {
  return `${appsFlyerEnv.dataLockerObjPrefixRetargeting}/dt=${date}/h=${hour}/`;
}
const dataLockerGetLateFolderPathRetargeting = (date: string): string => {
  return `${appsFlyerEnv.dataLockerObjPrefixRetargeting}/dt=${date}/h=late/`;
}


const adjustGetHourlyPrefix = (appId: string, date: string, hour: number): string => {
  const formattedHour = hour < 10 ? `0${hour}` : `${hour}`;
  return `${appId}_${date}T${formattedHour}`;
}



export class S3DriverImpl implements S3Driver {
    private s3: S3Client

    constructor() {
        this.s3 = new S3Client({
            region: AWSEnv.regionName,
        })
    }

    async fetchRawDataObjectKeysForDataLocker(targetDate: Date): Promise<string[]> {
        const keys: string[] = []

        // 例
        // 68b1-acc-t2tBMTTk-68b1/data-locker-hourly/t=inapps/dt=2024-10-15/
        const objPrefix = `${appsFlyerEnv.dataLockerObjPrefix}/dt=${formatDateStyleForDataLocker(targetDate)}`
        console.log(`Target Date/Hourly Folders: ${JSON.stringify(objPrefix, null, 2)}`)

        try {
            const res = await this.s3.send(
                new ListObjectsCommand({
                    Bucket: AWSEnv.s3BucketNameRawDataForMarrish,
                    Prefix: objPrefix,
                })
            )
            // 時間ごとフォルダの中にあるファイルは再帰的に取得できる
            // h=12/, h=late/ ...
            for (const item of res.Contents || []) {
                if (item.Key && item.Key.endsWith('.gz')) {
                    // console.log(`Found .gz item in ${item.Key}`);                    
                    keys.push(item.Key);
                }
            }
        } catch (error) {
            console.log(`ObjectList Error`)
            console.log(error)
        }
        return keys
    }


    async fetchRawDataObjectKeysForDataLockerWithJSTOffset(targetDate: Date): Promise<string[]> {

      // targetDate：2025/01/06 だったら
      // 2025/01/05 15〜late まで。と 2025/01/06 0〜14 までのフォルダを取得する
      const targetFolders = dataLockerGenerateHourlyFoldersWithJSTOffset(targetDate)
      // console.log(`Target Date: ${targetDate}`);      
      console.log(`Target JST Folders: ${targetFolders}`);
      

      const keys: string[] = []
      for (const folderPath of targetFolders) {
          // console.log(`Processing Folder Path: ${folderPath}`);
          try {
              const res = await this.s3.send(
                  new ListObjectsCommand({
                      Bucket: AWSEnv.s3BucketNameRawDataForMarrish,
                      Prefix: folderPath,
                  })
              );
              // 下層フォルダの中にあるファイルは再帰的に取得できる
              for (const item of res.Contents || []) {
                  if (item.Key && item.Key.endsWith('.gz')) {
                      // console.log(`Found .gz item in ${item.Key}`);                    
                      keys.push(item.Key);
                  }
              }
          } catch (error) {
              console.log(`ObjectList Error for folder path: ${folderPath}`);
              console.log(error);
              continue;
          }
      }
      return keys
  }

  async fetchRawDataObjectKeysForDataLockerWithJSTOffsetEvents(targetDate: Date): Promise<string[]> {

    // targetDate：2025/01/06 だったら
    // 2025/01/05 15〜late まで。と 2025/01/06 0〜14 までのフォルダを取得する
    const targetFolders = dataLockerGenerateHourlyFoldersWithJSTOffsetEvents(targetDate)

    // Retargeting
    const targetFoldersRetargeting = dataLockerGenerateHourlyFoldersWithJSTOffsetRetargetingEvents(targetDate)

    // フォルダを結合
    const targetFoldersAll = [...targetFolders, ...targetFoldersRetargeting]
    
    // console.log(`Target Date: ${targetDate}`);      
    console.log(`Target JST Folders: ${targetFolders}`);
    

    const keys: string[] = []
    for (const folderPath of targetFoldersAll) {
        // console.log(`Processing Folder Path: ${folderPath}`);
        try {
            const res = await this.s3.send(
                new ListObjectsCommand({
                    Bucket: AWSEnv.s3BucketNameRawDataForMarrish,
                    Prefix: folderPath,
                })
            );
            // 下層フォルダの中にあるファイルは再帰的に取得できる
            for (const item of res.Contents || []) {
                if (item.Key && item.Key.endsWith('.gz')) {
                    // console.log(`Found .gz item in ${item.Key}`);                    
                    keys.push(item.Key);
                }
            }
        } catch (error) {
            console.log(`ObjectList Error for folder path: ${folderPath}`);
            console.log(error);
            continue;
        }
    }
    return keys
}



    async fetchRawDataCSVFileForDataLocker<T>(objectKey: string): Promise<T[]> {
        const data = await this.s3.send(
            new GetObjectCommand({
                Bucket: AWSEnv.s3BucketNameRawDataForMarrish,
                Key: objectKey,
            })
        )
        const bodyContents = await unzipStreamToString(data)
        return await csv().fromString(bodyContents)
    }

    async fetchRawDataObjectKeysForAdjustWithJSTOffset(targetDate: Date, appId: string): Promise<string[]> {
      // targetDate：2025/01/06 だったら
      // 2025/01/05 15〜late まで。と 2025/01/06 0〜14 までのプレフィクスを取得する
      const targetPrefixes = adjustGenerateHourlyPrefixesWithJSTOffset(targetDate, appId)
      console.log(`Target JST Prefixes: ${targetPrefixes}`);
      

      const keys: string[] = []
      for (const prefix of targetPrefixes) {
          // console.log(`Processing Folder Path: ${folderPath}`);
          try {
              const res = await this.s3.send(
                  new ListObjectsCommand({
                      Bucket: AWSEnv.s3BucketNameRawDataForAdjust,
                      Prefix: prefix,
                  })
              );
              // 下層フォルダの中にあるファイルは再帰的に取得できる
              for (const item of res.Contents || []) {
                  if (item.Key && item.Key.endsWith('.gz')) {
                      keys.push(item.Key);
                  }
              }
          } catch (error) {
              console.log(`ObjectList Error for prefixes: ${prefix}`);
              console.log(error);
              continue;
          }
      }
      return keys
      
    }

    async fetchRawDataCSVFileForAdjust<T>(objectKey: string): Promise<T[]> {
      const data = await this.s3.send(
        new GetObjectCommand({
            Bucket: AWSEnv.s3BucketNameRawDataForAdjust,
            Key: objectKey,
        })
      )
      const bodyContents = await unzipStreamToString(data)
      return await csv().fromString(bodyContents)  
    }


  // ### フォルダ設計
  // - ange
  //   - dev
  //   - prod
  //   - errors
  //     - dev
  //     - prod
  // folderPath: ex. 'ange/dev'
  async saveConversionsList(filename: string, folderPath: string, content: string): Promise<void> {
    // S3バケットにCSVファイルを保存する
    const path = `${folderPath}/${filename}`
    try {
      const res = await this.s3.send(
        new PutObjectCommand({
          Bucket: AWSEnv.s3BucketNameCVBackup,
          Key: path,
          Body: content,
          ContentLength: Buffer.byteLength(content),
        })
      )
      console.log(`Save Conversions List to S3: ${path}`)
      console.log(res)
    } catch (error) {
      console.log(`Save Conversions List Error: ${path}`)
      console.log(error)
    }
  }
  // folderPath: ex. 'ange/errors/dev'
  async saveErrorList(filename: string, folderPath: string, content: string): Promise<void> {
    const path = `${folderPath}/${filename}`
    try {
      const res = await this.s3.send(
        new PutObjectCommand({
          Bucket: AWSEnv.s3BucketNameCVBackup,
          Key: path,
          Body: content,
          ContentLength: Buffer.byteLength(content),
        })
      )
      console.log(`Save Conversions Uploading Errors to S3: ${path}`)
      console.log(res)
    } catch (error) {
      console.log(`Did Fail to Save Conversions Uploading Errors: ${path}`)
      console.log(error)
    }
  }


}
