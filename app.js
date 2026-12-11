import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {
  addDoc, collection, deleteDoc, doc, getDoc, getFirestore, onSnapshot, orderBy,
  query, runTransaction, serverTimestamp, setDoc, updateDoc, where,
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyDo_wNP2ZE8S9KWtvhAp41K7WITin2MGak',
  authDomain: 'tripplanner-2ndtry.firebaseapp.com',
  projectId: 'tripplanner-2ndtry',
  appId: '1:272188567435:web:f86e7f8e218d605655498e',
  storageBucket: 'tripplanner-2ndtry.firebasestorage.app',
  messagingSenderId: '272188567435',
  measurementId: 'G-4NYP3010YR',
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
const $ = (selector) => document.querySelector(selector);
const themeToggle = $('#theme-toggle');
const menuToggle = $('#menu-toggle');
const navLinks = $('.nav-links');
const modal = $('#signin-modal');
const closeButton = $('.modal-close');
const form = $('#trip-form');
let currentUser = null;
let unsubs = [];
let memberships = new Map();
let publicTrips = [];
let ownedTrips = [];
let joinedTrips = [];

function setTheme(theme) {
  const light = theme === 'light';
  document.body.classList.toggle('light', light);
  themeToggle.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
  themeToggle.title = light ? 'Switch to dark mode' : 'Switch to light mode';
  themeToggle.innerHTML = light
    ? '<svg viewBox="0 0 24 24" fill="none"><path d="M20.5 15.3A8.5 8.5 0 0 1 8.7 3.5 8.5 8.5 0 1 0 20.5 15.3Z"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
}
setTheme(localStorage.getItem('triply-theme') || 'dark');
themeToggle.addEventListener('click', () => {
  const theme = document.body.classList.contains('light') ? 'dark' : 'light';
  setTheme(theme); localStorage.setItem('triply-theme', theme);
});

function showNotice(message, isError = false) {
  let notice = $('#app-notice');
  if (!notice) {
    notice = document.createElement('div'); notice.id = 'app-notice'; notice.className = 'app-notice';
    notice.setAttribute('role', 'status'); $('.shell').prepend(notice);
  }
  notice.textContent = message; notice.classList.toggle('error', isError); notice.hidden = false;
  clearTimeout(showNotice.timer); showNotice.timer = setTimeout(() => { notice.hidden = true; }, 6500);
}
function friendlyError(error) {
  const code = error?.code || '';
  if (code.includes('unauthorized-domain')) return 'Add this site’s host (for local testing, localhost) to Firebase Authentication → Settings → Authorized domains.';
  if (code.includes('popup-closed-by-user')) return 'The Google sign-in window was closed before you finished.';
  if (code.includes('popup-blocked')) return 'Your browser blocked the sign-in window. Allow popups for this site and try again.';
  if (code.includes('permission-denied')) return 'Firestore rules blocked this action. Publish the latest firestore.rules for trip membership features.';
  if (code.includes('not-found')) return 'That trip code was not found.';
  if (code.includes('already-exists')) return 'You have already joined this trip.';
  if (code.includes('failed-precondition')) return 'This trip is no longer available to join.';
  if (code.includes('auth/')) return `Google sign-in could not finish (${code}). Check Firebase Authentication.`;
  return error?.message || 'Something went wrong. Please try again.';
}
function openModal() { modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; closeButton.focus(); }
function closeModal() { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; }
document.querySelectorAll('[data-signin]').forEach((button) => button.addEventListener('click', openModal));
closeButton.addEventListener('click', closeModal);
modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
$('#google-signin').addEventListener('click', async () => {
  const button = $('#google-signin'); button.disabled = true;
  try { await signInWithPopup(auth, googleProvider); closeModal(); }
  catch (error) { showNotice(friendlyError(error), true); }
  finally { button.disabled = false; }
});

function makeElement(tag, className, text) {
  const element = document.createElement(tag); if (className) element.className = className;
  if (text !== undefined) element.textContent = text; return element;
}
function memberNames(trip, memberMap) {
  return Object.entries(memberMap || {}).map(([uid, member]) => ({ uid, ...member, isAdmin: uid === trip.adminUid }));
}
function renderMembers(tripId, trip, memberMap, isAdmin, card) {
  const list = makeElement('div', 'member-list');
  for (const member of memberNames(trip, memberMap)) {
    const row = makeElement('div', 'member-row');
    const name = makeElement('span', 'member-name', member.displayName || 'Trip member');
    row.append(name);
    if (member.isAdmin) row.append(makeElement('span', 'admin-tag', 'ADMIN'));
    if (isAdmin && !member.isAdmin) {
      const actions = makeElement('span', 'member-actions');
      const transfer = makeElement('button', 'mini-action', 'Make admin'); transfer.type = 'button';
      transfer.addEventListener('click', () => manageTrip(tripId, 'transfer', member.uid));
      const kick = makeElement('button', 'mini-action', 'Kick'); kick.type = 'button';
      kick.addEventListener('click', () => manageTrip(tripId, 'kick', member.uid));
      const ban = makeElement('button', 'mini-action danger-action', 'Ban'); ban.type = 'button';
      ban.addEventListener('click', () => manageTrip(tripId, 'ban', member.uid));
      actions.append(transfer, kick, ban); row.append(actions);
    }
    list.append(row);
  }
  card.append(list);
}
function tripCard(tripId, trip, context) {
  const card = makeElement('article', 'trip-item full-trip-card');
  const heading = makeElement('div', 'trip-card-heading');
  heading.append(makeElement('h4', '', trip.name));
  if (trip.visibility === 'public') heading.append(makeElement('span', 'public-tag', 'PUBLIC'));
  card.append(heading);
  card.append(makeElement('p', 'trip-route', `${trip.startPlace} → ${trip.endPlace}`));
  card.append(makeElement('span', 'trip-dates', `${trip.startDate} — ${trip.endDate}`));
  const names = memberNames(trip, trip.members);
  const creator = names.find((member) => member.uid === trip.adminUid);
  if (creator) {
    const creatorLine = makeElement('div', 'creator-line', `Created by ${creator.displayName || 'Trip member'}`);
    creatorLine.append(makeElement('span', 'admin-tag', 'ADMIN')); card.append(creatorLine);
  }
  if (context === 'owned' || context === 'joined') renderMembers(tripId, trip, trip.members, context === 'owned', card);
  const controls = makeElement('div', 'trip-controls');
  const isMember = Boolean(currentUser && trip.members?.[currentUser.uid]);
  if (context === 'public' && !isMember) {
    const join = makeElement('button', 'join-trip-btn', 'Join trip ↗'); join.type = 'button';
    join.addEventListener('click', () => joinTrip(tripId)); controls.append(join);
  }
  if (context === 'owned' || context === 'joined') {
    if (context === 'owned') {
      const code = makeElement('span', 'join-code-badge', `CODE ${trip.joinCode || '—'}`);
      const copy = makeElement('button', 'mini-action', 'Copy code'); copy.type = 'button';
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(trip.joinCode); showNotice('Private trip code copied.'); }
        catch { showNotice(`Trip code: ${trip.joinCode}`); }
      }); controls.append(code, copy);
      const disband = makeElement('button', 'mini-action danger-action', 'Disband trip'); disband.type = 'button';
      disband.addEventListener('click', () => manageTrip(tripId, 'disband')); controls.append(disband);
    } else {
      const leave = makeElement('button', 'mini-action danger-action', 'Leave trip'); leave.type = 'button';
      leave.addEventListener('click', () => manageTrip(tripId, 'leave')); controls.append(leave);
    }
  }
  if (controls.childElementCount) card.append(controls);
  return card;
}
function paintList(selector, cards, emptyMessage) {
  const list = $(selector); list.replaceChildren();
  if (!cards.length) { list.append(makeElement('p', 'empty-trips', emptyMessage)); return; }
  for (const card of cards) list.append(card);
}
function renderAll() {
  paintList('#public-list', publicTrips.filter((trip) => trip.data.visibility === 'public').map((trip) => tripCard(trip.id, trip.data, 'public')), 'No public trips yet. Start one and invite the world along.');
  paintList('#trips-list', ownedTrips.map((trip) => tripCard(trip.id, trip.data, 'owned')), 'Your first adventure is waiting to be named.');
  paintList('#joined-list', joinedTrips.map((trip) => tripCard(trip.id, trip.data, 'joined')), 'You haven’t joined any trips yet.');
}

