import { GoogleAdsOfflineConversion, GoogleClickId } from "@logic/types/gclid";
import { MConDriver, MConDriverImpl } from "@logic/mcon/mcon";
import { mConEnv } from "@logic/env";
import { MCon } from "@logic/types/mcon";

export interface MConRepository {
    fetchConversionList(clientId: MCon.ClientIdTypes, terms: GoogleAdsOfflineConversion.TermTypes): Promise<GoogleClickId.Row[]>;
    loadStaticCVList(clientName: 'accesstrade' | 'pcmax'): GoogleClickId.Row[];
}

// 静的CVデータ
const staticCVListForAccessTrade: GoogleClickId.Row[] = [
    {
        "Google Click ID": "wbraid_ClMKCAiA7Y28BhAjEkMADLl_mar1YXAHjpGXVGN4WkGpZ1fIe2wPsZqU-nlgj9ACO-T1PeWfLZSvuylVKXWWuL1kHQF3EjU5YViu9SKbU7vuGgL98g",
        "Conversion Name": "accesstrade_cv",
        "Conversion Time": "1736772848",
        "Conversion Value": "",
        "Conversion Currency": "",
    },
    {
        "Google Click ID": "wbraid_ClQKCQiAyoi8BhDWARJDAKvqAuPtrjNIesKqn-bjNsnuRhyDyqxMGSBEmTcpfjpV2GbM_kQlp76ZgpHPJyg52nU4BAtJ86ugWOJ7MoxaISfPXxoC0P0",
        "Conversion Name": "accesstrade_cv",
        "Conversion Time": "1736654767",
        "Conversion Value": "",
        "Conversion Currency": "",
    },
    {
        "Google Click ID": "wbraid_ClMKCAiAp4O8BhAlEkMAb27toEs8dpSpZ9yx18DYyfp52rrbt4pAg0vmCdReyKs-nGhNGfadGjbVQl-tfABtG_856N5EPh6WqBeMzkA7pX_pGgJp9Q",
        "Conversion Name": "accesstrade_cv",
        "Conversion Time": "1736589487",
        "Conversion Value": "",
        "Conversion Currency": "",
    },    
];

const staticCVListForPCMAX: GoogleClickId.Row[] = [
    {
        "Google Click ID": "wbraid_ClMKCAiAhbi8BhBqEkMALF1ZAP-dW0I4JVbFWQj7xLaoKStVgId8RWSJi61kj3eq9PO_c3k3DL6q8a48u_bIG1CmsrN19EF-tLq_AG8TXl1DGgKpJg",
        "Conversion Name": "pcmax_cv",
        "Conversion Time": "1737422572",
        "Conversion Value": "",
        "Conversion Currency": "",
    },
    {
        "Google Click ID": "wbraid_ClMKCAiA4rK8BhBREkMAYI-JklbvRXdvcACj3qrmuwRBPSMsp1S3FiwKugAKhDaGaJv1w5qv-ttyD5xAQVZrqG_8t0hX9sRoUGFHOb8d6-EHGgL7Pg",
        "Conversion Name": "pcmax_cv",
        "Conversion Time": "1737334856",
        "Conversion Value": "",
        "Conversion Currency": "",
    },
    {
        "Google Click ID": "wbraid_ClMKCAiA-aK8BhAaEkMAn5_Gp-3S6ZtNl5eiSiTS-YH7bEzfU6dux3TSk2dosNvU2aM3B8La6aeX9VJDKRsCT--dhEgx973UdZfDHT7rJ7MMGgLi1w",
        "Conversion Name": "pcmax_cv",
        "Conversion Time": "1737115265",
        "Conversion Value": "",
        "Conversion Currency": "",
    }

];

export class MConRepositoryImpl implements MConRepository {

    private mConDriver: MConDriver;

    constructor() {
        this.mConDriver = new MConDriverImpl();
    }

    async fetchConversionList(clientId: MCon.ClientIdTypes, terms: GoogleAdsOfflineConversion.TermTypes): Promise<GoogleClickId.Row[]> {
        const authUserName = await mConEnv.basicAuthUserName();
        const authPassword = await mConEnv.basicAuthPassword();
        const cvList: GoogleClickId.Row[] = await this.mConDriver.downloadCVList(
            authUserName, 
            authPassword,
            clientId,
        )
        return cvList;
    }

    loadStaticCVList(clientName: 'accesstrade' | 'pcmax'): GoogleClickId.Row[] {
        if (clientName === 'accesstrade') {
            return staticCVListForAccessTrade;
        }else if (clientName === 'pcmax') {
            return staticCVListForPCMAX;
        }
        return [];
    }

}