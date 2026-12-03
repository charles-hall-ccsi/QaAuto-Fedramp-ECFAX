const { SSMClient, GetParametersCommand } = require("@aws-sdk/client-ssm");
const logger = require('../logger');

const client = new SSMClient();
client.config.logger = console;

class SSMUtils{
    /**
     * Get parameters from AWS Systems Manager Parameter Store
     * @param {Array<string>} ssmNames - Array of parameter names to retrieve
     * @returns {Promise<Array>} Array of parameter objects
     * @throws {Error} If parameter names are invalid or retrieval fails
     */
    static async getParameters(ssmNames){
        try {
            if (!ssmNames || !Array.isArray(ssmNames) || ssmNames.length === 0) {
                throw new Error('ssmNames must be a non-empty array');
            }
            
            const command = new GetParametersCommand({
                Names: ssmNames,
                WithDecryption: true
            });
            
            const {Parameters} = await client.send(command);
            
            if (!Parameters || Parameters.length === 0) {
                logger.warn('No parameters found in SSM', { ssmNames });
            }
            
            return Parameters;
        } catch (error) {
            logger.error('Failed to get SSM parameters', { 
                error: error.message, 
                ssmNames 
            });
            throw new Error(`Failed to get SSM parameters: ${error.message}`);
        }
    }
}

module.exports = SSMUtils;