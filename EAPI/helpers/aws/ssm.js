const { SSMClient, GetParametersCommand } = require("@aws-sdk/client-ssm");

const client = new SSMClient();

class SSMUtils {
    static async getParameters(ssmNames){
        const command = new GetParametersCommand({
            Names: ssmNames,
            WithDecryption: true
        });
        const {Parameters} = await client.send(command);
        return Parameters;
    }
}

module.exports = SSMUtils;