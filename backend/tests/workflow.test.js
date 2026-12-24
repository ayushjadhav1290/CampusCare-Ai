const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const http = require('node:http');
const { connectDB, disconnectDB } = require('../src/config/db');
const { seedDemoData } = require('../src/scripts/seedData');
const app = require('../src/app');

function makeTestPngBuffer() {
  const width = 200;
  const height = 200;
  const rows = [];
  for (let y = 0; y < height; y++) {
    rows.push(0);
    for (let x = 0; x < width; x++) {
      const box = x > 40 && x < 160 && y > 40 && y < 160;
      const stripe = x > 60 && x < 140 && y > 85 && y < 115;
      const rgb = stripe ? [220, 38, 38] : box ? [15, 23, 42] : [226, 232, 240];
      rows.push(rgb[0], rgb[1], rgb[2]);
    }
  }
  const compressed = zlib.deflateSync(Buffer.from(rows));
  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }
  function chunk(type, data) {
    const t = Buffer.from(type, 'ascii');
    const l = Buffer.alloc(4);
    l.writeUInt32BE(data.length, 0);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([l, t, data, c]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

let server;
let baseUrl;
let mockAiServer;

test.before(async () => {
  // Start lightweight mock AI service only if external AI service isn't running on 8000
  let aiRunning = false;
  try {
    const r = await fetch('http://127.0.0.1:8000/health');
    if (r.ok) aiRunning = true;
  } catch {
    aiRunning = false;
  }

  if (!aiRunning) {
    mockAiServer = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        res.setHeader('Content-Type', 'application/json');
        if (req.url === '/health') {
          res.end(JSON.stringify({ status: 'ok', mode: 'test-mock' }));
          return;
        }
        if (req.url === '/api/ai/validate-image') {
          res.end(
            JSON.stringify({
              accepted: true,
              mode: 'test-mock',
              qualityScore: 0.9,
              consistencyScore: 0.85,
              blurScore: 150,
              brightnessScore: 130,
              width: 200,
              height: 200,
              format: 'PNG',
              detectedObjects: [{ label: 'backpack', confidence: 0.9, bbox: [40, 40, 160, 160], campusRelevant: true }],
              aiTags: ['backpack'],
              clipEmbedding: Array(16).fill(0.25),
              textEmbedding: Array(16).fill(0.25),
              reasons: [],
              warnings: [],
            })
          );
          return;
        }
        if (req.url === '/api/ai/embed-text') {
          res.end(JSON.stringify({ mode: 'test-mock', dimension: 16, textEmbedding: Array(16).fill(0.25) }));
          return;
        }
        if (req.url === '/api/ai/match') {
          const parsed = JSON.parse(body || '{}');
          const matches = (parsed.candidates || []).map((c) => ({
            candidateId: c.id,
            scores: {
              overallScore: 0.88,
              visualScore: 0.85,
              textScore: 0.9,
              metadataScore: 0.88,
              categoryMatch: true,
              colorMatch: true,
              brandMatch: true,
              locationProximity: 0.8,
            },
            explanation: ['High visual & semantic match'],
          }));
          res.end(JSON.stringify({ mode: 'test-mock', totalEvaluated: matches.length, matchCount: matches.length, matches }));
          return;
        }
        res.statusCode = 404;
        res.end('{}');
      });
    });
    await new Promise((resolve) => mockAiServer.listen(8000, '127.0.0.1', resolve));
  }

  await connectDB();
  await seedDemoData();
  server = app.listen(0);
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (mockAiServer) await new Promise((resolve) => mockAiServer.close(resolve));
  await disconnectDB();
});

