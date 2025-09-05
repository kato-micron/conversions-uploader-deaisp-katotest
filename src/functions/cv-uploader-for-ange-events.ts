import { Context } from 'aws-lambda';
import { 
  uploadConversionsForAngeEvents,
  // uploadConversionsForAngeSpecificRecovery,
} from "@logic/main";

export const handler = async (
  event: any,
  context: Context
): Promise<any> => {

  await uploadConversionsForAngeEvents();

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: 'Hello, CDK Lambda!',
    }),
  };
};
