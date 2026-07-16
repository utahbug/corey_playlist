const BASE_READINGS = [
  {
    id: "psalm-23-1-4",
    title: "Psalm 23:1-4",
    collection: "Comfort",
    audio: "media/scripture/psalm-23-1-4.wav",
  },
  {
    id: "john-14-27",
    title: "John 14:27",
    collection: "Peace",
    audio: "media/scripture/john-14-27.wav",
  },
  {
    id: "matthew-5-14-16",
    title: "Matthew 5:14-16",
    collection: "Light",
    audio: "media/scripture/matthew-5-14-16.wav",
  },
  {
    id: "james-1-5",
    title: "James 1:5",
    collection: "Wisdom",
    audio: "media/scripture/james-1-5.wav",
  },
  {
    id: "proverbs-3-5-6",
    title: "Proverbs 3:5-6",
    collection: "Trust",
    audio: "media/scripture/proverbs-3-5-6.wav",
  },
];

const BASE_MUSIC = [
  {
    id: "none",
    title: "No background music",
    audio: "",
  },
  {
    id: "gentle-morning",
    title: "Gentle Morning",
    audio: "media/music/gentle-morning.wav",
  },
  {
    id: "quiet-stream",
    title: "Quiet Stream",
    audio: "media/music/quiet-stream.wav",
  },
  {
    id: "warm-evening",
    title: "Warm Evening",
    audio: "media/music/warm-evening.wav",
  },
];

const DEFAULT_PLAYLISTS = [
  {
    id: "comfort-and-peace",
    name: "Comfort and Peace",
    locked: true,
    items: ["psalm-23-1-4", "john-14-27", "proverbs-3-5-6"],
  },
  {
    id: "light-and-wisdom",
    name: "Light and Wisdom",
    locked: true,
    items: ["matthew-5-14-16", "james-1-5", "proverbs-3-5-6"],
  },
];

const DEFAULT_SETTINGS = {
  musicId: "gentle-morning",
  narrationVolume: 1,
  musicVolume: 0.22,
};

const DB_NAME = "scripture-mixer-media.v1";
const DB_VERSION = 1;
const MEDIA_STORE = "media";

const STORAGE_KEYS = {
  playlists: "scripture-mixer.custom-playlists.v1",
  selectedPlaylist: "scripture-mixer.selected-playlist.v1",
  settings: "scripture-mixer.playlist-settings.v1",
};

const els = {
  addReadingBtn: document.getElementById("addReadingBtn"),
  addMusicBtn: document.getElementById("addMusicBtn"),
  addScriptureBtn: document.getElementById("addScriptureBtn"),
  builderItems: document.getElementById("builderItems"),
  clearBuilderBtn: document.getElementById("clearBuilderBtn"),
  currentReference: document.getElementById("currentReference"),
  customMusicItems: document.getElementById("customMusicItems"),
  customScriptureItems: document.getElementById("customScriptureItems"),
  elapsedTime: document.getElementById("elapsedTime"),
  musicAudio: document.getElementById("musicAudio"),
  musicFileInput: document.getElementById("musicFileInput"),
  musicForm: document.getElementById("musicForm"),
  musicNameInput: document.getElementById("musicNameInput"),
  musicSelect: document.getElementById("musicSelect"),
  musicVolume: document.getElementById("musicVolume"),
  musicVolumeValue: document.getElementById("musicVolumeValue"),
  narrationVolume: document.getElementById("narrationVolume"),
  narrationVolumeValue: document.getElementById("narrationVolumeValue"),
  nextBtn: document.getElementById("nextBtn"),
  playPauseBtn: document.getElementById("playPauseBtn"),
  playerHeading: document.getElementById("playerHeading"),
  playlistItems: document.getElementById("playlistItems"),
  playlistNameInput: document.getElementById("playlistNameInput"),
  playlistSelect: document.getElementById("playlistSelect"),
  previousBtn: document.getElementById("previousBtn"),
  readingSelect: document.getElementById("readingSelect"),
  remainingTime: document.getElementById("remainingTime"),
  savePlaylistBtn: document.getElementById("savePlaylistBtn"),
  scriptureAudio: document.getElementById("scriptureAudio"),
  scriptureCollectionInput: document.getElementById("scriptureCollectionInput"),
  scriptureFileInput: document.getElementById("scriptureFileInput"),
  scriptureForm: document.getElementById("scriptureForm"),
  scriptureReferenceInput: document.getElementById("scriptureReferenceInput"),
  seekBar: document.getElementById("seekBar"),
  statusText: document.getElementById("statusText"),
  stopBtn: document.getElementById("stopBtn"),
};

