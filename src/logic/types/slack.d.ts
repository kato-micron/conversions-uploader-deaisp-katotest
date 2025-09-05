declare namespace SlackAPI {

    namespace Messaging {

        export interface Message {
            text: string;
            blocks: Block[];
        }

        export interface Block {
            type: "header" | "section" | "divider";
            text?: Text;
            fields?: Field[];
        }

        export interface Text {
            type: "plain_text" | "mrkdwn";
            text: string;
            emoji?: boolean;
        }
    
        export interface Field {
            type: "mrkdwn";
            text: string;
        }    
    }
}

export { SlackAPI }