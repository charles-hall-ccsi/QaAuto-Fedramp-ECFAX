const {NodeSSH} = require('node-ssh')

const ssh = new NodeSSH()

const getSSHConnection = async ({ ipAddress, user, secret }) => {
    try{
        await ssh.connect(
            {
                host: ipAddress,
                port: '22',
                username: user,
                password: secret
            }
        );
    }catch (e){
        throw new Error(`${e}`);
    }
    return ssh.connection;
};

const excuteCommand = async (command) => {
    const result = await ssh.execCommand(command);
    return result.stdout;
}

module.exports = {
    getSSHConnection,
    excuteCommand
}
