import { Slack, SlackImpl } from '@logic/slack/slack'
import { slackEnv } from '@logic/env'
import { GoogleAdsOfflineConversion } from '@logic/types/gclid'

export interface NotificationRepository {
  sendMessage(title: string, content: MessageContent): Promise<void>
  notifyToSlack(
    isSuccess: boolean,
    uploadedNumber: number,
    terms: GoogleAdsOfflineConversion.TermTypes,
    clickIdType: 'gclid' | 'wbraid' | 'unknown',
    projectName: string | null
  ): Promise<void>
}

export interface MessageContent {
  message: string
  from: Date
  to: Date
  aggregationDate: Date
}

export class NotificationRepositoryImpl implements NotificationRepository {
  private readonly slackClient: Slack

  constructor(_client: Slack = new SlackImpl()) {
    this.slackClient = _client
  }

  private formattedDateString(date: Date): string {
    const y = date.getFullYear()
    const m = ('00' + (date.getMonth() + 1)).slice(-2)
    const d = ('00' + date.getDate()).slice(-2)
    return `${y}年${m}月${d}日`
  }

  async sendMessage(title: string, content: MessageContent): Promise<void> {
    const messageTitle = `${title}(${this.formattedDateString(content.aggregationDate)})`
    const message = `${content.message}\n（${this.formattedDateString(content.from)}〜${this.formattedDateString(content.to)}分）`

    const block = this.slackClient.buildMessagingBlock(`${messageTitle}`, {
      message: `${message}`,
    })

    await this.slackClient.sendMessage(this.slackClient.buildMessage(`${title}`, block), slackEnv.webhookEndpoint)
  }

  // async notifyToSlack(isSuccess: boolean, uploadedNumber: number, terms: GoogleAdsOfflineConversion.TermTypes): Promise<void> {
  //   const emojiIcon = isSuccess ? (uploadedNumber === 0 ? '⚠️' : '✅') : '❌'
  //   const title = `${emojiIcon} GCLIDアップロード`
  //   // const title = isSuccess ? '✅ GCLIDアップロード' : '❌ GCLIDアップロード'
  //   const message = isSuccess
  //     ? `アンジュ インストールイベント（みんマチ）: ${uploadedNumber}件のGCLIDをGoogleドライブにアップロードしました`
  //     : 'アンジュのGCLIDアップロードに失敗しました（みんマチ）'
  //   const content: MessageContent = {
  //     message: message,
  //     from: terms.from,
  //     to: terms.to,
  //     aggregationDate: new Date(),
  //   }

  //   await this.sendMessage(title, content)
  // }


  async notifyToSlack(
    isSuccess: boolean,
    uploadedNumber: number,
    terms: GoogleAdsOfflineConversion.TermTypes,
    clickIdType: 'gclid' | 'wbraid' | 'unknown',
    projectName: string | null = null
  ): Promise<void> {
      const emojiIcon = isSuccess ? (uploadedNumber === 0 ? '⚠️' : '✅') : '❌'
      const title = `${emojiIcon} CVアップロード`

      let sendingMsg = isSuccess
          ? `${projectName}: ${uploadedNumber} 件の${clickIdType}をGoogle広告にアップロードしました`
          : `${projectName}: ${clickIdType}のアップロードに失敗しました`
      const content: MessageContent = {
          message: sendingMsg,
          from: terms.from,
          to: terms.to,
          aggregationDate: new Date(),
      }

      await this.sendMessage(title, content)
  }

}
