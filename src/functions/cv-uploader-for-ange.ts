import { Context } from 'aws-lambda';
import { 
  uploadConversionsForAnge,
  // uploadConversionsForAngeSpecificRecovery,
} from "@logic/main";

export const handler = async (
  event: any,
  context: Context
): Promise<any> => {

  // console.log('Hello, CDK Lambda POC!');  
  await uploadConversionsForAnge();
  // await uploadConversionsForAngeSpecificRecovery();

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: 'Hello, CDK Lambda!',
    }),
  };
};
