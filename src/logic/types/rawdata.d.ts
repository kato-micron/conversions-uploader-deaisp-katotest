
export declare namespace AppsFlyerRawDataForDataLocker {
  export interface Row {
      attributed_touch_type: string | null;
      attributed_touch_time: string | null;
      install_time: string;
      event_time: string;
      event_name: string;
      event_value: string;
      event_revenue: string | null;
      event_revenue_currency: string;
      event_revenue_usd: string | null;
      af_cost_model: string | null;
      af_cost_value: string | null;
      af_cost_currency: string | null;
      event_source: string;
      is_receipt_validated: string | null;
      af_prt: string | null;
      media_source: string;
      af_channel: string | null;
      af_keywords: string | null;
      install_app_store: string | null;
      campaign: string | null;
      af_c_id: string | null;
      af_adset: string | null;
      af_adset_id: string | null;
      af_ad: string | null;
      af_ad_id: string | null;
      af_ad_type: string | null;
      af_siteid: string | null;
      af_sub_siteid: string | null;
      af_sub1: string | null;
      af_sub2: string | null;
      af_sub3: string | null;
      af_sub4: string | null;
      af_sub5: string | null;
      contributor_1_touch_type: string | null;
      contributor_1_touch_time: string | null;
      contributor_1_af_prt: string | null;
      contributor_1_match_type: string | null;
      contributor_1_media_source: string | null;
      contributor_1_campaign: string | null;
      contributor_2_touch_type: string | null;
      contributor_2_touch_time: string | null;
      contributor_2_af_prt: string | null;
      contributor_2_media_source: string | null;
      contributor_2_campaign: string | null;
      contributor_2_match_type: string | null;
      contributor_3_touch_type: string | null;
      contributor_3_touch_time: string | null;
      contributor_3_af_prt: string | null;
      contributor_3_media_source: string | null;
      contributor_3_campaign: string | null;
      contributor_3_match_type: string | null;
      region: string;
      country_code: string;
      state: string;
      city: string;
      postal_code: string;
      dma: string;
      ip: string;
      wifi: string;
      operator: string;
      carrier: string;
      language: string;
      appsflyer_id: string;
      customer_user_id: string;
      android_id: string | null;
      advertising_id: string;
      imei: string | null;
      idfa: string | null;
      idfv: string | null;
      amazon_aid: string | null;
      device_type: string | null;
      device_category: string;
      platform: string;
      os_version: string;
      app_version: string;
      sdk_version: string;
      app_id: string;
      app_name: string;
      bundle_id: string;
      is_retargeting: string;
      retargeting_conversion_type: string | null;
      is_primary_attribution: string;
      af_attribution_lookback: string | null;
      af_reengagement_window: string | null;
      match_type: string | null;
      user_agent: string;
      http_referrer: string | null;
      original_url: string | null;
      gp_referrer: string | null;
      gp_click_time: string | null;
      gp_install_begin: string | null;
      gp_broadcast_referrer: string;
      custom_data: string | null;
      network_account_id: string | null;
      keyword_match_type: string | null;
      blocked_reason: string | null;
      blocked_reason_value: string | null;
      blocked_reason_rule: string | null;
      blocked_sub_reason: string | null;
      af_web_id: string | null;
      web_event_type: string | null;
      device_download_time: string | null;
      deeplink_url: string | null;
      oaid: string | null;
      ad_unit: string | null;
      segment: string | null;
      placement: string | null;
      mediation_network: string | null;
      impressions: string | null;
      monetization_network: string | null;
      conversion_type: string;
      campaign_type: string;
      device_model: string;
      att: string | null;
      custom_dimension: string | null;
      is_lat: string | null;
      app_type: string | null;
      keyword_id: string | null;
      validation_reason_value: string | null;
      rejected_reason: string | null;
      fraud_reason: string | null;
      fraud_sub_reason: string | null;
      is_organic: string;
      detection_date: string | null;
      store_product_page: string | null;
    }
  
  // export type EventTypes = 'install' | 'purchase' | 'registration_male' | 'registration_female'  
  export type EventTypes = 'install' | 'purchase' | 'male_registration' | 'female_registration'  
  export type MediaSource = 'all' | 'organic' | 'deaispcom'
  export type CampaignType = 'all' | 'deai-sp.com' | 'matching-apps.net'

