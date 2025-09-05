import { Context } from 'aws-lambda';
import { 
  uploadConversionsForMarrishEvents,
  // uploadConversionsForMarrishEventsSpecificRecovery
} from "@logic/main";

export const handler = async (
  event: any,
  context: Context
): Promise<any> => {

  // console.log('Hello, CDK Lambda POC!');  
  await uploadConversionsForMarrishEvents();
  // await uploadConversionsForMarrishEventsSpecificRecovery();

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: 'Hello, CDK Lambda!',
    }),
  };
};
