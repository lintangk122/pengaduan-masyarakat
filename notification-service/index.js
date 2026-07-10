import stompit from 'stompit';
import dotenv from 'dotenv';

dotenv.config();

const queueName = 'queue://complaints.new';

const connectOptions = {
  host: process.env.ACTIVEMQ_HOST || 'localhost',
  port: process.env.ACTIVEMQ_PORT || 61613,
  connectHeaders: {
    host: '/',
    login: process.env.ACTIVEMQ_USER || 'admin',
    passcode: process.env.ACTIVEMQ_PASS || 'admin',
    'heart-beat': '5000,5000'
  }
};

const reconnectOptions = {
  maxReconnects: -1, // Infinite reconnects
  initialReconnectDelay: 1000,
  maxReconnectDelay: 5000
};

const connectionManager = new stompit.ConnectFailover([connectOptions], reconnectOptions);

console.log('[NOTIF WORKER] Starting Notification Background Worker...');

connectionManager.connect((error, client, reconnect) => {
  if (error) {
    console.error('[NOTIF WORKER] Connect error:', error.message);
    return;
  }

  console.log('[NOTIF WORKER] Connected to ActiveMQ Broker');

  client.on('error', (err) => {
    console.error('[NOTIF WORKER] Client error:', err.message);
    reconnect();
  });

  const subscribeHeaders = {
    destination: queueName,
    ack: 'client-individual' // Membutuhkan explicit ACK agar pesan tidak hilang
  };

  client.subscribe(subscribeHeaders, (err, message) => {
    if (err) {
      console.error('[NOTIF WORKER] Subscribe error:', err.message);
      return;
    }

    message.readString('utf-8', (err, body) => {
      if (err) {
        console.error('[NOTIF WORKER] Message read error:', err.message);
        // Bisa dibilang message nack jika gagal parsing, tapi mari kita biarkan atau ack
        client.ack(message);
        return;
      }

      try {
        const complaintData = JSON.parse(body);
        const { title, description, location } = complaintData;
        const lat = location?.latitude;
        const lng = location?.longitude;

        console.log(`[NOTIF WORKER] Pengaduan Baru Diterima: '${title}' di koordinat (${lat}, ${lng}). Mengirim notifikasi ke admin...`);
        
        // Ack message setelah sukses diproses
        client.ack(message);
      } catch (parseError) {
        console.error('[NOTIF WORKER] JSON parse error:', parseError.message);
        // Buang pesan yang corrupt dengan ack
        client.ack(message);
      }
    });
  });
});