let READINGS = [...BASE_READINGS];
let MUSIC = [...BASE_MUSIC];
let readingById = new Map();
let musicById = new Map();
let mediaDb = null;
let customMediaRecords = [];
const mediaUrls = new Map();
let playlists = [];
let selectedPlaylistId = DEFAULT_PLAYLISTS[0].id;
let currentIndex = 0;
let isPlaying = false;
let builderItems = [];
let fadeFrame = 0;

function safeReadJson(key, fallback) {
  try {
    const value = window.localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    setStatus("Settings could not be saved in this browser.");
  }
}

function safeReadText(key, fallback) {
  try {
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function safeWriteText(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    setStatus("Settings could not be saved in this browser.");
  }
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });
}

function openMediaDb() {
  if (!("indexedDB" in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.addEventListener("upgradeneeded", () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(MEDIA_STORE)) {
        const store = db.createObjectStore(MEDIA_STORE, { keyPath: "id" });
        store.createIndex("kind", "kind", { unique: false });
      }
    });
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });
}

function mediaStore(mode = "readonly") {
  if (!mediaDb) {
    return null;
  }
  return mediaDb.transaction(MEDIA_STORE, mode).objectStore(MEDIA_STORE);
}

async function loadCustomMediaRecords() {
  const store = mediaStore();
  if (!store) {
    customMediaRecords = [];
    rebuildMediaLibrary();
    return;
  }

  const records = await requestToPromise(store.getAll());
  customMediaRecords = Array.isArray(records) ? records.filter(isValidMediaRecord) : [];
  rebuildMediaLibrary();
}

async function saveMediaRecord(record) {
  const store = mediaStore("readwrite");
  if (!store) {
    throw new Error("Media storage is unavailable.");
  }
  await requestToPromise(store.put(record));
}

async function deleteMediaRecord(id) {
  const store = mediaStore("readwrite");
  if (!store) {
    throw new Error("Media storage is unavailable.");
  }
  await requestToPromise(store.delete(id));
}

function isValidMediaRecord(record) {
  return record
    && typeof record.id === "string"
    && (record.kind === "scripture" || record.kind === "music")
    && typeof record.title === "string"
    && record.blob instanceof Blob;
}

function rebuildMediaLibrary() {
  const activeIds = new Set(customMediaRecords.map((record) => record.id));
  revokeStaleMediaUrls(activeIds);
  const customReadings = customMediaRecords
    .filter((record) => record.kind === "scripture")
    .map((record) => ({
      id: record.id,
      title: record.title,
      collection: record.collection || "Custom",
      audio: getMediaUrl(record),
      custom: true,
      fileName: record.fileName || "",
    }));

  const customMusic = customMediaRecords
    .filter((record) => record.kind === "music")
    .map((record) => ({
      id: record.id,
      title: record.title,
      audio: getMediaUrl(record),
      custom: true,
      fileName: record.fileName || "",
    }));

  READINGS = [...BASE_READINGS, ...customReadings];
  MUSIC = [...BASE_MUSIC, ...customMusic];
  readingById = new Map(READINGS.map((reading) => [reading.id, reading]));
  musicById = new Map(MUSIC.map((track) => [track.id, track]));
}

function getMediaUrl(record) {
  if (mediaUrls.has(record.id)) {
    return mediaUrls.get(record.id);
  }
  const url = URL.createObjectURL(record.blob);
  mediaUrls.set(record.id, url);
  return url;
}

function revokeStaleMediaUrls(activeIds) {
  mediaUrls.forEach((url, id) => {
    if (!activeIds.has(id)) {
      URL.revokeObjectURL(url);
      mediaUrls.delete(id);
    }
  });
}

