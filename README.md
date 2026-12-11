# Triply

A responsive trip-planning page with a purple glass interface, dark and light themes, Google sign-in through Firebase Authentication, and public or private group trips in Firestore.

## Connect your Firebase project

1. In Firebase Console, open **Project settings → General → Your apps**. Register a **Web app** if you have not already, and copy its `apiKey`, `authDomain`, `projectId`, and `appId` values into `firebaseConfig` near the top of `app.js`.
2. Under **Authentication → Sign-in method**, enable **Google**. In **Authentication → Settings → Authorized domains**, add the host where you run the site (for local testing, `localhost`).
3. In **Firestore Database → Rules**, publish the contents of [`firestore.rules`](firestore.rules). Public trip details are readable for the public listings; private trip details are readable only by trip members. Rules protect membership changes, private trip codes, and admin actions.
4. Serve the folder from a local web server or deploy it to a static host. ES module imports and Firebase Auth popups need an HTTP(S) origin; opening the HTML file directly may not work.
5. Open the site and sign in with Google. Set visibility to **Public** to list the trip on the home page, or **Private** to share its unique 12-digit code. Members can join public trips or use the private code. The creator is the admin and can remove or ban members, transfer admin, or disband the trip. Members can leave.

Trips are stored in the top-level `trips` collection. The `tripCodes` collection reserves unique 12-digit codes, while `users/{uid}/memberships/{tripId}` indexes trips for each member.

The Firebase web config, including the web `apiKey`, identifies the project and is not a service-account secret. Keep service-account JSON and private keys out of the browser and repository. Firestore security rules, not the client configuration, protect the trip data.

## Local development

No build step is needed. From this folder, start a static server, for example `python -m http.server 8000`, and visit `http://localhost:8000`.
