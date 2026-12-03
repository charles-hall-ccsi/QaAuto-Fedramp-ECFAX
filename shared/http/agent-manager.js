const https = require('https');

// Singleton HTTP agent with connection pooling
class HttpAgentManager {
  constructor() {
    if (HttpAgentManager.instance) {
      // eslint-disable-next-line no-constructor-return
      return HttpAgentManager.instance;
    }
    this.agent = new https.Agent({
      family: 4,
      keepAlive: true,
      keepAliveMsecs: 30000,
      maxSockets: 50,
      maxFreeSockets: 10,
      timeout: 60000,
      scheduling: 'lifo'
    });
    HttpAgentManager.instance = this;
  }

  getAgent() {
    return this.agent;
  }

  destroy() {
    if (this.agent) {
      this.agent.destroy();
      this.agent = null;
    }
  }

  static getInstance() {
    if (!HttpAgentManager.instance) {
      // eslint-disable-next-line no-new
      new HttpAgentManager();
    }
    return HttpAgentManager.instance;
  }

  static destroyInstance() {
    if (HttpAgentManager.instance) {
      HttpAgentManager.instance.destroy();
      HttpAgentManager.instance = null;
    }
  }
}

module.exports = HttpAgentManager;
