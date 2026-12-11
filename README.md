# Triply

A responsive trip-planning page with a purple glass interface, dark and light themes, Google sign-in through Firebase Authentication, and UID-scoped trip records in Firestore.

## Connect your Firebase project

1. In Firebase Console, open **Project settings → General → Your apps**. Register a **Web app** if you have not already, and copy its `apiKey`, `authDomain`, `projectId`, and `appId` values into `firebaseConfig` near the top of `app.js`.
2. Under **Authentication → Sign-in method**, enable **Google**. In **Authentication → Settings → Authorized domains**, add the host where you run the site (for local testing, `localhost`).
3. In **Firestore Database → Rules**, publish the contents of [`firestore.rules`](firestore.rules). The rules only allow a signed-in person to access trips inside their own `users/{uid}/trips` path.
4. Serve the folder from a local web server or deploy it to a static host. ES module imports and Firebase Auth popups need an HTTP(S) origin; opening the HTML file directly may not work.
5. Open the site, sign in with Google, fill in the five trip fields, then select **Let’s plan**. Trips save to `users/{your Firebase UID}/trips` and appear in the saved trips list.

The Firebase web config, including the web `apiKey`, identifies the project and is not a service-account secret. Keep service-account JSON and private keys out of the browser and repository. Firestore security rules, not the client configuration, protect the trip data.

## Local development

No build step is needed. From this folder, start a static server, for example `python -m http.server 8000`, and visit `http://localhost:8000`.
