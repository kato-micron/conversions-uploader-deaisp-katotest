
declare namespace GoogleClickId {
    export interface Row {
        "Google Click ID": string
        "Conversion Name": string
        "Conversion Time": string
        "Conversion Value": string
        "Conversion Currency": string
    }
}

declare namespace GoogleAdsOfflineConversion {
    export interface TermTypes {
      from: Date
      to: Date
    }
  }
  
  export { GoogleClickId, GoogleAdsOfflineConversion }