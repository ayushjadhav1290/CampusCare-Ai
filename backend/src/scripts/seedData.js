const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const FoundItem = require('../models/FoundItem');
const LostItem = require('../models/LostItem');
const MatchCandidate = require('../models/MatchCandidate');
const Notification = require('../models/Notification');
const { ROLES } = require('../constants/domain');
const { LOCAL_UPLOAD_DIR } = require('../config/cloudinary');

/**
 * Generate a crisp minimal PNG placeholder image locally using built-in zlib
 * so seeded items render cleanly without relying on external image CDNs.
 */
function createColorSwatchPng(filename, rgb = [30, 41, 59], accent = [99, 102, 241]) {
  if (!fs.existsSync(LOCAL_UPLOAD_DIR)) {
    fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
  }
  const width = 320;
  const height = 220;

  const rawRows = [];
  for (let y = 0; y < height; y++) {
    rawRows.push(0); // filter type 0
    for (let x = 0; x < width; x++) {
      const inCard = x > 55 && x < 265 && y > 40 && y < 180;
      const inStripe = x > 75 && x < 245 && y > 95 && y < 125;
      const pixel = inStripe ? accent : inCard ? [241, 245, 249] : rgb;
      rawRows.push(pixel[0], pixel[1], pixel[2]);
    }
  }

  const rawBuf = Buffer.from(rawRows);
  const compressed = zlib.deflateSync(rawBuf);

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function chunk(type, data) {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);

  const outPath = path.join(LOCAL_UPLOAD_DIR, filename);
  fs.writeFileSync(outPath, png);
  return `/uploads/${filename}`;
}

async function seedDemoData() {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    return { seeded: false, reason: 'Database already populated' };
  }

  const passwordHash = await bcrypt.hash('Campus@2026', 10);

  await User.create({
    name: 'Ayush Jadhav',
    email: 'ayush.jadhav@indiraicem.ac.in',
    passwordHash,
    role: ROLES.ADMIN,
    subRole: 'admin',
    campusId: 'ADM-001',
    department: 'Student Welfare & Administration',
    phone: '+91-9876500001',
  });

  return { seeded: true };
}

module.exports = { seedDemoData };
