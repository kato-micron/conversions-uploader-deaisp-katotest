import axios from 'axios'
import { SlackAPI } from '@logic/types/slack'

const WEBHOOK_BASE_URL = 'https://hooks.slack.com'

export interface Slack {
  sendMessage(message: SlackAPI.Messaging.Message, endPoint: string): Promise<void>
  buildMessage(headline: string, block: SlackAPI.Messaging.Block): SlackAPI.Messaging.Message
  buildMessagingBlock(title: string, message: { message: string }): SlackAPI.Messaging.Block
}

export class SlackImpl implements Slack {
  async sendMessage(message: SlackAPI.Messaging.Message, endPoint: string) {
    const instance = axios.create({
      baseURL: WEBHOOK_BASE_URL,
      headers: { 'Content-Type': 'application/json' },
    })
    try {
      const res = await instance.post(endPoint, message)
      console.log(`Did Post to Slack: ${res.data}`)
    } catch (error) {
      console.log(error)
    }
  }

  buildMessage(headline: string, block: SlackAPI.Messaging.Block): SlackAPI.Messaging.Message {
    return {
      text: headline,
      blocks: [block],
    }
  }

  // Build Slack Message Block
  buildMessagingBlock(title: string, message: { message: string }): SlackAPI.Messaging.Block {
    return {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `${title}`,
      },
      fields: [
        {
          type: 'mrkdwn',
          text: `${message.message}`,
        },
      ],
    }
  }
}
