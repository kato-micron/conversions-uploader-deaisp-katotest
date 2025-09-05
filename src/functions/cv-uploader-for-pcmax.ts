import { Context } from 'aws-lambda';
import { 
  uploadConversionsForPCMAX,
  // uploadConversionsForPcmaxSpecificRecovery,
} from "@logic/main";

export const handler = async (
  event: any,
  context: Context
): Promise<any> => {

  await uploadConversionsForPCMAX();
  // await uploadConversionsForPcmaxSpecificRecovery();

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: 'Hello, CDK Lambda!',
    }),
  };
};
