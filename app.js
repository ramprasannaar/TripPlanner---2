import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {
  addDoc,
  collection,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';

// Firebase Console → Project settings → General → Your apps → Web app config.
// Firebase's web apiKey is expected to be public; never put service-account credentials here.
const firebaseConfig = {
  apiKey: 'AIzaSyDo_wNP2ZE8S9KWtvhAp41K7WITin2MGak',
  authDomain: 'tripplanner-2ndtry.firebaseapp.com',
  projectId: 'tripplanner-2ndtry',
  appId: '1:272188567435:web:f86e7f8e218d605655498e',
  storageBucket: 'tripplanner-2ndtry.firebasestorage.app',
  messagingSenderId: '272188567435',
  measurementId: 'G-4NYP3010YR',
};
const firebaseReady = true;
const app = initializeApp(firebaseConfig);
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;
const googleProvider = new GoogleAuthProvider();

const themeToggle = document.querySelector('#theme-toggle');
const menuToggle = document.querySelector('#menu-toggle');
const navLinks = document.querySelector('.nav-links');
const modal = document.querySelector('#signin-modal');
const closeButton = document.querySelector('.modal-close');
const googleButton = document.querySelector('#google-signin');
const form = document.querySelector('#trip-form');
const tripsList = document.querySelector('#trips-list');
const accountButton = document.querySelector('#account-button');
let unsubscribeTrips = null;

function setTheme(theme) {
  const light = theme === 'light';
  document.body.classList.toggle('light', light);
  themeToggle.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
  themeToggle.title = light ? 'Switch to dark mode' : 'Switch to light mode';
  themeToggle.innerHTML = light
    ? '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.5 15.3A8.5 8.5 0 0 1 8.7 3.5 8.5 8.5 0 1 0 20.5 15.3Z"/></svg>'
    : '<svg class="sun-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
}

setTheme(localStorage.getItem('triply-theme') || 'dark');
themeToggle.addEventListener('click', () => {
  const next = document.body.classList.contains('light') ? 'dark' : 'light';
  setTheme(next);
  localStorage.setItem('triply-theme', next);
});

function openModal() {
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  closeButton.focus();
}
function closeModal() {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}
function showNotice(message, isError = false) {
  let notice = document.querySelector('#app-notice');
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'app-notice';
    notice.className = 'app-notice';
    notice.setAttribute('role', 'status');
    document.querySelector('.shell').prepend(notice);
  }
  notice.textContent = message;
  notice.classList.toggle('error', isError);
  notice.hidden = false;
  window.clearTimeout(showNotice.timer);
  showNotice.timer = window.setTimeout(() => { notice.hidden = true; }, 6500);
}
function friendlyError(error) {
  const code = error?.code || '';
  if (code.includes('unauthorized-domain')) return 'Add this site’s host (for local testing, localhost) to Firebase Authentication → Settings → Authorized domains.';
  if (code.includes('popup-closed-by-user')) return 'The Google sign-in window was closed before you finished.';
  if (code.includes('popup-blocked')) return 'Your browser blocked the sign-in window. Allow popups for this site and try again.';
  if (code.includes('permission-denied')) return 'Firestore rules blocked this request. Check that your rules allow each signed-in user to access only their own trips.';
  if (code.includes('operation-not-allowed')) return 'Enable Google as a provider in Firebase Authentication → Sign-in method.';
  if (code.includes('auth/')) return `Google sign-in could not finish (${code}). Check the Firebase Authentication setup.`;
  return error?.message || 'Something went wrong. Check the Firebase setup and try again.';
}

document.querySelectorAll('[data-signin]').forEach((button) => button.addEventListener('click', () => firebaseReady ? openModal() : showNotice('Add your Firebase web app config in app.js to enable sign-in.', true)));
closeButton.addEventListener('click', closeModal);
modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && modal.classList.contains('open')) closeModal(); });