function makeCustomId(prefix) {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${random}`;
}

function titleFromFile(file) {
  return file.name.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ").trim() || "Untitled audio";
}

function isAudioFile(file) {
  return file && (file.type.startsWith("audio/") || /\.(aac|aif|aiff|flac|m4a|mp3|ogg|wav|webm)$/i.test(file.name));
}

function setStatus(message) {
  els.statusText.textContent = message;
}

function clearChildren(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function loadPlaylists() {
  const saved = safeReadJson(STORAGE_KEYS.playlists, []);
  const custom = Array.isArray(saved)
    ? saved.filter((playlist) => playlist && playlist.id && playlist.name && Array.isArray(playlist.items))
    : [];
  const defaultIds = new Set(DEFAULT_PLAYLISTS.map((playlist) => playlist.id));
  return [
    ...DEFAULT_PLAYLISTS,
    ...custom.filter((playlist) => !defaultIds.has(playlist.id)),
  ];
}

function saveCustomPlaylists() {
  safeWriteJson(
    STORAGE_KEYS.playlists,
    playlists.filter((playlist) => !playlist.locked)
  );
}

function getSettingsMap() {
  const settings = safeReadJson(STORAGE_KEYS.settings, {});
  return settings && typeof settings === "object" ? settings : {};
}

function getPlaylistSettings(playlistId = selectedPlaylistId) {
  const settings = getSettingsMap()[playlistId] || {};
  return {
    musicId: musicById.has(settings.musicId) ? settings.musicId : DEFAULT_SETTINGS.musicId,
    narrationVolume: normalizeVolume(settings.narrationVolume, DEFAULT_SETTINGS.narrationVolume),
    musicVolume: normalizeVolume(settings.musicVolume, DEFAULT_SETTINGS.musicVolume),
  };
}

function savePlaylistSettings(partial) {
  const allSettings = getSettingsMap();
  allSettings[selectedPlaylistId] = {
    ...getPlaylistSettings(),
    ...partial,
  };
  safeWriteJson(STORAGE_KEYS.settings, allSettings);
}

function normalizeVolume(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, number));
}

function currentPlaylist() {
  return playlists.find((playlist) => playlist.id === selectedPlaylistId) || playlists[0];
}

function currentReadings() {
  const playlist = currentPlaylist();
  return playlist.items.map((id) => readingById.get(id)).filter(Boolean);
}

function currentReading() {
  return currentReadings()[currentIndex] || null;
}

function selectedMusic() {
  const settings = getPlaylistSettings();
  const track = musicById.get(settings.musicId);
  return track && track.audio ? track : null;
}

function setAudioSource(audio, source) {
  if (audio.dataset.source === source) {
    return;
  }
  audio.src = source;
  audio.dataset.source = source;
  audio.load();
}

function renderPlaylistSelect() {
  clearChildren(els.playlistSelect);
  playlists.forEach((playlist) => {
    const option = document.createElement("option");
    option.value = playlist.id;
    option.textContent = playlist.name;
    els.playlistSelect.append(option);
  });
  els.playlistSelect.value = selectedPlaylistId;
}

function renderReadingSelect() {
  clearChildren(els.readingSelect);
  READINGS.forEach((reading) => {
    const option = document.createElement("option");
    option.value = reading.id;
    option.textContent = reading.title;
    els.readingSelect.append(option);
  });
}

function renderMusicSelect() {
  clearChildren(els.musicSelect);
  MUSIC.forEach((track) => {
    const option = document.createElement("option");
    option.value = track.id;
    option.textContent = track.title;
    els.musicSelect.append(option);
  });
}

function renderPlaylistItems() {
  clearChildren(els.playlistItems);
  const readings = currentReadings();

  readings.forEach((reading, index) => {
    const item = document.createElement("li");
    item.className = `reading-item${index === currentIndex ? " active" : ""}`;

    const text = document.createElement("div");
    const title = document.createElement("p");
    title.className = "reading-title";
    title.textContent = reading.title;
    const meta = document.createElement("p");
    meta.className = "reading-meta";
    meta.textContent = reading.collection;
    text.append(title, meta);

    const button = document.createElement("button");
    button.type = "button";
    button.dataset.index = String(index);
    button.textContent = index === currentIndex && isPlaying ? "Playing" : "Cue";

    item.append(text, button);
    els.playlistItems.append(item);
  });

  if (!readings.length) {
    const item = document.createElement("li");
    item.className = "reading-item";
    const text = document.createElement("p");
    text.className = "reading-meta";
    text.textContent = "This playlist is empty.";
    item.append(text);
    els.playlistItems.append(item);
  }
}

function renderBuilderItems() {
  clearChildren(els.builderItems);
  builderItems.forEach((readingId, index) => {
    const reading = readingById.get(readingId);
    if (!reading) {
      return;
    }
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = reading.title;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.index = String(index);
    remove.textContent = "Remove";
    item.append(label, remove);
    els.builderItems.append(item);
  });
}

function renderCustomMediaLists() {
  renderMediaList(
    els.customScriptureItems,
    customMediaRecords.filter((record) => record.kind === "scripture"),
    "No added scripture audio yet."
  );
  renderMediaList(
    els.customMusicItems,
    customMediaRecords.filter((record) => record.kind === "music"),
    "No added background music yet."
  );
}

function renderMediaList(target, records, emptyText) {
  clearChildren(target);
  if (!records.length) {
    const item = document.createElement("li");
    const text = document.createElement("p");
    text.className = "reading-meta";
    text.textContent = emptyText;
    item.append(text);
    target.append(item);
    return;
  }

  records.forEach((record) => {
    const item = document.createElement("li");
    const label = document.createElement("p");
    label.textContent = record.title;
    const detail = document.createElement("small");
    detail.textContent = record.fileName || (record.kind === "scripture" ? "Scripture audio" : "Background music");
    label.append(detail);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.mediaId = record.id;
    remove.textContent = "Remove";

    item.append(label, remove);
    target.append(item);
  });
}

function applySettingsToControls() {
  const settings = getPlaylistSettings();
  els.musicSelect.value = settings.musicId;
  els.narrationVolume.value = String(Math.round(settings.narrationVolume * 100));
  els.musicVolume.value = String(Math.round(settings.musicVolume * 100));
  updateVolumeLabels();
  els.scriptureAudio.volume = settings.narrationVolume;
  els.musicAudio.volume = settings.musicVolume;
}

function updateVolumeLabels() {
  els.narrationVolumeValue.textContent = `${els.narrationVolume.value}%`;
  els.musicVolumeValue.textContent = `${els.musicVolume.value}%`;
}

function loadCurrentReading(resetTime = true) {
  const reading = currentReading();
  if (!reading) {
    els.playerHeading.textContent = "Ready";
    els.currentReference.textContent = "Add a reading or choose another playlist.";
    els.scriptureAudio.removeAttribute("src");
    els.scriptureAudio.dataset.source = "";
    updateProgress();
    return;
  }

  setAudioSource(els.scriptureAudio, reading.audio);
  if (resetTime) {
    try {
      els.scriptureAudio.currentTime = 0;
    } catch {
      // Some browsers wait until metadata is loaded before seeking.
    }
  }
  els.playerHeading.textContent = reading.title;
  els.currentReference.textContent = `${currentPlaylist().name} - item ${currentIndex + 1} of ${currentReadings().length}`;
  updateProgress();
}

function setupMusicForPlayback() {
  const track = selectedMusic();
  if (!track) {
    stopMusicNow();
    return false;
  }
  setAudioSource(els.musicAudio, track.audio);
  els.musicAudio.loop = true;
  els.musicAudio.volume = getPlaylistSettings().musicVolume;
  return true;
}

async function playAll() {
  if (!currentReading()) {
    setStatus("Choose a playlist with at least one reading.");
    return;
  }

  cancelMusicFade();
  applySettingsToControls();
  const jobs = [];
  const hasMusic = setupMusicForPlayback();
  if (hasMusic && els.musicAudio.paused) {
    jobs.push(els.musicAudio.play());
  }
  jobs.push(els.scriptureAudio.play());

  const results = await Promise.allSettled(jobs);
  isPlaying = !els.scriptureAudio.paused;
  updateTransport();
  renderPlaylistItems();

  if (results.some((result) => result.status === "rejected")) {
    setStatus("The browser blocked one audio stream. Tap Play again.");
    if (!isPlaying) {
      els.musicAudio.pause();
    }
    return;
  }

  setStatus(hasMusic ? "Playing scripture with background music." : "Playing scripture.");
}

function pauseAll() {
  cancelMusicFade();
  els.scriptureAudio.pause();
  els.musicAudio.pause();
  isPlaying = false;
  updateTransport();
  renderPlaylistItems();
  setStatus("Paused.");
}

function stopAll() {
  cancelMusicFade();
  els.scriptureAudio.pause();
  els.musicAudio.pause();
  try {
    els.scriptureAudio.currentTime = 0;
    els.musicAudio.currentTime = 0;
  } catch {
    // Media may not be seekable until metadata has loaded.
  }
  els.musicAudio.volume = getPlaylistSettings().musicVolume;
  isPlaying = false;
  updateProgress();
  updateTransport();
  renderPlaylistItems();
  setStatus("Stopped.");
}

function stopMusicNow() {
  cancelMusicFade();
  els.musicAudio.pause();
  try {
    els.musicAudio.currentTime = 0;
  } catch {
    // Media may not be seekable until metadata has loaded.
  }
  els.musicAudio.volume = getPlaylistSettings().musicVolume;
}

function cancelMusicFade() {
  if (fadeFrame) {
    window.cancelAnimationFrame(fadeFrame);
    fadeFrame = 0;
  }
}

function fadeOutMusic(duration = 2600) {
  cancelMusicFade();
  if (els.musicAudio.paused) {
    stopMusicNow();
    return;
  }

  const startVolume = els.musicAudio.volume;
  const targetVolume = getPlaylistSettings().musicVolume;
  const startTime = window.performance.now();

  function step(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    els.musicAudio.volume = startVolume * (1 - progress);
    if (progress < 1) {
      fadeFrame = window.requestAnimationFrame(step);
      return;
    }
    fadeFrame = 0;
    els.musicAudio.pause();
    try {
      els.musicAudio.currentTime = 0;
    } catch {
      // Media may not be seekable until metadata has loaded.
    }
    els.musicAudio.volume = targetVolume;
  }

  fadeFrame = window.requestAnimationFrame(step);
}

async function cueIndex(index, shouldContinue = isPlaying) {
  const readings = currentReadings();
  if (index < 0 || index >= readings.length) {
    return;
  }

  currentIndex = index;
  loadCurrentReading(true);
  renderPlaylistItems();
  updateTransport();

  if (!shouldContinue) {
    return;
  }

  try {
    await els.scriptureAudio.play();
    isPlaying = true;
    setStatus("Continuing playlist.");
  } catch {
    isPlaying = false;
    els.musicAudio.pause();
    setStatus("Tap Play to continue.");
  }
  updateTransport();
  renderPlaylistItems();
}

async function goNext(fromEnded = false) {
  const readings = currentReadings();
  if (currentIndex < readings.length - 1) {
    await cueIndex(currentIndex + 1, isPlaying || fromEnded);
    return;
  }

  if (fromEnded) {
    isPlaying = false;
    updateTransport();
    renderPlaylistItems();
    fadeOutMusic();
    setStatus("Playlist complete. Background music is fading out.");
  }
}

async function goPrevious() {
  if (els.scriptureAudio.currentTime > 4) {
    els.scriptureAudio.currentTime = 0;
    updateProgress();
    return;
  }
  if (currentIndex > 0) {
    await cueIndex(currentIndex - 1);
  }
}

function updateTransport() {
  const hasReadings = currentReadings().length > 0;
  els.playPauseBtn.textContent = isPlaying ? "Pause" : "Play";
  els.playPauseBtn.disabled = !hasReadings;
  els.previousBtn.disabled = !hasReadings;
  els.nextBtn.disabled = !hasReadings;
  els.stopBtn.disabled = !hasReadings;
  els.seekBar.disabled = !hasReadings;
}

function updateProgress() {
  const duration = Number.isFinite(els.scriptureAudio.duration) ? els.scriptureAudio.duration : 0;
  const current = Number.isFinite(els.scriptureAudio.currentTime) ? els.scriptureAudio.currentTime : 0;
  els.seekBar.value = duration > 0 ? String(Math.round((current / duration) * 1000)) : "0";
  els.elapsedTime.textContent = formatTime(current);
  els.remainingTime.textContent = duration > 0 ? `-${formatTime(Math.max(0, duration - current))}` : "0:00";
}

function formatTime(value) {
  const totalSeconds = Math.max(0, Math.floor(value || 0));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function selectPlaylist(playlistId) {
  const exists = playlists.some((playlist) => playlist.id === playlistId);
  selectedPlaylistId = exists ? playlistId : playlists[0].id;
  safeWriteText(STORAGE_KEYS.selectedPlaylist, selectedPlaylistId);
  currentIndex = 0;
  isPlaying = false;
  stopMusicNow();
  els.scriptureAudio.pause();
  renderPlaylistSelect();
  applySettingsToControls();
  loadCurrentReading(true);
  renderPlaylistItems();
  updateTransport();
  setStatus("Playlist selected.");
}

function addBuilderReading() {
  const readingId = els.readingSelect.value;
  if (!readingById.has(readingId)) {
    return;
  }
  builderItems.push(readingId);
  renderBuilderItems();
}

function saveBuilderPlaylist() {
  const name = els.playlistNameInput.value.trim() || "Custom Playlist";
  if (!builderItems.length) {
    setStatus("Add at least one reading before saving.");
    return;
  }

  const playlist = {
    id: `custom-${Date.now()}`,
    name,
    locked: false,
    items: [...builderItems],
  };

  playlists.push(playlist);
  saveCustomPlaylists();
  builderItems = [];
  els.playlistNameInput.value = "";
  renderBuilderItems();
  renderPlaylistSelect();
  selectPlaylist(playlist.id);
  setStatus("Playlist saved.");
}

async function addCustomScripture() {
  const file = els.scriptureFileInput.files[0];
  const title = els.scriptureReferenceInput.value.trim();
  const collection = els.scriptureCollectionInput.value.trim() || "Custom";

  if (!title) {
    setStatus("Enter a scripture reference first.");
    return;
  }
  if (!isAudioFile(file)) {
    setStatus("Choose an audio file for the scripture reading.");
    return;
  }

  const record = {
    id: makeCustomId("custom-reading"),
    kind: "scripture",
    title,
    collection,
    fileName: file.name,
    mimeType: file.type || "audio/*",
    blob: file,
    createdAt: Date.now(),
  };

  try {
    await saveMediaRecord(record);
    await loadCustomMediaRecords();
    renderReadingSelect();
    renderCustomMediaLists();
    els.scriptureForm.reset();
    setStatus(`${title} added to scripture readings.`);
  } catch {
    setStatus("This browser could not save that scripture audio file.");
  }
}

async function addCustomMusic() {
  const file = els.musicFileInput.files[0];
  if (!isAudioFile(file)) {
    setStatus("Choose an audio file for the background music.");
    return;
  }

  const title = els.musicNameInput.value.trim() || titleFromFile(file);
  const record = {
    id: makeCustomId("custom-music"),
    kind: "music",
    title,
    fileName: file.name,
    mimeType: file.type || "audio/*",
    blob: file,
    createdAt: Date.now(),
  };

  try {
    await saveMediaRecord(record);
    await loadCustomMediaRecords();
    renderMusicSelect();
    applySettingsToControls();
    renderCustomMediaLists();
    els.musicForm.reset();
    setStatus(`${title} added to background music.`);
  } catch {
    setStatus("This browser could not save that music file.");
  }
}

async function removeCustomMedia(id) {
  const record = customMediaRecords.find((item) => item.id === id);
  if (!record) {
    return;
  }

  try {
    if (record.kind === "music" && getPlaylistSettings().musicId === id) {
      stopMusicNow();
      savePlaylistSettings({ musicId: DEFAULT_SETTINGS.musicId });
    }
    if (record.kind === "scripture" && currentReading()?.id === id) {
      els.scriptureAudio.pause();
      isPlaying = false;
    }
    await deleteMediaRecord(id);
    if (record.kind === "scripture") {
      removeReadingFromCustomPlaylists(id);
      builderItems = builderItems.filter((readingId) => readingId !== id);
    }
    await loadCustomMediaRecords();
    currentIndex = Math.min(currentIndex, Math.max(0, currentReadings().length - 1));
    renderReadingSelect();
    renderMusicSelect();
    renderBuilderItems();
    renderCustomMediaLists();
    applySettingsToControls();
    loadCurrentReading(false);
    renderPlaylistItems();
    updateTransport();
    setStatus(`${record.title} removed.`);
  } catch {
    setStatus("That audio file could not be removed.");
  }
}

function removeReadingFromCustomPlaylists(readingId) {
  let changed = false;
  playlists = playlists.map((playlist) => {
    if (playlist.locked || !playlist.items.includes(readingId)) {
      return playlist;
    }
    changed = true;
    return {
      ...playlist,
      items: playlist.items.filter((itemId) => itemId !== readingId),
    };
  });
  if (changed) {
    saveCustomPlaylists();
  }
}

function wireEvents() {
  els.playlistSelect.addEventListener("change", () => {
    selectPlaylist(els.playlistSelect.value);
  });

  els.playlistItems.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-index]");
    if (!button) {
      return;
    }
    cueIndex(Number(button.dataset.index), isPlaying);
  });

  els.playPauseBtn.addEventListener("click", () => {
    if (isPlaying) {
      pauseAll();
    } else {
      playAll();
    }
  });

  els.previousBtn.addEventListener("click", goPrevious);
  els.nextBtn.addEventListener("click", () => goNext(false));
  els.stopBtn.addEventListener("click", stopAll);

  els.seekBar.addEventListener("input", () => {
    const duration = Number.isFinite(els.scriptureAudio.duration) ? els.scriptureAudio.duration : 0;
    if (duration <= 0) {
      return;
    }
    els.scriptureAudio.currentTime = (Number(els.seekBar.value) / 1000) * duration;
  });

  els.narrationVolume.addEventListener("input", () => {
    const volume = Number(els.narrationVolume.value) / 100;
    els.scriptureAudio.volume = volume;
    updateVolumeLabels();
    savePlaylistSettings({ narrationVolume: volume });
  });

  els.musicVolume.addEventListener("input", () => {
    const volume = Number(els.musicVolume.value) / 100;
    els.musicAudio.volume = volume;
    updateVolumeLabels();
    savePlaylistSettings({ musicVolume: volume });
  });

  els.musicSelect.addEventListener("change", async () => {
    savePlaylistSettings({ musicId: els.musicSelect.value });
    if (!isPlaying) {
      stopMusicNow();
      setStatus("Music choice saved for this playlist.");
      return;
    }

    const hasMusic = setupMusicForPlayback();
    if (!hasMusic) {
      setStatus("Background music stopped.");
      return;
    }

    try {
      await els.musicAudio.play();
      setStatus("Background music changed.");
    } catch {
      setStatus("Tap Play again to start the new music.");
    }
  });

  els.scriptureForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addCustomScripture();
  });

  els.musicForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addCustomMusic();
  });

  els.customScriptureItems.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-media-id]");
    if (button) {
      removeCustomMedia(button.dataset.mediaId);
    }
  });

  els.customMusicItems.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-media-id]");
    if (button) {
      removeCustomMedia(button.dataset.mediaId);
    }
  });

  els.addReadingBtn.addEventListener("click", addBuilderReading);
  els.clearBuilderBtn.addEventListener("click", () => {
    builderItems = [];
    renderBuilderItems();
    setStatus("Builder cleared.");
  });
  els.savePlaylistBtn.addEventListener("click", saveBuilderPlaylist);

  els.builderItems.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-index]");
    if (!button) {
      return;
    }
    builderItems.splice(Number(button.dataset.index), 1);
    renderBuilderItems();
  });

  els.scriptureAudio.addEventListener("loadedmetadata", updateProgress);
  els.scriptureAudio.addEventListener("timeupdate", updateProgress);
  els.scriptureAudio.addEventListener("ended", () => goNext(true));
}

function setMediaUploadAvailability(isAvailable) {
  [
    els.addMusicBtn,
    els.addScriptureBtn,
    els.musicFileInput,
    els.musicNameInput,
    els.scriptureCollectionInput,
    els.scriptureFileInput,
    els.scriptureReferenceInput,
  ].forEach((element) => {
    element.disabled = !isAvailable;
  });
}

async function init() {
  rebuildMediaLibrary();
  playlists = loadPlaylists();
  const savedPlaylistId = safeReadText(STORAGE_KEYS.selectedPlaylist, DEFAULT_PLAYLISTS[0].id);
  selectedPlaylistId = playlists.some((playlist) => playlist.id === savedPlaylistId)
    ? savedPlaylistId
    : DEFAULT_PLAYLISTS[0].id;

  try {
    mediaDb = await openMediaDb();
    setMediaUploadAvailability(Boolean(mediaDb));
    await loadCustomMediaRecords();
  } catch {
    mediaDb = null;
    setMediaUploadAvailability(false);
    rebuildMediaLibrary();
  }

  renderReadingSelect();
  renderMusicSelect();
  renderBuilderItems();
  renderCustomMediaLists();
  wireEvents();
  selectPlaylist(selectedPlaylistId);
  if (!mediaDb) {
    setStatus("Playlist selected. Local file uploads are unavailable in this browser.");
  }
}

init();