async function joinTrip(tripId) {
  if (!currentUser) { openModal(); return; }
  try {
    await runTransaction(db, async (transaction) => {
      const ref = doc(db, 'trips', tripId); const snapshot = await transaction.get(ref);
      if (!snapshot.exists()) throw new Error('Trip no longer exists.');
      const trip = snapshot.data();
      if (trip.visibility !== 'public') throw new Error('This trip is private. Join with its code instead.');
      if (trip.banned?.[currentUser.uid]) throw new Error('You can’t join this trip.');
      if (trip.members?.[currentUser.uid]) throw new Error('You have already joined this trip.');
      transaction.update(ref, { [`members.${currentUser.uid}`]: { displayName: currentUser.displayName || currentUser.email || 'Trip member', joinedAt: new Date().toISOString() } });
      transaction.set(doc(db, 'users', currentUser.uid, 'memberships', tripId), { joinedAt: serverTimestamp() });
    });
    showNotice('You joined the trip. Say hello to the crew!');
  } catch (error) { showNotice(friendlyError(error), true); }
}
async function joinPrivateByCode(code) {
  const indexRef = doc(db, 'tripCodes', code);
  const indexSnap = await getDoc(indexRef);
  if (!indexSnap.exists()) throw new Error('That trip code was not found.');
  const tripRef = doc(db, 'trips', indexSnap.data().tripId);
  await runTransaction(db, async (transaction) => {
    const tripSnap = await transaction.get(tripRef);
    if (!tripSnap.exists() || tripSnap.data().visibility !== 'private' || tripSnap.data().joinCode !== code) throw new Error('This trip is no longer available to join.');
    const trip = tripSnap.data();
    if (trip.banned?.[currentUser.uid]) throw new Error('You can’t join this trip.');
    if (trip.members?.[currentUser.uid]) throw new Error('You have already joined this trip.');
    transaction.update(tripRef, { [`members.${currentUser.uid}`]: { displayName: currentUser.displayName || currentUser.email || 'Trip member', joinedAt: new Date().toISOString() } });
    transaction.set(doc(db, 'users', currentUser.uid, 'memberships', tripRef.id), { joinedAt: serverTimestamp() });
  });
  showNotice('Private trip joined. You’re in!');
}
$('#join-code-form').addEventListener('submit', async (event) => {
  event.preventDefault(); if (!currentUser) { openModal(); return; }
  const code = $('#join-code').value.trim();
  if (!/^\d{12}$/.test(code)) { showNotice('Enter the full 12-digit trip code.', true); return; }
  try { await joinPrivateByCode(code); event.target.reset(); }
  catch (error) { showNotice(friendlyError(error), true); }
});

