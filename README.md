# Triply

A responsive TripPlanning landing page with a purple glass interface, light and dark themes, and a sign-in-first trip form.

## Run locally

Open `index.html` in a browser or serve this folder with any static web server.

## Connect Google sign-in

The sign-in dialog is deliberately gated until a Google OAuth client ID is provided. The browser code can start Google's authorization-code flow, but an authorization code must be exchanged on a trusted server. A production app also needs server-side session validation and a database that associates each trip with the verified Google account.

After creating a Google OAuth 2.0 Web application client and configuring its authorized JavaScript origin and redirect URI, add the client ID as a meta tag in `index.html`:

```html
<meta name="google-client-id" content="YOUR_GOOGLE_OAUTH_CLIENT_ID" />
```

Keep the OAuth client secret on the server. Do not put it in this page or in `app.js`. The sign-in button remains inactive until the client ID exists. The current page does not store trip data or claim to authenticate a user on its own.

## Create trips

Trip creation requires a backend endpoint and signed-in session. The page includes the requested trip name, start place, destination, departure date, and return date fields as a locked preview for the sign-in-first flow. Enable and submit these fields only after the server verifies the user's session; validate dates and save trips under that verified user ID.
