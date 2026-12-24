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
  // Ensure the primary admin account exists even if other users are already seeded
  const adminEmail = 'ayush.jadhav@indiraicm.ac.in';
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('Campus@2026', 10);
    await User.create({
      name: 'Ayush Jadhav',
      email: adminEmail,
      passwordHash,
      role: ROLES.ADMIN,
      subRole: 'admin',
      campusId: 'ADM-001',
      department: 'Student Welfare & Administration',
      phone: '+91-9876500001',
    });
  }

  const existingUsers = await User.countDocuments();
  if (existingUsers > 1) {
    return { seeded: false, reason: 'Database already populated' };
  }

  const passwordHash = await bcrypt.hash('Campus@2026', 10);

  const [student, faculty, staff, admin] = await User.create([
    {
      name: 'Heramb Mahajan',
      email: 'student@campuscare.edu',
      passwordHash,
      role: ROLES.STUDENT_FACULTY,
      subRole: 'student',
      campusId: 'BE-CS-2026-042',
      department: 'Computer Science & Engineering',
      phone: '+91-9876543210',
    },
    {
      name: 'Dr. Kalyan Bamane',
      email: 'faculty@campuscare.edu',
      passwordHash,
      role: ROLES.STUDENT_FACULTY,
      subRole: 'faculty',
      campusId: 'FAC-ECE-118',
      department: 'Electronics & Communication',
      phone: '+91-9876501122',
    },
    {
      name: 'Vikram Deshmukh',
      email: 'security@campuscare.edu',
      passwordHash,
      role: ROLES.STAFF_SECURITY,
      subRole: 'security',
      campusId: 'SEC-DESK-004',
      department: 'Campus Security & Operations',
      phone: '+91-9876599887',
    },
    {
      name: 'Ayush Jadhav',
      email: 'admin@campuscare.edu',
      passwordHash,
      role: ROLES.ADMIN,
      subRole: 'admin',
      campusId: 'ADM-001',
      department: 'Student Welfare & Administration',
      phone: '+91-9876500001',
    },
  ]);

  const imgBackpack = createColorSwatchPng('seed-backpack.png', [30, 41, 59], [59, 130, 246]);
  const imgEarbuds = createColorSwatchPng('seed-earbuds.png', [17, 24, 39], [16, 185, 129]);
  const imgBottle = createColorSwatchPng('seed-bottle.png', [15, 23, 42], [14, 165, 233]);
  const imgWallet = createColorSwatchPng('seed-wallet.png', [41, 37, 36], [217, 119, 6]);

  const [found1, found2, found3, found4] = await FoundItem.create([
    {
      title: 'Navy Blue Dell Laptop Backpack',
      description:
        'Water-resistant navy blue backpack with padded laptop compartment, silver zipper pulls, and a small yellow reflector loop on the front strap.',
      category: 'Bags & Backpacks',
      color: 'Navy Blue',
      brand: 'Dell',
      distinctiveFeatures: 'Yellow reflector loop on left strap, minor scuff at base',
      foundLocation: 'Central Library - 2nd Floor Reading Hall',
      custodyLocation: 'Central Library Help Desk (Shelf A2)',
      foundDate: new Date(Date.now() - 1000 * 60 * 60 * 28),
      imageUrl: imgBackpack,
      imagePublicId: 'seed:backpack',
      imageStorage: 'seeded',
      imageMetadata: {
        width: 320,
        height: 220,
        format: 'PNG',
        qualityScore: 0.91,
        consistencyScore: 0.87,
        blurScore: 185.4,
        brightnessScore: 132.0,
        aiValidated: true,
        aiMode: 'seeded',
        aiTags: ['backpack', 'bags & backpacks', 'navy blue'],
        detectedObjects: [{ label: 'backpack', confidence: 0.92, bbox: [55, 40, 265, 180], campusRelevant: true }],
      },
      status: 'matched',
      reportedBy: staff._id,
    },
    {
      title: 'White Wireless Earbuds Charging Case',
      description:
        'Compact white glossy charging case with LED indicator on front and tiny scratch near the hinge.',
      category: 'Electronics',
      color: 'White',
      brand: 'Apple',
      distinctiveFeatures: 'Tiny scratch near lid hinge, silicone dust guard inside',
      foundLocation: 'Engineering Block C - Auditorium Row 4',
      custodyLocation: 'Main Campus Security Desk (Locker B1)',
      foundDate: new Date(Date.now() - 1000 * 60 * 60 * 14),
      imageUrl: imgEarbuds,
      imagePublicId: 'seed:earbuds',
      imageStorage: 'seeded',
      imageMetadata: {
        width: 320,
        height: 220,
        format: 'PNG',
        qualityScore: 0.88,
        consistencyScore: 0.84,
        blurScore: 162.1,
        brightnessScore: 141.5,
        aiValidated: true,
        aiMode: 'seeded',
        aiTags: ['electronics', 'white', 'earbuds'],
        detectedObjects: [{ label: 'cell phone', confidence: 0.71, bbox: [70, 50, 240, 170], campusRelevant: true }],
      },
      status: 'available',
      reportedBy: faculty._id,
    },
    {
      title: 'Matte Cyan Insulated Steel Water Bottle',
      description:
        '750ml insulated stainless steel bottle with black screw cap and university hackathon sticker.',
      category: 'Water Bottles & Containers',
      color: 'Cyan',
      brand: 'Milton',
      distinctiveFeatures: 'Hackathon sticker on side, black carabiner clip',
      foundLocation: 'Sports Complex - Basketball Court Bench',
      custodyLocation: 'Main Campus Security Desk (Rack C3)',
      foundDate: new Date(Date.now() - 1000 * 60 * 60 * 48),
      imageUrl: imgBottle,
      imagePublicId: 'seed:bottle',
      imageStorage: 'seeded',
      imageMetadata: {
        width: 320,
        height: 220,
        format: 'PNG',
        qualityScore: 0.89,
        consistencyScore: 0.82,
        blurScore: 170.0,
        brightnessScore: 129.0,
        aiValidated: true,
        aiMode: 'seeded',
        aiTags: ['bottle', 'cyan', 'water bottles & containers'],
        detectedObjects: [{ label: 'bottle', confidence: 0.94, bbox: [80, 40, 220, 185], campusRelevant: true }],
      },
      status: 'available',
      reportedBy: staff._id,
    },
    {
      title: 'Brown Leather Bi-fold Wallet',
      description: 'Classic dark brown leather wallet found near the main cafeteria billing counter.',
      category: 'Wallets & IDs',
      color: 'Brown',
      brand: 'Wildcraft',
      distinctiveFeatures: 'Embossed initials inside, metro transit card visible in outer slot',
      foundLocation: 'Student Cafeteria - Ground Floor',
      custodyLocation: 'Main Campus Security Desk (Safe S2)',
      foundDate: new Date(Date.now() - 1000 * 60 * 60 * 72),
      imageUrl: imgWallet,
      imagePublicId: 'seed:wallet',
      imageStorage: 'seeded',
      imageMetadata: {
        width: 320,
        height: 220,
        format: 'PNG',
        qualityScore: 0.86,
        consistencyScore: 0.81,
        blurScore: 155.8,
        brightnessScore: 118.2,
        aiValidated: true,
        aiMode: 'seeded',
        aiTags: ['wallet', 'brown', 'wallets & ids'],
        detectedObjects: [{ label: 'handbag', confidence: 0.68, bbox: [60, 45, 260, 175], campusRelevant: true }],
      },
      status: 'available',
      reportedBy: staff._id,
    },
  ]);

  const lost1 = await LostItem.create({
    title: 'Dell Navy Blue Laptop Bag',
    description:
      'Lost my navy blue Dell laptop backpack after afternoon study session. Has padded sleeve and yellow safety loop.',
    category: 'Bags & Backpacks',
    color: 'Navy Blue',
    brand: 'Dell',
    distinctiveFeatures: 'Yellow reflector loop on left strap',
    privateProofNotes: 'Contains a spiral notebook with "OS Lab - Aarav" written inside and USB-C dongle.',
    lastSeenLocation: 'Central Library 2nd Floor',
    lostDate: new Date(Date.now() - 1000 * 60 * 60 * 30),
    status: 'match_pending_review',
    reportedBy: student._id,
  });

  await MatchCandidate.create({
    lostItem: lost1._id,
    foundItem: found1._id,
    scores: {
      overallScore: 0.89,
      visualScore: null,
      textScore: 0.86,
      metadataScore: 0.94,
      categoryMatch: true,
      colorMatch: true,
      brandMatch: true,
      locationProximity: 0.75,
    },
    explanation: [
      'High semantic description match (86%)',
      'Same category (Bags & Backpacks)',
      'Matching color (Navy Blue)',
      'Matching brand (Dell)',
      'Nearby campus location',
    ],
    status: 'pending_admin',
  });

  await Notification.create({
    user: student._id,
    type: 'system',
    title: 'Welcome to Campus Care AI',
    message:
      'Your lost report for "Dell Navy Blue Laptop Bag" is active. Our AI engine has queued a high-confidence match for administrator review.',
    link: '/matches',
  });

  return { seeded: true };
}

module.exports = { seedDemoData };