async function manageTrip(tripId, action, targetUid) {
  if (!currentUser) return;
  try {
    const tripRef = doc(db, 'trips', tripId);
    if (action === 'disband') {
      const tripSnap = await getDoc(tripRef);
      if (!tripSnap.exists() || tripSnap.data().adminUid !== currentUser.uid) throw new Error('Only the trip admin can disband this trip.');
      const confirmed = window.confirm('Disband this trip for everyone? This cannot be undone.');
      if (!confirmed) return;
      await runTransaction(db, async (transaction) => {
        const snap = await transaction.get(tripRef);
        if (!snap.exists() || snap.data().adminUid !== currentUser.uid) throw new Error('Only the trip admin can disband this trip.');
        if (snap.data().joinCode) transaction.delete(doc(db, 'tripCodes', snap.data().joinCode));
        transaction.delete(tripRef);
      });
      showNotice('Trip disbanded.'); return;
    }
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(tripRef);
      if (!snap.exists()) throw new Error('This trip is no longer available.');
      const trip = snap.data(); const memberMap = { ...(trip.members || {}) };
      if (action === 'leave') {
        if (trip.adminUid === currentUser.uid) throw new Error('Transfer admin powers before leaving your trip.');
        if (!memberMap[currentUser.uid]) throw new Error('You are not a member of this trip.');
        delete memberMap[currentUser.uid]; transaction.update(tripRef, { members: memberMap });
        transaction.delete(doc(db, 'users', currentUser.uid, 'memberships', tripId)); return;
      }
      if (trip.adminUid !== currentUser.uid) throw new Error('Only the trip admin can manage members.');
      if (!memberMap[targetUid]) throw new Error('That user is no longer a trip member.');
      if (action === 'transfer') {
        transaction.update(tripRef, { adminUid: targetUid });
        transaction.set(doc(db, 'users', targetUid, 'memberships', tripId), { joinedAt: serverTimestamp() }); return;
      }
      delete memberMap[targetUid];
      const update = { members: memberMap };
      if (action === 'ban') update[`banned.${targetUid}`] = true;
      transaction.update(tripRef, update);
      transaction.delete(doc(db, 'users', targetUid, 'memberships', tripId));
    });
    const message = { leave: 'You left the trip.', kick: 'Member removed from the trip.', ban: 'Member removed and blocked from rejoining.', transfer: 'Admin powers transferred.' };
    showNotice(message[action] || 'Trip updated.');
  } catch (error) { showNotice(friendlyError(error), true); }
}