  // AppsFlyerのパラメータ
  // male_registration、female_registration, af_subscribe　のイベントパラメータで定義
  export interface EventValueParameters {
    af_registration_method?: string;  // e.g., "Apple"
    af_class?: string;  // e.g., "1"
    af_customer_user_id?: string;  // e.g., "jF9GZ0FcieA_"
    af_receipt_id?: string;  // e.g., "" (could be an empty string)
    af_revenue?: string;  // e.g., "4400.0"
    af_currency?: string;  // e.g., "JPY"
    af_content_id?: string;  // e.g., "com.marrish.ios.monthly1"
    af_param_1?: string;  // hashed Phone number
    af_param_2?: string;  // Hashed Email
    af_param_3?: 'divo' | 'no_divo';  // Devorce flag >> 離婚歴あり: "divo", 離婚歴なしor不明: "no_divo"
    [key: string]: unknown // 予期せぬキーを許可する
}

}

declare namespace AppsFlyerRawData {

    export interface Row {
        "Attributed Touch Type": string
        "Attributed Touch Time": string
        "Install Time": string
        "Event Time": string
        "Event Name": string
        "Event Value": string
        "Event Revenue": string
        "Event Revenue Currency": string
        "Event Revenue USD": string
        "Event Source": string
        "Is Receipt Validated": string
        Partner: string
        "Media Source": string
        Channel: string
        Keywords: string
        Campaign: string
        "Campaign ID": string
        Adset: string
        "Adset ID": string
        Ad: string
        "Ad ID": string
        "Ad Type": string
        "Site ID": string
        "Sub Site ID": string
        "Sub Param 1": string
        "Sub Param 2": string
        "Sub Param 3": string
        "Sub Param 4": string
        "Sub Param 5": string
        "Cost Model": string
        "Cost Value": string
        "Cost Currency": string
        "Contributor 1 Partner": string
        "Contributor 1 Media Source": string
        "Contributor 1 Campaign": string
        "Contributor 1 Touch Type": string
        "Contributor 1 Touch Time": string
        "Contributor 2 Partner": string
        "Contributor 2 Media Source": string
        "Contributor 2 Campaign": string
        "Contributor 2 Touch Type": string
        "Contributor 2 Touch Time": string
        "Contributor 3 Partner": string
        "Contributor 3 Media Source": string
        "Contributor 3 Campaign": string
        "Contributor 3 Touch Type": string
        "Contributor 3 Touch Time": string
        Region: string
        "Country Code": string
        State: string
        City: string
        "Postal Code": string
        DMA: string
        IP: string
        WIFI: string
        Operator: string
        Carrier: string
        Language: string
        "AppsFlyer ID": string
        "Advertising ID": string
        IDFA: string
        "Android ID": string
        "Customer User ID": string
        IMEI: string
        IDFV: string
        Platform: string
        "Device Type": string
        "OS Version": string
        "App Version": string
        "SDK Version": string
        "App ID": string
        "App Name": string
        "Bundle ID": string
        "Is Retargeting": string
        "Retargeting Conversion Type": string
        "Attribution Lookback": string
        "Reengagement Window": string
        "Is Primary Attribution": string
        "User Agent": string
        "HTTP Referrer": string
        "Original URL": string
      }    
}


declare namespace AdjustRawData {
  export interface Row {
    // '\"ange_installs_ios\"': string;
    '{event_name}': string
    '{app_name}': string
    '{app_name_dashboard}': string
    '{tracker}': string
    '{network_name}': string
    '{campaign_name}': string
    '{adgroup_name}': string
    '{creative_name}': string
    '{click_time}': string
    '{installed_at}': string
    '{att_status}': string
    '{idfa||gps_adid}': string
    '{idfv}': string
    '{adid}': string
    '{ip_address}': string
    '{isp}': string
    '{country}': string
    '{os_name}': string
    '{os_version}': string
    '{device_name}': string
    '{app_version_short}': string
    '{click_referer}': string
    '{gclid}': string
    '{label}': string
    '{received_at}': string
    '{created_at}': string
  }

  export type NetworkName = '出会いサーチ'
  export type CampaignName = 'deai-sp.com' | 'matching-apps.net'
  export type EventTypes = 'install' | 'purchase' | 'registration'
  // export enum EventName {
  //   registrationMale = '男性会員登録',
  //   registrationFemale = '女性会員登録'
  // }

}



export { AppsFlyerRawData, AdjustRawData }