googleButton.addEventListener('click', async () => {
  if (!firebaseReady) {
    showNotice('Add your Firebase web app config in app.js first.', true);
    return;
  }
  googleButton.disabled = true;
  googleButton.setAttribute('aria-busy', 'true');
  try {
    await signInWithPopup(auth, googleProvider);
    closeModal();
  } catch (error) {
    showNotice(friendlyError(error), true);
  } finally {
    googleButton.disabled = false;
    googleButton.removeAttribute('aria-busy');
  }
});

function renderTrips(snapshot) {
  tripsList.replaceChildren();
  if (snapshot.empty) {
    tripsList.innerHTML = '<p class="empty-trips">Your first adventure is waiting to be named.</p>';
    return;
  }
  snapshot.forEach((tripDoc) => {
    const trip = tripDoc.data();
    const card = document.createElement('article');
    card.className = 'trip-item';
    const title = document.createElement('h4');
    title.textContent = trip.name;
    const route = document.createElement('p');
    route.textContent = `${trip.startPlace} → ${trip.endPlace}`;
    const dates = document.createElement('span');
    dates.textContent = `${trip.startDate} — ${trip.endDate}`;
    card.append(title, route, dates);
    tripsList.append(card);
  });
}

function updateAccount(user) {
  const signedIn = Boolean(user);
  document.querySelectorAll('[data-signin]').forEach((button) => {
    button.hidden = signedIn;
  });
  accountButton.hidden = !signedIn;
  document.querySelector('#signed-in-name').textContent = user?.displayName || user?.email || '';
  document.querySelector('#gate-title').textContent = signedIn ? 'Looking good. Where to?' : 'First, make it yours.';
  document.querySelector('#gate-copy').textContent = signedIn
    ? 'Your trips are private to your account. Add the details and let the daydreaming begin.'
    : 'Sign in with Google to start sketching your next trip. Your plans stay yours, wherever you go.';
  document.querySelector('#lock-emblem').innerHTML = signedIn
    ? '<span aria-hidden="true">✳</span>'
    : '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="3" stroke="currentColor" stroke-width="1.6"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  document.querySelectorAll('#planner-fields input').forEach((input) => { input.disabled = !signedIn; });
  document.querySelectorAll('#planner-fields .lock-small').forEach((icon) => { icon.hidden = signedIn; });
  document.querySelector('#save-trip').disabled = !signedIn;
  document.querySelector('#saved-trips').hidden = !signedIn;
  if (unsubscribeTrips) unsubscribeTrips();
  unsubscribeTrips = null;
  if (!signedIn) {
    tripsList.replaceChildren();
    return;
  }
  const tripsQuery = query(collection(db, 'users', user.uid, 'trips'), orderBy('createdAt', 'desc'));
  unsubscribeTrips = onSnapshot(tripsQuery, renderTrips, (error) => showNotice(friendlyError(error), true));
}

if (auth) onAuthStateChanged(auth, updateAccount);
else updateAccount(null);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const user = auth?.currentUser;
  if (!user) {
    openModal();
    return;
  }
  const data = new FormData(form);
  const startDate = data.get('startDate');
  const endDate = data.get('endDate');
  if (endDate < startDate) {
    showNotice('Your return date needs to be on or after your departure date.', true);
    return;
  }
  const saveButton = document.querySelector('#save-trip');
  saveButton.disabled = true;
  try {
    await addDoc(collection(db, 'users', user.uid, 'trips'), {
      name: data.get('name').trim(),
      startPlace: data.get('startPlace').trim(),
      endPlace: data.get('endPlace').trim(),
      startDate,
      endDate,
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    });
    form.reset();
    showNotice('Trip saved. That someday is looking closer.');
  } catch (error) {
    showNotice(friendlyError(error), true);
  } finally {
    saveButton.disabled = false;
  }
});

accountButton.addEventListener('click', async () => {
  try {
    await signOut(auth);
    showNotice('You’re signed out. Your trips will be here when you return.');
  } catch (error) {
    showNotice(friendlyError(error), true);
  }
});

menuToggle.addEventListener('click', () => {
  const open = navLinks.classList.toggle('menu-open');
  menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});
navLinks.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => navLinks.classList.remove('menu-open')));
