const dns = require('node:dns');
const mongoose = require('mongoose');

const dnsServers = (process.env.DNS_SERVERS || '')
  .split(',')
  .map((server) => server.trim())
  .filter(Boolean);

if (dnsServers.length) {
  dns.setServers(dnsServers);
}

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI must be configured before the API can start.');
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      authSource: 'admin',
      dbName: 'edulars'
    });
  } catch (error) {
    if (['EBADNAME', 'ENOTFOUND', 'ECONNREFUSED', 'ETIMEOUT'].includes(error.code)) {
      throw new Error(
        'MongoDB host could not be resolved. The configured public DNS servers could not connect to the Atlas cluster; check MONGODB_URI, internet access, firewall/VPN settings, and DNS_SERVERS in bloomEd-backend/.env.'
      );
    }
    if (error.code === 8000 || error.codeName === 'AtlasError' ||
        /authentication failed|bad auth/i.test(error.message || '')) {
      throw new Error(
        'MongoDB authentication failed. In bloomEd-backend/.env, verify the Atlas database username and database-user password, URL-encode special characters, and allow the current IP in Atlas Network Access.'
      );
    }
    throw error;
  }

  console.log('Connected to MongoDB');
}

module.exports = { connectDatabase, mongoose };
