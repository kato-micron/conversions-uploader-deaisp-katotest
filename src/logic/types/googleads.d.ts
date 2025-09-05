declare namespace GoogleAdsAPITypes {
  export interface FlattenedError {
    error_code: string
    message: string
    trigger: string
    location: string
  }

  export interface ConversionsUploadingResults {
    result: 'success' | 'failed'
    count: number
    hasPartialFailure: boolean
    flattenedErrors: FlattenedError[]
  }
}

// Example Error
// {
//     "error_code": {
//         "conversion_upload_error": "EXPIRED_EVENT"
//     },
//     "message": "The imported event can't be recorded because its click occurred before this conversion's click-through window. Make sure you import the most recent data.",
//     "trigger": {
//         "string_value": "customers/9954077721/conversionActions/6758305891"
//     },
//     "location": {
//         "field_path_elements": [
//             {
//                 "field_name": "conversions",
//                 "index": 154
//             },
//             {
//                 "field_name": "conversion_action"
//             }
//         ]
//     }
// }

export { GoogleAdsAPITypes }
