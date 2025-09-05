import axios from "axios";
import { mConEnv } from "@logic/env";
import csv from 'csvtojson'
import { MCon } from "@logic/types/mcon";

export interface MConDriver {
    downloadCVList<T>(username: string, password: string, clientId: MCon.ClientIdTypes): Promise<T[]>;
}


export class MConDriverImpl implements MConDriver {
    constructor() {
    }

    // Download CV List
    async downloadCVList<T>(username: string, password: string, clientId: MCon.ClientIdTypes): Promise<T[]> {
        const authHeader = 'Basic ' + Buffer.from(username + ':' + password).toString('base64');
        const options = {
            headers: { Authorization: authHeader },
            params: { clientid: clientId },
        };
    
        try {
            return await this.fetchConversionList<T>(mConEnv.apiBaseUrl, options);
        } catch (err) {
            console.log('Error in downloadCVList: ' + err);            
            throw err;
        }
    }
    
    // Fetch URL
    // baseUrl: https://m-con.net/csv
    // headers: {Authorization: Basic base64(username:password)}
    // params: {clientid: acctra}
    private async fetchConversionList<T>(baseUrl: string, options?: any): Promise<T[]> {
        const headers = options.headers || {};
        const params = options.params || {};
        try {
            const response = await axios.get(baseUrl, {
                headers: headers,
                params: params,
                validateStatus: function (status) {
                    return status < 400; // 400以上のステータスコードはエラーとして扱う
                }
            });
            console.log('リクエストURL: ' + baseUrl + '?' + new URLSearchParams(params).toString());
            console.log('Response Code: <<< ' + response.status);
            console.log('Response text: <<< ' + response.data.slice(0, 100));

            const strData = response.data;
            if (typeof strData !== 'string') {
                throw new Error('Response data is not a string. Received type: ' + typeof strData);
            }
            return await csv().fromString(strData);
        } catch (error) {
            console.log('Error in response: ' + error);
            throw error;
        }
    }
  
}