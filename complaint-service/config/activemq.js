import stompit from 'stompit';

class ActiveMQPublisher {
  constructor() {
    this.connectionManager = new stompit.ConnectFailover([
      {
        host: process.env.ACTIVEMQ_HOST || 'localhost',
        port: process.env.ACTIVEMQ_PORT || 61613,
        connectHeaders: {
          host: '/',
          login: process.env.ACTIVEMQ_USER || 'admin',
          passcode: process.env.ACTIVEMQ_PASS || 'admin',
          'heart-beat': '5000,5000'
        }
      }
    ], {
      maxReconnects: 10,
      initialReconnectDelay: 1000,
      maxReconnectDelay: 5000
    });

    this.channelPool = new stompit.ChannelPool(this.connectionManager);
  }

  publish(queueName, body) {
    return new Promise((resolve, reject) => {
      this.channelPool.channel((error, channel) => {
        if (error) {
          console.error('[ACTIVEMQ] Failed to create channel:', error.message);
          return reject(error);
        }

        const sendHeaders = {
          destination: queueName,
          'content-type': 'application/json'
        };

        channel.send(sendHeaders, JSON.stringify(body), (sendErr) => {
          if (sendErr) {
            console.error('[ACTIVEMQ] Send error:', sendErr.message);
            return reject(sendErr);
          }
          resolve(true);
        });
      });
    });
  }
}

export default new ActiveMQPublisher();