test('End-to-end Auth, Report Found, Report Lost, Admin Match Review, Claim & Recovery', async () => {
  // 1. Register a new student
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Student',
      email: 'teststudent@indiraicem.ac.in',
      password: 'Password123!',
      campusId: 'BE-2026-999',
      subRole: 'student',
      department: 'CS',
    }),
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  const studentToken = regData.token;
  assert.equal(regData.user.role, 'student_faculty');

  // 2. Login as Admin and Security Staff
  const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@indiraicem.ac.in', password: 'Campus@2026' }),
  });
  assert.equal(adminLogin.status, 200);
  const { token: adminToken } = await adminLogin.json();

  const staffLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'security@indiraicem.ac.in', password: 'Campus@2026' }),
  });
  assert.equal(staffLogin.status, 200);
  const { token: staffToken } = await staffLogin.json();

  // 3. RBAC check: student cannot access /api/admin/users
  const forbiddenRes = await fetch(`${baseUrl}/api/admin/users`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(forbiddenRes.status, 403);

  // 4. Report Found Item with PNG upload (as security staff)
  const fd = new FormData();
  fd.append('image', new Blob([makeTestPngBuffer()], { type: 'image/png' }), 'calc.png');
  fd.append('title', 'Casio fx-991EX Scientific Calculator');
  fd.append('description', 'Black Casio fx-991EX calculator with protective slide cover.');
  fd.append('category', 'Electronics');
  fd.append('color', 'Black');
  fd.append('brand', 'Casio');
  fd.append('foundLocation', 'Engineering Block A - Room 102');

  const foundRes = await fetch(`${baseUrl}/api/items/found`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${staffToken}` },
    body: fd,
  });
  assert.equal(foundRes.status, 201);
  const foundJson = await foundRes.json();
  const foundItemId = foundJson.item._id;

  // 5. Student reports matching Lost Item
  const lostFd = new FormData();
  lostFd.append('title', 'Lost Casio fx-991EX Calculator');
  lostFd.append('description', 'Lost my black Casio fx-991EX scientific calculator in Block A.');
  lostFd.append('category', 'Electronics');
  lostFd.append('color', 'Black');
  lostFd.append('brand', 'Casio');
  lostFd.append('privateProofNotes', 'Has initials TS scratched on back cover');
  lostFd.append('lastSeenLocation', 'Engineering Block A');
  lostFd.append('lostDate', new Date().toISOString());

  const lostRes = await fetch(`${baseUrl}/api/items/lost`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: lostFd,
  });
  assert.equal(lostRes.status, 201);
  const lostJson = await lostRes.json();
  assert.ok(lostJson.matchesQueuedCount >= 1);

  // 6. Admin inspects queue and approves the match
  const queueRes = await fetch(`${baseUrl}/api/matches/admin/queue?status=pending_admin`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(queueRes.status, 200);
  const queueJson = await queueRes.json();
  const targetMatch = queueJson.matches.find(
    (m) => String(m.foundItem?._id) === String(foundItemId)
  );
  assert.ok(targetMatch, 'Expected match candidate in admin queue');

  const approveMatchRes = await fetch(`${baseUrl}/api/matches/${targetMatch._id}/review`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ decision: 'approved', reviewNotes: 'Confirmed match' }),
  });
  assert.equal(approveMatchRes.status, 200);

  // 7. Student receives notification & submits ownership claim
  const myNotifs = await fetch(`${baseUrl}/api/notifications`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const notifsJson = await myNotifs.json();
  assert.ok(notifsJson.unreadCount >= 1);

  const claimRes = await fetch(`${baseUrl}/api/claims`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentToken}`,
    },
    body: JSON.stringify({
      foundItemId,
      lostItemId: lostJson.item._id,
      matchCandidateId: targetMatch._id,
      ownershipProof: 'Initials TS are scratched inside the slide cover.',
    }),
  });
  assert.equal(claimRes.status, 201);
  const { claim } = await claimRes.json();

  // 8. Admin approves claim and issues handover code
  const approveClaimRes = await fetch(`${baseUrl}/api/claims/${claim._id}/review`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ decision: 'approved', reviewNotes: 'Initials verified' }),
  });
  assert.equal(approveClaimRes.status, 200);
  const approvedClaimJson = await approveClaimRes.json();
  const handoverCode = approvedClaimJson.claim.handoverCode;
  assert.ok(handoverCode && handoverCode.length >= 6);

  // 9. Staff/Security verifies handover code and marks item recovered
  const recoverRes = await fetch(`${baseUrl}/api/claims/${claim._id}/recover`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${staffToken}`,
    },
    body: JSON.stringify({ handoverCode }),
  });
  assert.equal(recoverRes.status, 200);
  const recoveredJson = await recoverRes.json();
  assert.equal(recoveredJson.claim.status, 'recovered');
});