function stopListeners() { for (const unsubscribe of unsubs) unsubscribe(); unsubs = []; }
function setSignedIn(user) {
  currentUser = user;
  const signedIn = Boolean(user);
  document.querySelectorAll('[data-signin]').forEach((button) => { button.hidden = signedIn; });
  $('#account-button').hidden = !signedIn;
  $('#signed-in-name').textContent = user?.displayName || user?.email || '';
  $('#gate-title').textContent = signedIn ? 'Looking good. Where to?' : 'First, make it yours.';
  $('#gate-copy').textContent = signedIn ? 'Your trips are private to your account. Add the details and let the daydreaming begin.' : 'Sign in with Google to start sketching your next trip. Your plans stay yours, wherever you go.';
  $('#lock-emblem').textContent = signedIn ? '✳' : '⌑';
  $('#planner-fields').querySelectorAll('input,select,button').forEach((element) => { element.disabled = !signedIn; });
  $('#planner-fields').querySelectorAll('.lock-small').forEach((element) => { element.hidden = signedIn; });
  $('#saved-trips').hidden = !signedIn; $('#joined-trips').hidden = !signedIn;
  stopListeners(); ownedTrips = []; joinedTrips = []; memberships.clear();
  if (signedIn) {
    unsubs.push(onSnapshot(query(collection(db, 'trips'), where('adminUid', '==', user.uid)), (snapshot) => {
      ownedTrips = snapshot.docs.map((item) => ({ id: item.id, data: item.data() })); renderAll();
    }, (error) => showNotice(friendlyError(error), true)));
    unsubs.push(onSnapshot(query(collection(db, 'users', user.uid, 'memberships')), async (snapshot) => {
      const ids = snapshot.docs.map((item) => item.id);
      const results = await Promise.all(ids.map(async (id) => { const trip = await getDoc(doc(db, 'trips', id)); return trip.exists() ? { id, data: trip.data() } : null; }));
      joinedTrips = results.filter((entry) => entry && entry.data.adminUid !== user.uid); renderAll();
    }, (error) => showNotice(friendlyError(error), true)));
  } else { renderAll(); }
}

unsubs.push(onSnapshot(query(collection(db, 'trips'), where('visibility', '==', 'public')), (snapshot) => {
  publicTrips = snapshot.docs.map((item) => ({ id: item.id, data: item.data() })); renderAll();
}, (error) => showNotice(friendlyError(error), true)));
onAuthStateChanged(auth, setSignedIn);

form.addEventListener('submit', async (event) => {
  event.preventDefault(); if (!currentUser) { openModal(); return; }
  const data = new FormData(form); const startDate = data.get('startDate'); const endDate = data.get('endDate');
  if (endDate < startDate) { showNotice('Your return date needs to be on or after your departure date.', true); return; }
  const button = $('#save-trip'); button.disabled = true;
  try {
    let code;
    let tripRef;
    for (let attempt = 0; attempt < 5; attempt++) {
      code = String(Math.floor(100000000000 + Math.random() * 900000000000));
      tripRef = doc(collection(db, 'trips'));
      const codeRef = doc(db, 'tripCodes', code);
      try {
        await runTransaction(db, async (transaction) => {
          const existing = await transaction.get(codeRef);
          if (existing.exists()) throw new Error('CODE_COLLISION');
          const displayName = currentUser.displayName || currentUser.email || 'Trip creator';
          const tripData = {
            name: data.get('name').trim(), startPlace: data.get('startPlace').trim(), endPlace: data.get('endPlace').trim(),
            startDate, endDate, visibility: data.get('visibility'), adminUid: currentUser.uid, joinCode: code,
            members: { [currentUser.uid]: { displayName, joinedAt: new Date().toISOString() } }, banned: {}, createdAt: serverTimestamp(),
          };
          transaction.set(tripRef, tripData);
          transaction.set(codeRef, { tripId: tripRef.id, createdAt: serverTimestamp() });
          transaction.set(doc(db, 'users', currentUser.uid, 'memberships', tripRef.id), { joinedAt: serverTimestamp() });
        });
        break;
      } catch (error) { if (error.message !== 'CODE_COLLISION' || attempt === 4) throw error; }
    }
    form.reset();
    if (data.get('visibility') === 'private') showNotice(`Trip created. Private join code: ${code}`);
    else showNotice('Public trip created. It’s now open for others to join.');
  } catch (error) { showNotice(friendlyError(error), true); }
  finally { button.disabled = false; }
});

$('#account-button').addEventListener('click', async () => {
  try { await signOut(auth); showNotice('You’re signed out. Your trips will be here when you return.'); }
  catch (error) { showNotice(friendlyError(error), true); }
});
menuToggle.addEventListener('click', () => {
  const open = navLinks.classList.toggle('menu-open'); menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});
navLinks.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => navLinks.classList.remove('menu-open')));
