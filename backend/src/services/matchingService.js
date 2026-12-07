const FoundItem = require('../models/FoundItem');
const LostItem = require('../models/LostItem');
const MatchCandidate = require('../models/MatchCandidate');
const { matchWithAI } = require('./aiClient');

/**
 * Run AI matching when a new FoundItem is created against active LostItems.
 */
async function matchFoundItemAgainstLostReports(foundItemId) {
  const foundItem = await FoundItem.findById(foundItemId).select('+embeddings.clipVector +embeddings.textVector');
  if (!foundItem) return [];

  const activeLostItems = await LostItem.find({
    status: { $in: ['searching', 'match_pending_review', 'match_approved'] },
  }).select('+embeddings.clipVector +embeddings.textVector');

  if (!activeLostItems.length) return [];

  const aiResult = await matchWithAI({
    query: {
      id: String(foundItem._id),
      category: foundItem.category,
      color: foundItem.color,
      brand: foundItem.brand,
      location: foundItem.foundLocation,
      date: foundItem.foundDate ? foundItem.foundDate.toISOString() : null,
      clipEmbedding: foundItem.embeddings?.clipVector || null,
      textEmbedding: foundItem.embeddings?.textVector || null,
    },
    candidates: activeLostItems.map((lost) => ({
      id: String(lost._id),
      title: lost.title,
      description: lost.description,
      category: lost.category,
      color: lost.color,
      brand: lost.brand,
      location: lost.lastSeenLocation,
      date: lost.lostDate ? lost.lostDate.toISOString() : null,
      clipEmbedding: lost.embeddings?.clipVector?.length ? lost.embeddings.clipVector : null,
      textEmbedding: lost.embeddings?.textVector?.length ? lost.embeddings.textVector : null,
    })),
    minScore: 0.42,
    topK: 8,
  });

  const createdMatches = [];
  for (const m of aiResult.matches || []) {
    const existing = await MatchCandidate.findOne({
      lostItem: m.candidateId,
      foundItem: foundItem._id,
    });
    if (existing) continue;

    const doc = await MatchCandidate.create({
      lostItem: m.candidateId,
      foundItem: foundItem._id,
      scores: m.scores,
      explanation: m.explanation,
      status: 'pending_admin',
    });
    createdMatches.push(doc);

    await LostItem.updateOne(
      { _id: m.candidateId, status: 'searching' },
      { $set: { status: 'match_pending_review' } }
    );
  }

  if (createdMatches.length > 0 && foundItem.status === 'available') {
    foundItem.status = 'matched';
    await foundItem.save();
  }

  return createdMatches;
}

/**
 * Run AI matching when a new LostItem is created against active FoundItems.
 */
async function matchLostItemAgainstFoundInventory(lostItemId) {
  const lostItem = await LostItem.findById(lostItemId).select('+embeddings.clipVector +embeddings.textVector');
  if (!lostItem) return [];

  const activeFoundItems = await FoundItem.find({
    status: { $in: ['available', 'matched'] },
  }).select('+embeddings.clipVector +embeddings.textVector');

  if (!activeFoundItems.length) return [];

  const aiResult = await matchWithAI({
    query: {
      id: String(lostItem._id),
      category: lostItem.category,
      color: lostItem.color,
      brand: lostItem.brand,
      location: lostItem.lastSeenLocation,
      date: lostItem.lostDate ? lostItem.lostDate.toISOString() : null,
      clipEmbedding: lostItem.embeddings?.clipVector?.length ? lostItem.embeddings.clipVector : null,
      textEmbedding: lostItem.embeddings?.textVector?.length ? lostItem.embeddings.textVector : null,
    },
    candidates: activeFoundItems.map((found) => ({
      id: String(found._id),
      title: found.title,
      description: found.description,
      category: found.category,
      color: found.color,
      brand: found.brand,
      location: found.foundLocation,
      date: found.foundDate ? found.foundDate.toISOString() : null,
      clipEmbedding: found.embeddings?.clipVector?.length ? found.embeddings.clipVector : null,
      textEmbedding: found.embeddings?.textVector?.length ? found.embeddings.textVector : null,
    })),
    minScore: 0.42,
    topK: 8,
  });

  const createdMatches = [];
  for (const m of aiResult.matches || []) {
    const existing = await MatchCandidate.findOne({
      lostItem: lostItem._id,
      foundItem: m.candidateId,
    });
    if (existing) continue;

    const doc = await MatchCandidate.create({
      lostItem: lostItem._id,
      foundItem: m.candidateId,
      scores: m.scores,
      explanation: m.explanation,
      status: 'pending_admin',
    });
    createdMatches.push(doc);

    await FoundItem.updateOne(
      { _id: m.candidateId, status: 'available' },
      { $set: { status: 'matched' } }
    );
  }

  if (createdMatches.length > 0) {
    lostItem.status = 'match_pending_review';
    await lostItem.save();
  }

  return createdMatches;
}

module.exports = {
  matchFoundItemAgainstLostReports,
  matchLostItemAgainstFoundInventory,
};
