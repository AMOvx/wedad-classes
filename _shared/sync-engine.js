/* Wedad Classroom Studio — Dual-Mode Real-Time Sync Engine
 *
 * Mode 1 (Cloud): Firebase Realtime Database + Firebase Auth (loaded lazily from official gstatic CDN).
 *   - Students join silently via Anonymous Auth -> isolated path /classes/{classId}/sessions/{session}/students/{uid}
 *   - Teacher signs in with Google or Email/Password -> verified against TEACHER_EMAIL
 *   - Automatic presence (onDisconnect) + offline localStorage backup
 *
 * Mode 2 (Local Preview): When Firebase keys are not yet added, syncs in real time across
 *   browser tabs via BroadcastChannel + localStorage so you can test Student & Teacher side-by-side.
 */

import { FIREBASE_CONFIG, TEACHER_EMAIL, isFirebaseConfigured } from './firebase-config.js';

const FB_VERSION = '11.6.0';
const CHANNEL_NAME = 'wedad_classroom_studio_v1';
const LOCAL_DB_PREFIX = 'wedad_studio_db_';
const STUDENT_ID_KEY = 'wedad_studio_local_uid';

let fbModules = null;
let fbApp = null;
let fbAuth = null;
let fbDb = null;

async function initFirebase() {
  if (fbApp) return { app: fbApp, auth: fbAuth, db: fbDb, ...fbModules };
  const [appMod, authMod, dbMod] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-database.js`)
  ]);
  fbModules = { appMod, authMod, dbMod };
  fbApp = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
  fbAuth = authMod.getAuth(fbApp);
  fbDb = dbMod.getDatabase(fbApp);
  return { app: fbApp, auth: fbAuth, db: fbDb, ...fbModules };
}

function sanitizeKey(str) {
  return String(str || 'main')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'main';
}

/* ---------- Local Preview Storage Engine (BroadcastChannel + localStorage) ---------- */
function readLocalSession(classId, sessionId) {
  try {
    const raw = localStorage.getItem(`${LOCAL_DB_PREFIX}${classId}__${sessionId}`);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { students: {}, control: { paused: false, lockedSlide: null }, feedback: {} };
}

function writeLocalSession(classId, sessionId, data, channel) {
  const key = `${LOCAL_DB_PREFIX}${classId}__${sessionId}`;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {}
  if (channel) {
    channel.postMessage({ type: 'session-update', classId, sessionId });
  }
}

function getOrCreateLocalUid(classId, sessionId) {
  const scoped = `${STUDENT_ID_KEY}_${classId}_${sessionId}`;
  try {
    let uid = sessionStorage.getItem(scoped);
    if (!uid) {
      uid = 'stu_' + Math.random().toString(36).slice(2, 10);
      sessionStorage.setItem(scoped, uid);
    }
    return uid;
  } catch {
    return 'stu_' + Math.random().toString(36).slice(2, 10);
  }
}

/* ---------- Public Sync Client Factory ---------- */
export function createSyncEngine(classId, rawSessionId = 'main') {
  const sessionId = sanitizeKey(rawSessionId);
  const cloud = isFirebaseConfigured();
  const channel = !cloud && 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL_NAME) : null;

  const basePath = `classes/${sanitizeKey(classId)}/sessions/${sessionId}`;

  return {
    isCloud: cloud,
    classId: sanitizeKey(classId),
    sessionId,
    teacherEmail: TEACHER_EMAIL,

    /* ----- Student Auth & Persistence ----- */
    async connectStudent(studentName) {
      const cleanName = String(studentName || '').trim().slice(0, 80);
      if (!cleanName) throw new Error('Name required');

      if (!cloud) {
        const uid = getOrCreateLocalUid(this.classId, sessionId);
        const state = readLocalSession(this.classId, sessionId);
        const existing = state.students[uid] || { answers: {}, currentSlide: 0 };
        state.students[uid] = {
          ...existing,
          name: cleanName,
          online: true,
          joinedAt: existing.joinedAt || Date.now(),
          updatedAt: Date.now()
        };
        writeLocalSession(this.classId, sessionId, state, channel);

        const markOffline = () => {
          const cur = readLocalSession(this.classId, sessionId);
          if (cur.students[uid]) {
            cur.students[uid].online = false;
            cur.students[uid].updatedAt = Date.now();
            writeLocalSession(this.classId, sessionId, cur, channel);
          }
        };
        window.addEventListener('beforeunload', markOffline, { once: true });
        return { uid, existing: state.students[uid] };
      }

      const { auth, db, authMod, dbMod } = await initFirebase();
      let user = auth.currentUser;
      if (!user) {
        const cred = await authMod.signInAnonymously(auth);
        user = cred.user;
      }
      const uid = user.uid;
      const studentRef = dbMod.ref(db, `${basePath}/students/${uid}`);
      const snap = await dbMod.get(studentRef);
      const existing = snap.exists() ? snap.val() : { answers: {}, currentSlide: 0 };

      await dbMod.update(studentRef, {
        name: cleanName,
        online: true,
        joinedAt: existing.joinedAt || Date.now(),
        updatedAt: Date.now()
      });

      dbMod.onDisconnect(studentRef).update({
        online: false,
        updatedAt: Date.now()
      });

      return { uid, existing };
    },

    async saveStudentPatch(uid, patch) {
      const safePatch = { ...patch, updatedAt: Date.now(), online: true };
      if (!cloud) {
        const state = readLocalSession(this.classId, sessionId);
        const cur = state.students[uid] || { answers: {} };
        const merged = {
          ...cur,
          ...safePatch,
          answers: patch.answers ? { ...(cur.answers || {}), ...patch.answers } : (cur.answers || {})
        };
        state.students[uid] = merged;
        writeLocalSession(this.classId, sessionId, state, channel);
        return;
      }

      const { db, dbMod } = await initFirebase();
      const updates = {};
      for (const [k, v] of Object.entries(safePatch)) {
        if (k === 'answers' && v && typeof v === 'object') {
          for (const [qid, val] of Object.entries(v)) {
            updates[`${basePath}/students/${uid}/answers/${qid}`] = val;
          }
        } else {
          updates[`${basePath}/students/${uid}/${k}`] = v;
        }
      }
      await dbMod.update(dbMod.ref(db), updates);
    },

    subscribeStudentSignals(uid, { onControl, onFeedback }) {
      if (!cloud) {
        const emit = () => {
          const state = readLocalSession(this.classId, sessionId);
          onControl?.(state.control || { paused: false, lockedSlide: null });
          onFeedback?.(state.feedback?.[uid] || {});
        };
        emit();
        const onMsg = (ev) => {
          if (ev.data?.classId === this.classId && ev.data?.sessionId === sessionId) emit();
        };
        const onStorage = (ev) => {
          if (ev.key === `${LOCAL_DB_PREFIX}${this.classId}__${sessionId}`) emit();
        };
        channel?.addEventListener('message', onMsg);
        window.addEventListener('storage', onStorage);
        return () => {
          channel?.removeEventListener('message', onMsg);
          window.removeEventListener('storage', onStorage);
        };
      }

      let unsubControl = () => {};
      let unsubFeedback = () => {};
      let active = true;

      initFirebase().then(({ db, dbMod }) => {
        if (!active) return;
        unsubControl = dbMod.onValue(dbMod.ref(db, `${basePath}/control`), (snap) => {
          onControl?.(snap.val() || { paused: false, lockedSlide: null });
        });
        unsubFeedback = dbMod.onValue(dbMod.ref(db, `${basePath}/feedback/${uid}`), (snap) => {
          onFeedback?.(snap.val() || {});
        });
      });

      return () => {
        active = false;
        unsubControl();
        unsubFeedback();
      };
    },

    /* ----- Teacher Auth & Live Monitoring ----- */
    async getTeacherAuthState(onChange) {
      if (!cloud) {
        onChange({ isTeacher: true, email: TEACHER_EMAIL, preview: true });
        return () => {};
      }
      const { auth, authMod } = await initFirebase();
      return authMod.onAuthStateChanged(auth, (user) => {
        const email = user?.email?.toLowerCase() || '';
        const isTeacher = Boolean(user && !user.isAnonymous && email === TEACHER_EMAIL.toLowerCase());
        onChange({ isTeacher, email, user, preview: false });
      });
    },

    async signInTeacherGoogle() {
      if (!cloud) return { isTeacher: true, email: TEACHER_EMAIL };
      const { auth, authMod } = await initFirebase();
      const provider = new authMod.GoogleAuthProvider();
      provider.setCustomParameters({ login_hint: TEACHER_EMAIL, prompt: 'select_account' });
      const res = await authMod.signInWithPopup(auth, provider);
      const email = res.user?.email?.toLowerCase() || '';
      if (email !== TEACHER_EMAIL.toLowerCase()) {
        await authMod.signOut(auth);
        throw new Error('UNAUTHORIZED');
      }
      return { isTeacher: true, email };
    },

    async signInTeacherEmail(email, password) {
      if (!cloud) return { isTeacher: true, email: TEACHER_EMAIL };
      const { auth, authMod } = await initFirebase();
      const res = await authMod.signInWithEmailAndPassword(auth, email.trim(), password);
      if (res.user?.email?.toLowerCase() !== TEACHER_EMAIL.toLowerCase()) {
        await authMod.signOut(auth);
        throw new Error('UNAUTHORIZED');
      }
      return { isTeacher: true, email: res.user.email };
    },

    async signOutTeacher() {
      if (!cloud) return;
      const { auth, authMod } = await initFirebase();
      await authMod.signOut(auth);
    },

    subscribeTeacherSession(onData) {
      if (!cloud) {
        const emit = () => onData(readLocalSession(this.classId, sessionId));
        emit();
        const onMsg = (ev) => {
          if (ev.data?.classId === this.classId && ev.data?.sessionId === sessionId) emit();
        };
        const onStorage = (ev) => {
          if (ev.key === `${LOCAL_DB_PREFIX}${this.classId}__${sessionId}`) emit();
        };
        channel?.addEventListener('message', onMsg);
        window.addEventListener('storage', onStorage);
        return () => {
          channel?.removeEventListener('message', onMsg);
          window.removeEventListener('storage', onStorage);
        };
      }

      let unsub = () => {};
      let active = true;
      initFirebase().then(({ db, dbMod }) => {
        if (!active) return;
        unsub = dbMod.onValue(dbMod.ref(db, basePath), (snap) => {
          const val = snap.val() || {};
          onData({
            students: val.students || {},
            control: val.control || { paused: false, lockedSlide: null },
            feedback: val.feedback || {}
          });
        });
      });
      return () => {
        active = false;
        unsub();
      };
    },

    async updateControl(patch) {
      const next = { ...patch, updatedAt: Date.now() };
      if (!cloud) {
        const state = readLocalSession(this.classId, sessionId);
        state.control = { ...(state.control || {}), ...next };
        writeLocalSession(this.classId, sessionId, state, channel);
        return;
      }
      const { db, dbMod } = await initFirebase();
      await dbMod.update(dbMod.ref(db, `${basePath}/control`), next);
    },

    async sendTeacherFeedback(studentUid, questionId, { note, status }) {
      const payload = {
        note: String(note || '').trim(),
        status: status || 'reviewed',
        updatedAt: Date.now()
      };
      if (!cloud) {
        const state = readLocalSession(this.classId, sessionId);
        state.feedback = state.feedback || {};
        state.feedback[studentUid] = state.feedback[studentUid] || {};
        state.feedback[studentUid][questionId] = payload;
        writeLocalSession(this.classId, sessionId, state, channel);
        return;
      }
      const { db, dbMod } = await initFirebase();
      await dbMod.set(dbMod.ref(db, `${basePath}/feedback/${studentUid}/${questionId}`), payload);
    },

    async clearStudentHelp(studentUid) {
      if (!cloud) {
        const state = readLocalSession(this.classId, sessionId);
        if (state.students[studentUid]) {
          state.students[studentUid].needsHelp = false;
          writeLocalSession(this.classId, sessionId, state, channel);
        }
        return;
      }
      const { db, dbMod } = await initFirebase();
      await dbMod.update(dbMod.ref(db, `${basePath}/students/${studentUid}`), { needsHelp: false });
    },

    destroy() {
      channel?.close();
    }
  };
}
