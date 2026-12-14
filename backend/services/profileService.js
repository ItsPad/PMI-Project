const { getDb } = require('../config/firebase');
const { DEFAULT_PROFILES, DEFAULT_PROFILE_MAP } = require('../utils/defaults');
const { sanitizeAvatar } = require('../utils/avatarCatalog');

const USERS_COLLECTION = 'users';

// แคชในหน่วยความจำสั้นๆ (30 วินาที) เพื่อลดการอ่าน Firestore ซ้ำๆ
let profilesCache = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 30 * 1000;

function invalidateProfileCache() {
  profilesCache = null;
  cacheTimestamp = 0;
}

function normalizeUserDoc(id, data = {}) {
  const def = DEFAULT_PROFILE_MAP[id] || {
    id,
    displayName: id,
    emoji: '😊',
    role: 'สมาชิกครอบครัว',
    isAdmin: false,
    order: 99,
    avatar: {},
  };

  return {
    id,
    displayName: data.displayName || def.displayName,
    name: data.displayName || def.displayName, // backward compatibility
    emoji: data.emoji || def.emoji,
    role: typeof data.role === 'string' ? data.role : def.role,
    moodStatus: typeof data.moodStatus === 'string' ? data.moodStatus : '',
    isAdmin: typeof data.isAdmin === 'boolean' ? data.isAdmin : def.isAdmin,
    order: typeof data.order === 'number' ? data.order : def.order,
    avatar: sanitizeAvatar(data.avatar || def.avatar, def.avatar),
    unlockedItems: Array.isArray(data.unlockedItems) ? data.unlockedItems : [],
    lineUserId: data.lineUserId || '',
    reminderEnabled: data.reminderEnabled !== false,
    pushSubscriptions: Array.isArray(data.pushSubscriptions) ? data.pushSubscriptions : [],
    updatedAt: data.updatedAt || null,
  };
}

async function ensureDefaultProfilesSeeded() {
  const db = getDb();
  const snapshot = await db.collection(USERS_COLLECTION).get();
  const existingIds = new Set(snapshot.docs.map((d) => d.id));

  const batch = db.batch();
  let needsCommit = false;

  for (const def of DEFAULT_PROFILES) {
    if (!existingIds.has(def.id)) {
      const ref = db.collection(USERS_COLLECTION).doc(def.id);
      batch.set(ref, {
        displayName: def.displayName,
        emoji: def.emoji,
        role: def.role,
        isAdmin: def.isAdmin,
        order: def.order,
        avatar: def.avatar,
        unlockedItems: [],
        lineUserId: '',
        reminderEnabled: true,
        pushSubscriptions: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      needsCommit = true;
    }
  }

  if (needsCommit) {
    await batch.commit();
    console.log('✅ สร้างข้อมูลโปรไฟล์ครอบครัวเริ่มต้นใน Firestore เรียบร้อยแล้ว');
  }
}

async function getAllProfiles(forceRefresh = false) {
  if (!forceRefresh && profilesCache && Date.now() - cacheTimestamp < CACHE_TTL_MS) {
    return profilesCache;
  }

  const db = getDb();
  let snapshot = await db.collection(USERS_COLLECTION).get();

  if (snapshot.size < DEFAULT_PROFILES.length) {
    await ensureDefaultProfilesSeeded();
    snapshot = await db.collection(USERS_COLLECTION).get();
  }

  const profiles = snapshot.docs
    .map((doc) => normalizeUserDoc(doc.id, doc.data()))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  profilesCache = profiles;
  cacheTimestamp = Date.now();
  return profiles;
}

async function getProfileById(userId) {
  const profiles = await getAllProfiles();
  return profiles.find((p) => p.id === userId) || null;
}

async function getDisplayName(userId) {
  const profile = await getProfileById(userId);
  return profile?.displayName || DEFAULT_PROFILE_MAP[userId]?.displayName || userId;
}

async function updateProfile(userId, updates) {
  const db = getDb();
  const existing = await getProfileById(userId);
  if (!existing) {
    return null;
  }

  const payload = { updatedAt: new Date() };

  if (typeof updates.displayName === 'string') {
    const trimmed = updates.displayName.trim();
    if (trimmed.length < 1 || trimmed.length > 30) {
      throw new Error('ชื่อเล่นต้องมีความยาวระหว่าง 1 - 30 ตัวอักษร');
    }
    payload.displayName = trimmed;
  }

  if (typeof updates.role === 'string') {
    const trimmedRole = updates.role.trim();
    if (trimmedRole.length > 50) {
      throw new Error('คำอธิบายประจำตัวต้องไม่เกิน 50 ตัวอักษร');
    }
    payload.role = trimmedRole;
  }

  if (typeof updates.moodStatus === 'string') {
    payload.moodStatus = updates.moodStatus.trim().slice(0, 60);
  }

  if (updates.avatar && typeof updates.avatar === 'object') {
    payload.avatar = sanitizeAvatar(updates.avatar, existing.avatar);
  }

  if (typeof updates.lineUserId === 'string') {
    payload.lineUserId = updates.lineUserId.trim();
  }

  if (typeof updates.reminderEnabled === 'boolean') {
    payload.reminderEnabled = updates.reminderEnabled;
  }

  if (Array.isArray(updates.unlockedItems)) {
    const merged = Array.from(new Set([...(existing.unlockedItems || []), ...updates.unlockedItems]));
    payload.unlockedItems = merged;
  }

  await db.collection(USERS_COLLECTION).doc(userId).set(payload, { merge: true });
  invalidateProfileCache();
  return getProfileById(userId);
}

async function addPushSubscription(userId, subscription) {
  const db = getDb();
  const existing = await getProfileById(userId);
  if (!existing) return null;

  const currentSubs = existing.pushSubscriptions || [];
  const filtered = currentSubs.filter((s) => s.endpoint !== subscription.endpoint);
  filtered.push({
    endpoint: subscription.endpoint,
    keys: subscription.keys,
    addedAt: new Date().toISOString(),
  });

  // เก็บสูงสุด 5 เครื่องต่อคน
  const trimmed = filtered.slice(-5);

  await db.collection(USERS_COLLECTION).doc(userId).set(
    {
      pushSubscriptions: trimmed,
      updatedAt: new Date(),
    },
    { merge: true }
  );
  invalidateProfileCache();
  return trimmed.length;
}

// ลบข้อมูลอ่อนไหวก่อนส่งกลับหน้าสาธารณะ
function toPublicProfile(profile) {
  if (!profile) return null;
  return {
    id: profile.id,
    displayName: profile.displayName,
    name: profile.displayName,
    emoji: profile.emoji,
    role: profile.role,
    moodStatus: profile.moodStatus || '',
    isAdmin: profile.isAdmin,
    order: profile.order,
    avatar: profile.avatar,
    unlockedItems: profile.unlockedItems || [],
    reminderEnabled: profile.reminderEnabled,
    hasPushSubscription: (profile.pushSubscriptions || []).length > 0,
    hasLineLinked: Boolean(profile.lineUserId),
  };
}

module.exports = {
  getAllProfiles,
  getProfileById,
  getDisplayName,
  updateProfile,
  addPushSubscription,
  toPublicProfile,
  invalidateProfileCache,
};
