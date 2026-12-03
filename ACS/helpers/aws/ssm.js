// const AWS = require('./index');

// const ssm = new AWS.SSM();

// class SSMUtils {
//   static async getParameters(names){
//     const params = {
//       Names: names,
//       WithDecryption: true
//     };
//     return ssm.getParameters(params).promise();
//   }
// }

// module.exports = SSMUtils;

const { SSMClient, GetParametersCommand } = require("@aws-sdk/client-ssm");

const client = new SSMClient();
// client.config.logger = console;

class SSMUtils{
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
