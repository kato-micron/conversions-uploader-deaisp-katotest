import { Context } from 'aws-lambda';
import { 
  uploadConversionsForMarrish,
  uploadConversionsForMarrishSpecificRecovery,
} from "@logic/main";

export const handler = async (
  event: any,
  context: Context
): Promise<any> => {

  // console.log('Hello, CDK Lambda POC!');  
  await uploadConversionsForMarrish();
  // await uploadConversionsForMarrishSpecificRecovery();

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: 'Hello, CDK Lambda!',
    }),
  };
};
