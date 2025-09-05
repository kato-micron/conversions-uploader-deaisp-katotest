import { Context } from 'aws-lambda';
import { 
  uploadConversionsForAccessTrade,
  uploadConversionsForAccessTradeSpecificRecovery,
} from "@logic/main";

export const handler = async (
  event: any,
  context: Context
): Promise<any> => {

  // console.log('Hello, CDK Lambda POC!');  
  await uploadConversionsForAccessTrade();
  // await uploadConversionsForAccessTradeSpecificRecovery();

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: 'Hello, CDK Lambda!',
    }),
  };
};
