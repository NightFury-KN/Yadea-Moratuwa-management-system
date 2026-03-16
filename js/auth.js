// js/auth.js
// ── Auth guard — include on every protected page ──────────────────────────
// Must be loaded AFTER firebase-config.js (which initialises firebase).
// Redirects to login.html if the user is not signed in.
// Also provides signOut() used by the nav button.

const Auth = {
  // Call once per page. Redirects if not authed.
  // Calls callback(user) when auth is confirmed so the page can start loading.
  require(callback) {
    firebase.auth().onAuthStateChanged(user => {
      if (!user) {
        window.location.href = 'login.html';
      } else {
        if (callback) callback(user);
      }
    });
  },

  async signOut() {
    await firebase.auth().signOut();
    window.location.href = 'login.html';
  },

  currentUser() {
    return firebase.auth().currentUser;
  }
};