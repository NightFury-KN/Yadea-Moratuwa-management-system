// js/store.js
// ── Firebase-backed data layer ────────────────────────────────────────────────
// Depends on firebase-config.js being loaded first (db, storage, RECORDS_COL,
// ADVANCES_COL are defined there).
//
// Public API matches the old localStorage API exactly so no HTML file needs
// to change, except calls are now async and return Promises.

// ── INVOICE / SHOP RECORDS ───────────────────────────────────────────────────
const Store = {

  // Returns all records, newest first
  async getAll() {
    const snap = await RECORDS_COL.orderBy('createdAt', 'desc').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  // Add a new record — returns the saved record with its Firestore id
  async add(data) {
    data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
    data.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
    const ref = await RECORDS_COL.add(data);
    const snap = await ref.get();
    return { id: snap.id, ...snap.data() };
  },

  // Partial update — pass only the fields that changed
  async update(id, changes) {
    changes.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
    await RECORDS_COL.doc(id).update(changes);
    const snap = await RECORDS_COL.doc(id).get();
    return { id: snap.id, ...snap.data() };
  },

  async getById(id) {
    const snap = await RECORDS_COL.doc(id).get();
    if (!snap.exists) return null;
    return { id: snap.id, ...snap.data() };
  },

  // Real-time listener — calls callback(records[]) whenever data changes.
  // Returns the unsubscribe function — call it to stop listening.
  onSnapshot(callback) {
    return RECORDS_COL.orderBy('createdAt', 'desc').onSnapshot(snap => {
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(records);
    });
  }
};

// ── ADVANCE RECORDS ───────────────────────────────────────────────────────────
const AdvanceStore = {

  async getAll() {
    const snap = await ADVANCES_COL.orderBy('createdAt', 'desc').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async add(data) {
    data.status    = 'active';
    data.callLog   = [];
    data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
    data.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
    const ref  = await ADVANCES_COL.add(data);
    const snap = await ref.get();
    return { id: snap.id, ...snap.data() };
  },

  async update(id, changes) {
    changes.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
    await ADVANCES_COL.doc(id).update(changes);
    const snap = await ADVANCES_COL.doc(id).get();
    return { id: snap.id, ...snap.data() };
  },

  async getById(id) {
    const snap = await ADVANCES_COL.doc(id).get();
    if (!snap.exists) return null;
    return { id: snap.id, ...snap.data() };
  },

  // Append a call log entry using arrayUnion so it's safe with concurrent writes
  async addCallLog(id, note) {
    const entry = { at: new Date().toISOString(), note };
    await ADVANCES_COL.doc(id).update({
      callLog: firebase.firestore.FieldValue.arrayUnion(entry),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    return this.getById(id);
  },

  async delete(id) {
    await ADVANCES_COL.doc(id).delete();
  },

  async addRemark(id, text) {
    const entry = { at: new Date().toISOString(), text };
    await ADVANCES_COL.doc(id).update({
      remarkLog: firebase.firestore.FieldValue.arrayUnion(entry),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    return this.getById(id);
  },

  // Real-time listener for advances
  onSnapshot(callback) {
    return ADVANCES_COL.orderBy('createdAt', 'desc').onSnapshot(snap => {
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      callback(records);
    });
  },

  // ── Expiry helpers (same logic as before, work on plain objects) ──────────
  // createdAt from Firestore comes back as a Timestamp — handle both
  _toMs(val) {
    if (!val) return Date.now();
    if (val.toDate) return val.toDate().getTime(); // Firestore Timestamp
    return new Date(val).getTime();                // ISO string fallback
  },

  hoursRemaining(record) {
    const created = this._toMs(record.createdAt);
    const expiry  = created + (2 * 24 * 60 * 60 * 1000);
    return (expiry - Date.now()) / (1000 * 60 * 60);
  },

  isExpired(record) {
    if (record.status !== 'active') return false;
    return this.hoursRemaining(record) <= 0;
  },

  needsCallReminder(record) {
    if (record.status !== 'active') return false;
    const hrs = this.hoursRemaining(record);
    return hrs <= 24 && hrs > 0;
  }
};

// ── FILE UPLOAD (Firebase Storage) ───────────────────────────────────────────
const FileStore = {

  // Upload a File object to path, returns the public download URL
  async upload(file, path) {
    const ref = storage.ref(path);
    const snap = await ref.put(file);
    return snap.ref.getDownloadURL();
  },

  // Convenience wrappers
  async uploadInfoSheet(recordId, file) {
    const ext  = file.name.split('.').pop();
    const path = `info-sheets/${recordId}.${ext}`;
    return this.upload(file, path);
  },

  async uploadNicPhoto(recordId, index, file) {
    const ext  = file.name.split('.').pop();
    const path = `nic-photos/${recordId}_${index}.${ext}`;
    return this.upload(file, path);
  }
};

// ── BIKE MODELS (catalogue) ──────────────────────────────────────────────────
const BikeModelStore = {
  async getAll() {
    const snap = await BIKE_MODELS_COL.orderBy('name', 'asc').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async add(data) {
    data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
    const ref = await BIKE_MODELS_COL.add(data);
    const snap = await ref.get();
    return { id: snap.id, ...snap.data() };
  },
  async update(id, changes) {
    changes.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
    await BIKE_MODELS_COL.doc(id).update(changes);
    const snap = await BIKE_MODELS_COL.doc(id).get();
    return { id: snap.id, ...snap.data() };
  },
  async delete(id) { await BIKE_MODELS_COL.doc(id).delete(); },
  async getById(id) {
    const snap = await BIKE_MODELS_COL.doc(id).get();
    if (!snap.exists) return null;
    return { id: snap.id, ...snap.data() };
  },
  onSnapshot(callback) {
    return BIKE_MODELS_COL.orderBy('name', 'asc').onSnapshot(snap => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }
};

// ── STOCK UNITS ───────────────────────────────────────────────────────────────
const StockStore = {
  STATUS: {
    AVAILABLE:    'available',
    BOOKED:       'booked',
    INVOICED:     'invoiced',
    TRANSFERRED:  'transferred',
    HOLD:         'hold'
  },

  async getAll() {
    const snap = await STOCK_UNITS_COL.orderBy('createdAt', 'desc').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async getByModel(modelId) {
    const snap = await STOCK_UNITS_COL.where('modelId', '==', modelId).orderBy('createdAt', 'desc').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async getAvailable() {
    const snap = await STOCK_UNITS_COL.where('status', '==', 'available').orderBy('createdAt', 'desc').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async add(data) {
    data.status    = data.status || 'available';
    data.remarkLog = [];
    data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
    data.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
    const ref = await STOCK_UNITS_COL.add(data);
    const snap = await ref.get();
    return { id: snap.id, ...snap.data() };
  },
  async update(id, changes) {
    changes.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
    await STOCK_UNITS_COL.doc(id).update(changes);
    const snap = await STOCK_UNITS_COL.doc(id).get();
    return { id: snap.id, ...snap.data() };
  },
  async delete(id) { await STOCK_UNITS_COL.doc(id).delete(); },
  async getById(id) {
    const snap = await STOCK_UNITS_COL.doc(id).get();
    if (!snap.exists) return null;
    return { id: snap.id, ...snap.data() };
  },
  async addRemark(id, text) {
    const entry = { at: new Date().toISOString(), text };
    await STOCK_UNITS_COL.doc(id).update({
      remarkLog: firebase.firestore.FieldValue.arrayUnion(entry),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    return this.getById(id);
  },
  async transferOut(id, toLocation, remarks) {
    await STOCK_UNITS_COL.doc(id).update({
      status: 'transferred',
      transferredTo: toLocation,
      transferredAt: new Date().toISOString(),
      transferRemarks: remarks || '',
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    return this.getById(id);
  },
  onSnapshot(callback) {
    return STOCK_UNITS_COL.orderBy('createdAt', 'desc').onSnapshot(snap => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  },
  statusLabel(s) {
    const map = { available:'Available', booked:'Booked', invoiced:'Sold', transferred:'Transferred', hold:'Hold' };
    return map[s] || s;
  },
  statusBadgeClass(s) {
    const map = { available:'badge-green', booked:'badge-amber', invoiced:'badge-blue', transferred:'badge-gray', hold:'badge-red' };
    return map[s] || 'badge-gray';
  }
};


// ── UTILS ─────────────────────────────────────────────────────────────────────
const Utils = {

  formatDate(val) {
    if (!val) return '—';
    const d = val.toDate ? val.toDate() : new Date(val);
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  },

  formatDateTime(val) {
    if (!val) return '—';
    const d = val.toDate ? val.toDate() : new Date(val);
    return d.toLocaleString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  },

  formatMoney(n) {
    if (!n && n !== 0) return '—';
    return 'LKR ' + Number(n).toLocaleString('en-LK');
  },

  initials(name) {
    if (!name) return '?';
    return name.trim().split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
  },

  getParam(key) {
    return new URLSearchParams(window.location.search).get(key);
  },

  showToast(msg, type = '') {
    let t = document.getElementById('toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'toast';
      t.className = 'toast';
      document.body.appendChild(t);
    }
    t.textContent  = msg;
    t.className    = 'toast ' + type;
    void t.offsetWidth;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2800);
  },

  showLoading(el, msg = 'Loading…') {
    if (el) el.innerHTML = `
      <div class="empty-state">
        <div class="icon">⏳</div>
        <div class="label">${msg}</div>
      </div>`;
  },

  showError(el, msg = 'Something went wrong.') {
    if (el) el.innerHTML = `
      <div class="empty-state">
        <div class="icon">⚠️</div>
        <div class="label">Error</div>
        <div class="desc">${msg}</div>
      </div>`;
  },

  formatCountdown(hours) {
    if (hours <= 0) return 'Expired';
    if (hours < 1)  return Math.round(hours * 60) + 'm left';
    if (hours < 24) return Math.round(hours) + 'h left';
    return Math.floor(hours / 24) + 'd ' + Math.round(hours % 24) + 'h left';
  },

  countdownClass(hours) {
    if (hours <= 0) return 'countdown-expired';
    if (hours <= 24) return 'countdown-warning';
    return 'countdown-ok';
  }
};