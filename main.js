/**
 * Demon Assets Manager - Main UI Logic
 * Supports:
 * - Nested Sub-folders (Parent / Child)
 * - 1-Click Import to Section (CEP native dialog + HTML5 file picker)
 * - Quick Move to Folder while previewing/listening
 * - Real HTML5 Audio playback for imported MP3/WAV tracks
 * - Draggable resizer & S/M/L preview sizes
 */

(function () {
  // App State
  const state = {
    assets: [],
    favorites: new Set(),
    activeCategory: null,
    activeFolder: "all",
    lastFolderByCategory: {},
    activeTag: "all",
    searchQuery: "",
    viewMode: "grid", // "list" | "grid"
    expandedCategories: new Set(),
    expandedSubfolders: new Set(),
    selectedAsset: null,
    currentPlayingAsset: null,
    movingAsset: null,
    deletingAsset: null,
    deletedAssetIds: new Set(),
    assetFolderOverrides: {},
    audioContext: null,
    audioElement: new Audio(),
    audioScrubElement: new Audio(),
    audioHoverElement: new Audio(),
    hoverPlayAssetId: null,
    audioScrubSourceUrl: "",
    audioScrubAssetId: "",
    audioScrubPendingRatio: 0,
    audioScrubCard: null,
    audioScrubPositions: new Map(),
    lastPlayedAudioAsset: null,
    isScrubDragging: false,
    activeSyntheticSource: null,
    volume: 0.8,
    waveformAnimId: null,
    mogrtAnimId: null,
    modalMogrtAnimId: null,
    mogrtThumbCache: {},
    mogrtMediaCache: {},
    audioWaveformCache: {},
    fileObjMap: {},
    selectedMogrtRenderIds: new Set(),
    selectedAssetIds: new Set(),
    lastSelectedAnchorId: null,
    focusedTreeAssetId: null,
    selectedTreeAssetIds: new Set(),
    lastClickedTreeAssetId: null,
    lastSelectionContext: "preview",
    deletingFolders: [],
    undoStack: [],
    redoStack: [],
    selectedFoldersForDelete: new Set(),
    currentFilteredAssetIds: [],
    videoThumbObserver: null,
    multiSelectMode: false,
    movingAssets: [],
    deletingAssets: [],
    isBatchRendering: false,
    customFolders: { sfx: [], transition: [], mogrt: [], music: [], overlay: [] },
    subfolderEditMode: false,
    lastSharedSyncAt: 0
  };

  const PREMADE_SUBFOLDERS = new Set([
    "Whooshes", "Impacts", "UI & Clicks", "Glitches", "Whip & Zoom", "Glitch Cuts",
    "Light Leaks", "Titles & Intros", "Lower Thirds", "Callouts", "Chill Lofi",
    "Cinematic", "Upbeat Vlog", "Film & Grain", "Light Leaks & Dust", "VHS", "Unsorted"
  ]);

  // Empty by default: only main categories are shown until user imports/creates folders
  const PRESET_ASSETS = [];

  // DOM Elements
  const els = {
    folderStatusText: document.getElementById("folderStatusText"),
    totalAssetCount: document.getElementById("totalAssetCount"),
    btnLinkFolder: document.getElementById("btnLinkFolder"),
    btnUndo: document.getElementById("btnUndo"),
    btnRedo: document.getElementById("btnRedo"),
    btnCachePath: document.getElementById("btnCachePath"),
    btnRefresh: document.getElementById("btnRefresh"),
    btnLoadStatus: document.getElementById("btnLoadStatus"),
    btnHelp: document.getElementById("btnHelp"),
    searchInput: document.getElementById("searchInput"),
    searchClear: document.getElementById("searchClear"),
    categoryTabs: document.getElementById("categoryTabs"),
    treeSidebar: document.getElementById("treeSidebar"),
    treeList: document.getElementById("treeList"),
    sidebarResizer: document.getElementById("sidebarResizer"),
    tagsBar: document.getElementById("tagsBar"),
    filteredCount: document.getElementById("filteredCount"),
    btnViewList: document.getElementById("btnViewList"),
    btnViewGrid: document.getElementById("btnViewGrid"),
    btnMultiSelectToggle: document.getElementById("btnMultiSelectToggle"),
    btnSelectAllVisible: document.getElementById("btnSelectAllVisible"),
    btnSelectionDone: document.getElementById("btnSelectionDone"),
    btnMoveSelected: document.getElementById("btnMoveSelected"),
    btnDeleteSelected: document.getElementById("btnDeleteSelected"),
    assetsContainer: document.getElementById("assetsContainer"),
    
    // Player
    audioPlayerDock: document.getElementById("audioPlayerDock"),
    playerCatBadge: document.getElementById("playerCatBadge"),
    playerTrackTitle: document.getElementById("playerTrackTitle"),
    playerPlayBtn: document.getElementById("playerPlayBtn"),
    playerStopBtn: document.getElementById("playerStopBtn"),
    playerProgressBar: document.getElementById("playerProgressBar"),
    playerProgressFill: document.getElementById("playerProgressFill"),
    playerTime: document.getElementById("playerTime"),
    volumeControlWrap: document.getElementById("volumeControlWrap"),
    volumeSlider: document.getElementById("volumeSlider"),

    // Side Preview & Inspector
    btnToggleSidePreview: document.getElementById("btnToggleSidePreview"),
    previewSidePane: document.getElementById("previewSidePane"),
    btnCloseSidePreview: document.getElementById("btnCloseSidePreview"),
    previewScreenBox: document.getElementById("previewScreenBox"),
    sidePreviewVideo: document.getElementById("sidePreviewVideo"),
    sidePreviewImg: document.getElementById("sidePreviewImg"),
    sideMogrtBox: document.getElementById("sideMogrtBox"),
    mogrtCanvas: document.getElementById("mogrtCanvas"),
    mogrtBadgeTag: document.getElementById("mogrtBadgeTag"),
    sideWaveformBox: document.getElementById("sideWaveformBox"),
    waveformCanvas: document.getElementById("waveformCanvas"),
    sideWaveformPlay: document.getElementById("sideWaveformPlay"),
    sidePreviewPlaceholder: document.getElementById("sidePreviewPlaceholder"),
    sideMogrtEmptyBox: document.getElementById("sideMogrtEmptyBox"),
    btnRenderMogrtPreview: document.getElementById("btnRenderMogrtPreview"),
    inspectorTitle: document.getElementById("inspectorTitle"),
    inspectorStarBtn: document.getElementById("inspectorStarBtn"),
    inspectorCategory: document.getElementById("inspectorCategory"),
    inspectorExt: document.getElementById("inspectorExt"),
    inspectorDuration: document.getElementById("inspectorDuration"),
    inspectorTags: document.getElementById("inspectorTags"),
    inspectorPlayBtn: document.getElementById("inspectorPlayBtn"),
    inspectorProgressBar: document.getElementById("inspectorProgressBar"),
    inspectorProgressFill: document.getElementById("inspectorProgressFill"),
    inspectorTime: document.getElementById("inspectorTime"),
    inspectorImportBtn: document.getElementById("inspectorImportBtn"),
    inspectorTimelineBtn: document.getElementById("inspectorTimelineBtn"),
    inspectorRenderPreviewBtn: document.getElementById("inspectorRenderPreviewBtn"),

    // Sub-Folders
    subfoldersBar: document.getElementById("subfoldersBar"),
    subfoldersList: document.getElementById("subfoldersList"),
    btnImportToSection: document.getElementById("btnImportToSection"),
    btnImportFolderSection: document.getElementById("btnImportFolderSection"),
    sectionFileInput: document.getElementById("sectionFileInput"),
    sectionFolderInput: document.getElementById("sectionFolderInput"),
    breadcrumbBar: document.getElementById("breadcrumbBar"),
    breadcrumbTrail: document.getElementById("breadcrumbTrail"),
    btnOpenNewFolderModal: document.getElementById("btnOpenNewFolderModal"),
    btnBatchRenderMogrt: document.getElementById("btnBatchRenderMogrt"),
    newFolderModal: document.getElementById("newFolderModal"),
    newFolderNameInput: document.getElementById("newFolderNameInput"),
    newFolderParentSelect: document.getElementById("newFolderParentSelect"),
    newFolderCategorySelect: document.getElementById("newFolderCategorySelect"),
    btnCloseFolderModal: document.getElementById("btnCloseFolderModal"),
    btnCancelFolder: document.getElementById("btnCancelFolder"),
    btnConfirmCreateFolder: document.getElementById("btnConfirmCreateFolder"),
    inspectorFolderSelect: document.getElementById("inspectorFolderSelect"),

    // Move Modal
    moveAssetModal: document.getElementById("moveAssetModal"),
    moveAssetLabel: document.getElementById("moveAssetLabel"),
    moveTargetFolderSelect: document.getElementById("moveTargetFolderSelect"),
    btnCloseMoveModal: document.getElementById("btnCloseMoveModal"),
    btnCancelMove: document.getElementById("btnCancelMove"),
    btnConfirmMove: document.getElementById("btnConfirmMove"),

    // Delete Modal
    deleteAssetModal: document.getElementById("deleteAssetModal"),
    deleteAssetLabel: document.getElementById("deleteAssetLabel"),
    btnCloseDeleteModal: document.getElementById("btnCloseDeleteModal"),
    btnCancelDelete: document.getElementById("btnCancelDelete"),
    btnConfirmDelete: document.getElementById("btnConfirmDelete"),
    inspectorDeleteBtn: document.getElementById("inspectorDeleteBtn"),

    // Resizer & Size Controls
    resizerHandle: document.getElementById("resizerHandle"),
    previewSizeControls: document.getElementById("previewSizeControls"),

    // Video Preview Modal
    previewModal: document.getElementById("previewModal"),
    modalTitle: document.getElementById("modalTitle"),
    previewVideo: document.getElementById("previewVideo"),
    modalPreviewImg: document.getElementById("modalPreviewImg"),
    modalMogrtCanvas: document.getElementById("modalMogrtCanvas"),
    modalClose: document.getElementById("modalClose"),
    modalImportBtn: document.getElementById("modalImportBtn"),

    // Toast
    toastNotice: document.getElementById("toastNotice")
  };

  let activeModalAsset = null;

  // Initialize
  function init() {
    state.audioScrubElement.addEventListener("loadedmetadata", () => {
      const scrubAudio = state.audioScrubElement;
      if (!state.audioScrubCard || !Number.isFinite(scrubAudio.duration) || scrubAudio.duration <= 0) return;
      const targetTime = state.audioScrubPendingRatio * scrubAudio.duration;
      if (state.audioScrubAssetId) state.audioScrubPositions.set(state.audioScrubAssetId, targetTime);
      try { scrubAudio.currentTime = targetTime; } catch (e) {}
    });
    syncFromSharedLibrary(false);
    loadFavorites();
    loadCustomFolders();
    loadDefaultAssets();
    try {
      const savedVol = parseFloat(localStorage.getItem("demon_audio_volume"));
      if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
        state.volume = savedVol;
        if (els.volumeSlider) els.volumeSlider.value = String(savedVol);
        state.audioElement.volume = savedVol;
      }
    } catch (e) {}
    updateHostConnectionStatus();
    checkAppUpdates();
    attachEventListeners();
    window.addEventListener("focus", () => {
      syncFromSharedLibrary(true);
    });
    setupResizer();
    setupSidebarResizer();
    renderSubfolders();
    renderBreadcrumbs();
    renderTags();
    renderAssets();
    setAssetsLoadStatus(true);
  }

  async function updateHostConnectionStatus() {
    const badge = document.getElementById("hostConnectionStatus");
    if (!badge || typeof PProBridge === "undefined") return;
    const connectedSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
    const disconnectedSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';
    const result = await PProBridge.checkPremiereConnection();
    if (result.connected) {
      badge.innerHTML = connectedSvg;
      badge.style.color = "#55d98a";
      badge.title = `Connected · ${result.host || "Premiere Pro"} ${result.version || ""}${result.projectOpen ? " · project open" : " · no project"}`;
    } else {
      badge.innerHTML = disconnectedSvg;
      badge.style.color = "#ff7777";
      badge.title = result.error || "Not connected to Premiere Pro";
    }
  }

  async function checkAppUpdates() {
    if (typeof PProBridge === "undefined" || !PProBridge.checkForUpdates) return;
    const banner = document.getElementById("updateBanner");
    const textEl = document.getElementById("updateBannerText");
    const applyBtn = document.getElementById("btnApplyUpdate");
    const dismissBtn = document.getElementById("btnDismissUpdate");
    if (!banner || !textEl || !applyBtn) return;

    const info = await PProBridge.checkForUpdates();
    if (!info || !info.available) return;

    textEl.textContent = `🔔 Update v${info.latestVersion} available`;
    textEl.title = info.notes ? `Update v${info.latestVersion} — ${info.notes}` : textEl.textContent;
    banner.style.display = "flex";

    if (dismissBtn) {
      dismissBtn.onclick = () => { banner.style.display = "none"; };
    }
    applyBtn.onclick = async () => {
      if (!info.zipUrl) {
        if (info.installerUrl) window.open(info.installerUrl, "_blank");
        return;
      }
      applyBtn.disabled = true;
      applyBtn.textContent = "Updating…";
      showToast(`⬇️ Downloading v${info.latestVersion}...`);
      const res = await PProBridge.applyOneClickUpdate(info.zipUrl);
      if (res && res.success) {
        showToast(`✅ Updated to v${info.latestVersion}! Reloading...`);
        setTimeout(() => window.location.reload(), 900);
      } else {
        applyBtn.disabled = false;
        applyBtn.textContent = "Update Now";
        showToast(`⚠️ ${res ? res.message : "Update failed"}`);
      }
    };
  }

  let _statusDotTimer = null;
  function updateGlobalRenderStatusDot() {
    if (!els.btnLoadStatus || els.btnLoadStatus.classList.contains("loading")) return;
    clearTimeout(_statusDotTimer);
    _statusDotTimer = setTimeout(() => {
      if (!els.btnLoadStatus || els.btnLoadStatus.classList.contains("loading")) return;
      const unrendered = state.assets.filter(a => isPreviewRenderSupported(a) && !isMogrtPreviewRendered(a));
      const anyUnrendered = unrendered.length > 0;
      els.btnLoadStatus.classList.toggle("needs-render", anyUnrendered);
      if (anyUnrendered) {
        const folderNames = Array.from(new Set(unrendered.map(a => `${a.category}${a.subfolder ? "/" + a.subfolder : ""}`))).slice(0, 3);
        els.btnLoadStatus.title = `${unrendered.length} asset(s) need rendering (${folderNames.join(", ")}${unrendered.length > 3 ? ", ..." : ""})`;
      } else {
        els.btnLoadStatus.title = `All previews rendered (${state.assets.length} assets loaded) — Click for Help`;
      }

      const unrenderedByCat = new Set(unrendered.map(a => a.category));
      const hasFavUnrendered = unrendered.some(a => state.favorites.has(a.id));
      document.querySelectorAll("#topCategoryBar .top-cat-btn").forEach(btn => {
        const cat = btn.dataset.category;
        const needsRender = cat === "favorite" ? hasFavUnrendered : unrenderedByCat.has(cat);
        const wrap = btn.querySelector(".top-cat-icon-wrap");
        if (!wrap) return;
        let dot = wrap.querySelector(".top-cat-render-dot");
        if (needsRender && !dot) {
          dot = document.createElement("span");
          dot.className = "top-cat-render-dot";
          dot.setAttribute("aria-hidden", "true");
          wrap.appendChild(dot);
        } else if (!needsRender && dot) {
          dot.remove();
        }
      });
    }, 120);
  }

  function setAssetsLoadStatus(isReady) {
    if (!els.btnLoadStatus) return;
    if (isReady) {
      els.btnLoadStatus.classList.remove("loading");
      els.btnLoadStatus.classList.add("ready");
      els.btnLoadStatus.innerHTML = `<span class="load-status-dot"></span>`;
      updateGlobalRenderStatusDot();
    } else {
      els.btnLoadStatus.classList.remove("ready");
      els.btnLoadStatus.classList.remove("needs-render");
      els.btnLoadStatus.classList.add("loading");
      els.btnLoadStatus.innerHTML = `<span class="load-spinner"></span>`;
      els.btnLoadStatus.title = "Loading assets...";
    }
  }

  // Load custom folders from localStorage
  function loadCustomFolders() {
    try {
      const stored = localStorage.getItem("premiere_custom_subfolders");
      if (stored) {
        const savedFolders = JSON.parse(stored);
        Object.keys(savedFolders).forEach(category => {
          if (!Array.isArray(savedFolders[category])) return;
          if (!Array.isArray(state.customFolders[category])) state.customFolders[category] = [];
          state.customFolders[category] = savedFolders[category].filter(folder => !PREMADE_SUBFOLDERS.has(folder));
        });
        localStorage.setItem("premiere_custom_subfolders", JSON.stringify(state.customFolders));
      }
    } catch (e) {
      console.warn("Could not load custom folders", e);
    }
  }

  const SHARED_STORAGE_KEYS = [
    "demon_custom_imported_assets",
    "premiere_custom_subfolders",
    "premiere_asset_mgr_favorites",
    "demon_asset_folder_overrides",
    "demon_deleted_asset_ids",
    "demon_renamed_subfolders",
    "demon_renamed_main_categories",
    "demon_preview_cache_dir",
    "demon_audio_volume"
  ];

  let _sharedSaveTimer = null;
  function persistSharedLibrary() {
    if (typeof PProBridge === "undefined" || !PProBridge.saveSharedLibrary) return;
    clearTimeout(_sharedSaveTimer);
    _sharedSaveTimer = setTimeout(() => {
      try {
        const payload = {};
        SHARED_STORAGE_KEYS.forEach(k => {
          const val = localStorage.getItem(k);
          if (val !== null) payload[k] = val;
        });
        if (PProBridge.saveSharedLibrary(payload)) {
          state.lastSharedSyncAt = Date.now();
        }
      } catch (e) {}
    }, 200);
  }

  function syncFromSharedLibrary(reloadUI = false) {
    if (typeof PProBridge === "undefined" || !PProBridge.loadSharedLibrary) return;
    const shared = PProBridge.loadSharedLibrary();
    if (!shared) {
      persistSharedLibrary();
      return;
    }
    if (shared.updatedAt && shared.updatedAt <= state.lastSharedSyncAt) return;
    try {
      SHARED_STORAGE_KEYS.forEach(k => {
        if (Object.prototype.hasOwnProperty.call(shared, k) && typeof shared[k] === "string") {
          localStorage.setItem(k, shared[k]);
        }
      });
      state.lastSharedSyncAt = shared.updatedAt || Date.now();
      if (reloadUI) {
        loadFavorites();
        loadCustomFolders();
        loadDefaultAssets();
        renderSubfolders();
        renderBreadcrumbs();
        renderTags();
        renderAssets();
        updateGlobalRenderStatusDot();
      }
    } catch (e) {}
  }

  function saveCustomFolders() {
    try {
      localStorage.setItem("premiere_custom_subfolders", JSON.stringify(state.customFolders));
      persistSharedLibrary();
    } catch (e) {
      console.warn("Could not save custom folders", e);
    }
  }

  // Load favorites from localStorage
  function loadFavorites() {
    try {
      const stored = localStorage.getItem("premiere_asset_mgr_favorites");
      if (stored) {
        state.favorites = new Set(JSON.parse(stored));
      }
    } catch (e) {
      console.warn("Could not load favorites from storage", e);
    }
  }

  function saveFavorites() {
    try {
      localStorage.setItem("premiere_asset_mgr_favorites", JSON.stringify(Array.from(state.favorites)));
      persistSharedLibrary();
    } catch (e) {
      console.warn("Could not save favorites", e);
    }
  }

  function getAssetDedupeKey(asset) {
    if (!asset) return "";
    const cat = String(asset.category || "").toLowerCase().trim();
    const rawPath = String(asset.nativePath || asset.filePath || "").replace(/\\/g, "/").trim().toLowerCase();
    if (rawPath && (rawPath.includes("/") || rawPath.includes(":"))) {
      return `${cat}::path::${rawPath}`;
    }
    const sub = String(asset.subfolder || "").trim().toLowerCase();
    const name = String(asset.name || "").trim().toLowerCase();
    return `${cat}::sub::${sub}::${name}`;
  }

  function dedupeAssetsList(list) {
    const seen = new Set();
    const result = [];
    for (const a of list) {
      if (!a) continue;
      const key = getAssetDedupeKey(a);
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      result.push(a);
    }
    return result;
  }

  function filterUniqueNewAssets(newAssets) {
    const existingKeys = new Set(state.assets.map(getAssetDedupeKey).filter(Boolean));
    const unique = [];
    let skippedDupes = 0;
    for (const a of newAssets) {
      const key = getAssetDedupeKey(a);
      if (key && existingKeys.has(key)) {
        skippedDupes++;
        continue;
      }
      if (key) existingKeys.add(key);
      unique.push(a);
    }
    return { unique, skippedDupes };
  }

  // Load preset + imported custom assets + folder overrides
  function loadDefaultAssets() {
    let imported = [];
    try {
      const storedImported = localStorage.getItem("demon_custom_imported_assets");
      if (storedImported) {
        imported = JSON.parse(storedImported);
      }
    } catch (e) {
      console.warn("Could not load imported assets", e);
    }

    let folderOverrides = {};
    try {
      const storedOverrides = localStorage.getItem("demon_asset_folder_overrides");
      if (storedOverrides) {
        folderOverrides = JSON.parse(storedOverrides);
      }
    } catch (e) {
      console.warn("Could not load folder overrides", e);
    }
    state.assetFolderOverrides = folderOverrides;

    let deletedIds = [];
    try {
      const storedDeleted = localStorage.getItem("demon_deleted_asset_ids");
      if (storedDeleted) deletedIds = JSON.parse(storedDeleted);
    } catch (e) {}
    state.deletedAssetIds = new Set(deletedIds);

    const filtered = [...PRESET_ASSETS, ...imported].filter(a => !a.isPreset && !state.deletedAssetIds.has(a.id));
    filtered.forEach(a => {
      if (Object.prototype.hasOwnProperty.call(folderOverrides, a.id)) {
        a.subfolder = folderOverrides[a.id];
      }
    });

    const all = dedupeAssetsList(filtered);
    state.assets = all;
    if (all.length < filtered.length) {
      try {
        localStorage.setItem("demon_custom_imported_assets", JSON.stringify(all.filter(a => a.isCustom)));
      } catch (e) {}
    }
    updateCounts();
  }

  function saveCustomImportedAssets() {
    try {
      const customOnly = state.assets.filter(a => a.isCustom);
      localStorage.setItem("demon_custom_imported_assets", JSON.stringify(customOnly));
      persistSharedLibrary();
    } catch (e) {
      console.warn("Could not save custom assets", e);
    }
  }

  function saveFolderOverrides() {
    try {
      localStorage.setItem("demon_asset_folder_overrides", JSON.stringify(state.assetFolderOverrides));
      persistSharedLibrary();
    } catch (e) {
      console.warn("Could not save folder overrides", e);
    }
  }

  function updateCounts() {
    if (els.totalAssetCount) {
      els.totalAssetCount.textContent = `${state.assets.length} Assets`;
    }
    setAssetsLoadStatus(true);
  }

  // Render Left Accordion Tree (Category -> Subfolder -> Assets)
  function renderSubfolders() {
    if (!els.treeList) return;

    const chevronSvg = (open) => `<svg class="tree-chevron ${open ? "open" : ""}" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 2.5L8 6l-3.5 3.5"/></svg>`;
    const folderSvg = `<svg class="tree-folder-svg" viewBox="0 0 24 24" fill="none" stroke="#f1c40f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`;

    const CATEGORIES = [
      { id: "mogrt", label: "MOGRTs" },
      { id: "transition", label: "Transitions" },
      { id: "backgrounds", label: "Backgrounds" },
      { id: "overlay", label: "Overlays" },
      { id: "sfx", label: "SFX" },
      { id: "music", label: "BG Music" },
      { id: "favorite", label: "Favorites" },
      { id: "myfolder", label: "My folder" }
    ];
    try { localStorage.removeItem("demon_custom_main_categories"); } catch (e) {}
    try {
      const renMainMap = JSON.parse(localStorage.getItem("demon_renamed_main_categories") || "{}");
      CATEGORIES.forEach(c => {
        if (renMainMap[c.id]) c.label = renMainMap[c.id];
      });
    } catch (e) {}

    let html = "";
    try {
      const renMap = JSON.parse(localStorage.getItem("demon_renamed_subfolders") || "{}");
      let clearedStaleDeleteMappings = false;
      Object.keys(renMap).forEach(key => {
        const splitAt = key.indexOf("::");
        if (splitAt < 0 || renMap[key] !== "Unsorted") return;
        const category = key.slice(0, splitAt);
        const folder = key.slice(splitAt + 2);
        if (Array.isArray(state.customFolders[category]) && state.customFolders[category].includes(folder)) {
          delete renMap[key];
          clearedStaleDeleteMappings = true;
        }
      });
      if (clearedStaleDeleteMappings) localStorage.setItem("demon_renamed_subfolders", JSON.stringify(renMap));
      if (Object.keys(renMap).length > 0) {
        state.assets.forEach(a => {
          const key = `${a.category}::${a.subfolder}`;
          if (renMap[key]) a.subfolder = renMap[key];
        });
      }
    } catch (e) {}
    const CAT_ICONS = {
      mogrt: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18"/><path d="M9 9v11"/><path d="M13 13l4 2.5-4 2.5V13z" fill="currentColor" fill-opacity="0.22"/></svg>`,
      transition: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M14 5L10 19"/><path d="M3 19L14 5H5a2 2 0 0 0-2 2v12z" fill="currentColor" fill-opacity="0.2"/></svg>`,
      backgrounds: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5" fill="currentColor" fill-opacity="0.3"/><path d="M3 16l5-4 4 3 3-2.5 6 4.5"/></svg>`,
      overlay: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="13" height="13" rx="2"/><rect x="8" y="8" width="13" height="13" rx="2" fill="currentColor" fill-opacity="0.18"/></svg>`,
      sfx: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10v4"/><path d="M8 7v10"/><path d="M12 4v16"/><path d="M16 8v8"/><path d="M20 11v2"/></svg>`,
      music: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3" fill="currentColor" fill-opacity="0.2"/><circle cx="18" cy="16" r="3" fill="currentColor" fill-opacity="0.2"/></svg>`,
      favorite: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor" fill-opacity="0.2"/></svg>`,
      _default: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" fill="currentColor" fill-opacity="0.16"/></svg>`
    };

    const topCatBar = document.getElementById("topCategoryBar");
    if (topCatBar) {
      topCatBar.innerHTML = CATEGORIES.map(catObj => {
        const isAct = state.activeCategory === catObj.id;
        const icon = CAT_ICONS[catObj.id] || CAT_ICONS._default;
        const catNeedsRender = catObj.id === "favorite"
          ? state.assets.some(a => state.favorites.has(a.id) && isPreviewRenderSupported(a) && !isMogrtPreviewRendered(a))
          : state.assets.some(a => a.category === catObj.id && isPreviewRenderSupported(a) && !isMogrtPreviewRendered(a));
        return `
          <button class="top-cat-btn ${isAct ? "active" : ""}" data-category="${catObj.id}" title="${catObj.label}">
            <span class="top-cat-icon-wrap">${icon}${catNeedsRender ? `<span class="top-cat-render-dot" aria-hidden="true"></span>` : ""}</span>${isAct ? `<span>${catObj.label}</span>` : ""}
          </button>
        `;
      }).join("");

      topCatBar.querySelectorAll(".top-cat-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          if (state.activeCategory) {
            state.lastFolderByCategory[state.activeCategory] = state.activeFolder;
          }
          state.activeCategory = btn.dataset.category;
          state.activeFolder = state.lastFolderByCategory[state.activeCategory] || "all";
          state.selectedSubfolders = state.activeFolder !== "all" ? new Set([state.activeFolder]) : new Set();
          state.focusedTreeAssetId = null;
          state.selectedAsset = null;
          state.activeTag = "all";
          renderSubfolders();
          renderBreadcrumbs();
          renderTags();
          renderAssets();
        });
      });
    }

    const activeCatObj = CATEGORIES.find(c => c.id === state.activeCategory);
    if (activeCatObj) {
      const cat = activeCatObj.id;
      const catAssets = cat === "favorite"
        ? state.assets.filter(a => state.favorites.has(a.id))
        : state.assets.filter(a => a.category === cat);

      if (cat === "favorite") {
        catAssets.forEach(a => {
          const isSel = (state.selectedAsset && state.selectedAsset.id === a.id) || state.selectedTreeAssetIds.has(a.id);
          html += `<button class="tree-asset-btn ${isSel ? "selected" : ""}" data-id="${a.id}" draggable="true" title="${a.name}">${a.cleanName || a.name}</button>`;
        });
      } else {
        const folderSet = new Set(state.customFolders[cat] || []);
        catAssets.forEach(a => {
          if (a.subfolder) folderSet.add(a.subfolder);
        });

        const allFolders = Array.from(folderSet);
        const topFolders = allFolders.filter(f => !f.includes(" / "));

        function renderFolderNode(f, depth) {
          const subAssets = catAssets.filter(a => a.subfolder === f);
          const childPrefix = f + " / ";
          const directChildren = allFolders.filter(cf => cf.startsWith(childPrefix) && !cf.slice(childPrefix.length).includes(" / "));
          const directFolderCount = directChildren.length;
          const subKey = `${cat}::${f}`;
          const isSubExpanded = state.expandedSubfolders.has(subKey);
          const isSubActive = state.activeFolder === f || (state.selectedSubfolders && state.selectedSubfolders.has(f));
          const displayTitle = f.includes(" / ") ? f.split(" / ").pop() : f;
          const padLeft = 8 + depth * 16;
          const folderRowTag = state.subfolderEditMode ? "div" : "button";
          const countLabel = directFolderCount > 0 ? `${directFolderCount}f · ${subAssets.length}` : `${subAssets.length}`;
          const countTitle = directFolderCount > 0
            ? `${directFolderCount} direct subfolder(s), ${subAssets.length} asset(s)`
            : `${subAssets.length} asset(s)`;

          html += `
            <${folderRowTag} class="tree-sub-btn ${isSubActive ? "active" : ""}" data-category="${cat}" data-folder="${f}" draggable="true" title="${f}" style="padding-left:${padLeft}px;" ${state.subfolderEditMode ? 'role="button" tabindex="0"' : ""}>
              <span style="display:flex; align-items:center; gap:6px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                ${chevronSvg(isSubExpanded)}
                ${folderSvg}
                <span>${displayTitle}</span>
              </span>
              ${state.subfolderEditMode
                ? `<span class="folder-edit-controls"><input type="checkbox" class="subfolder-delete-checkbox" data-category="${cat}" data-folder="${f}" ${state.selectedFoldersForDelete.has(`${cat}::${f}`) ? "checked" : ""} title="Select ${f} for deletion" aria-label="Select ${f} for deletion"><span class="sub-inline-rename" data-category="${cat}" data-folder="${f}" title="Rename ${f}" role="button" tabindex="0"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" fill="currentColor" fill-opacity="0.18"/></svg></span></span>`
                : `<span class="tree-count" title="${countTitle}">${countLabel}</span>`}
            </${folderRowTag}>
          `;

          if (isSubExpanded) {
            directChildren.forEach(cf => renderFolderNode(cf, depth + 1));

            if (subAssets.length > 0) {
              html += `<div class="tree-asset-list" style="padding-left:${padLeft + 14}px;">`;
              subAssets.forEach(a => {
                const isSel = (state.selectedAsset && state.selectedAsset.id === a.id) || state.selectedTreeAssetIds.has(a.id);
                html += `<button class="tree-asset-btn ${isSel ? "selected" : ""}" data-id="${a.id}" draggable="true" title="${a.name} (Double-click to Timeline)">${a.cleanName || a.name}</button>`;
              });
              html += `</div>`;
            }
          }
        }

        topFolders.forEach(f => renderFolderNode(f, 0));
      }
    }

    els.treeList.innerHTML = html;

    // Allow assets to be dropped onto a folder, and subfolders to be reordered via drag & drop.
    const getParentPrefix = (f) => (f && f.includes(" / ")) ? f.slice(0, f.lastIndexOf(" / ")) : "";
    els.treeList.querySelectorAll(".tree-sub-btn").forEach(folderBtn => {
      folderBtn.addEventListener("dragstart", (e) => {
        if (e.target && e.target.closest && e.target.closest(".tree-asset-btn")) return;
        const cat = folderBtn.dataset.category;
        const folder = folderBtn.dataset.folder;
        if (!cat || !folder || folder === "all") return;
        state.draggingSubfolder = { category: cat, folder };
        e.dataTransfer.setData("application/x-demon-subfolder", JSON.stringify({ category: cat, folder }));
        e.dataTransfer.effectAllowed = "move";
        folderBtn.classList.add("dragging");
      });
      folderBtn.addEventListener("dragend", () => {
        state.draggingSubfolder = null;
        folderBtn.classList.remove("dragging");
        els.treeList.querySelectorAll(".tree-sub-btn").forEach(b => b.classList.remove("drop-before", "drop-after", "drop-target"));
      });
      folderBtn.addEventListener("dragover", (e) => {
        const types = Array.from((e.dataTransfer && e.dataTransfer.types) || []);
        if (types.includes("application/x-demon-subfolder") && state.draggingSubfolder) {
          const targetCat = folderBtn.dataset.category;
          const targetFolder = folderBtn.dataset.folder;
          if (state.draggingSubfolder.category !== targetCat || state.draggingSubfolder.folder === targetFolder) return;
          if (getParentPrefix(state.draggingSubfolder.folder) !== getParentPrefix(targetFolder)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          const rect = folderBtn.getBoundingClientRect();
          const isBefore = e.clientY < rect.top + rect.height / 2;
          folderBtn.classList.toggle("drop-before", isBefore);
          folderBtn.classList.toggle("drop-after", !isBefore);
          return;
        }
        if (!e.dataTransfer || !types.includes("application/x-demon-asset-id")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        folderBtn.classList.add("drop-target");
      });
      folderBtn.addEventListener("dragleave", () => {
        folderBtn.classList.remove("drop-target", "drop-before", "drop-after");
      });
      folderBtn.addEventListener("drop", (e) => {
        const subRaw = e.dataTransfer && e.dataTransfer.getData("application/x-demon-subfolder");
        if (subRaw || state.draggingSubfolder) {
          let draggedSub = state.draggingSubfolder;
          if (subRaw) {
            try { draggedSub = JSON.parse(subRaw); } catch (err) {}
          }
          const targetCat = folderBtn.dataset.category;
          const targetFolder = folderBtn.dataset.folder;
          const rect = folderBtn.getBoundingClientRect();
          const isBefore = e.clientY < rect.top + rect.height / 2;
          folderBtn.classList.remove("drop-before", "drop-after", "drop-target");
          state.draggingSubfolder = null;

          if (!draggedSub || draggedSub.category !== targetCat || draggedSub.folder === targetFolder) return;
          if (getParentPrefix(draggedSub.folder) !== getParentPrefix(targetFolder)) return;

          e.preventDefault();
          e.stopPropagation();

          const cat = targetCat;
          const folderSet = new Set(state.customFolders[cat] || []);
          state.assets.forEach(a => { if (a.category === cat && a.subfolder) folderSet.add(a.subfolder); });
          const ordered = Array.from(folderSet).filter(f => f !== draggedSub.folder);
          const targetIdx = ordered.indexOf(targetFolder);
          if (targetIdx === -1) return;
          ordered.splice(isBefore ? targetIdx : targetIdx + 1, 0, draggedSub.folder);
          state.customFolders[cat] = ordered;
          saveCustomFolders();
          renderSubfolders();
          showToast("↕️ Subfolder order updated!");
          return;
        }

        const assetId = e.dataTransfer && e.dataTransfer.getData("application/x-demon-asset-id");
        if (!assetId) return;
        e.preventDefault();
        e.stopPropagation();
        folderBtn.classList.remove("drop-target");
        const dragged = state.assets.find(a => a.id === assetId);
        const targetCategory = folderBtn.dataset.category;
        const targetFolder = folderBtn.dataset.folder;
        if (!dragged || dragged.category !== targetCategory) {
          showToast("⚠️ Asset ko usi category ke folder me drop karein.");
          return;
        }
        const selectedIds = state.selectedAssetIds.has(assetId)
          ? Array.from(state.selectedAssetIds)
          : [assetId];
        const moving = selectedIds.map(id => state.assets.find(a => a.id === id))
          .filter(a => a && a.category === targetCategory);
        moving.forEach(a => {
          a.subfolder = targetFolder;
          state.assetFolderOverrides[a.id] = targetFolder;
          state.selectedAssetIds.delete(a.id);
          state.selectedMogrtRenderIds.delete(a.id);
        });
        saveFolderOverrides();
        saveCustomImportedAssets();
        state.activeCategory = targetCategory;
        state.activeFolder = targetFolder;
        state.selectedSubfolders = new Set([targetFolder]);
        renderSubfolders();
        renderBreadcrumbs();
        renderTags();
        renderAssets();
        updateBatchRenderButtonLabel();
        showToast(`📁 ${moving.length} asset(s) moved to "${targetFolder}".`);
      });
    });

    els.treeList.querySelectorAll(".main-inline-rename").forEach(el => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const cat = el.dataset.category;
        const oldLabel = el.dataset.label;
        if (!cat || !oldLabel) return;
        const newLabelRaw = prompt(`Rename main folder "${oldLabel}" to:`, oldLabel);
        if (!newLabelRaw) return;
        const newLabel = newLabelRaw.trim();
        if (!newLabel || newLabel === oldLabel) return;

        try {
          const renMainMap = JSON.parse(localStorage.getItem("demon_renamed_main_categories") || "{}");
          renMainMap[cat] = newLabel;
          localStorage.setItem("demon_renamed_main_categories", JSON.stringify(renMainMap));
        } catch (err) {}
        try {
          const customMains = JSON.parse(localStorage.getItem("demon_custom_main_categories") || "[]");
          const idx = customMains.findIndex(c => c.id === cat);
          if (idx !== -1) {
            customMains[idx].label = newLabel;
            localStorage.setItem("demon_custom_main_categories", JSON.stringify(customMains));
          }
        } catch (err) {}
        renderSubfolders();
        showToast(`✅ Main folder renamed to "${newLabel}"`);
      });
    });

    els.treeList.querySelectorAll(".main-inline-delete").forEach(el => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const cat = el.dataset.category;
        const label = el.dataset.label;
        if (!cat) return;
        if (!confirm(`Main folder "${label}" ko delete karein?`)) return;

        try {
          const customMains = JSON.parse(localStorage.getItem("demon_custom_main_categories") || "[]");
          const filtered = customMains.filter(c => c.id !== cat);
          localStorage.setItem("demon_custom_main_categories", JSON.stringify(filtered));
        } catch (err) {}
        if (state.customFolders && state.customFolders[cat]) {
          delete state.customFolders[cat];
          saveCustomFolders();
        }
        if (state.activeCategory === cat) {
          state.activeCategory = "sfx";
          state.activeFolder = "all";
        }
        renderSubfolders();
        renderAssets();
        showToast(`🗑️ Main folder "${label}" deleted!`);
      });
    });

    els.treeList.querySelectorAll(".sub-inline-rename").forEach(el => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const cat = el.dataset.category;
        const oldName = el.dataset.folder;
        if (!cat || !oldName) return;
        const newNameRaw = prompt(`Rename subfolder "${oldName}" to:`, oldName);
        if (!newNameRaw) return;
        const newName = newNameRaw.trim();
        if (!newName || newName === oldName) return;

        if (state.customFolders && Array.isArray(state.customFolders[cat])) {
          state.customFolders[cat] = state.customFolders[cat].map(f => f === oldName ? newName : f);
          if (oldName === "Unsorted") state.customFolders[cat] = state.customFolders[cat].filter(f => f !== "Unsorted");
          if (!state.customFolders[cat].includes(newName)) state.customFolders[cat].push(newName);
          saveCustomFolders();
        }
        try {
          const renMap = JSON.parse(localStorage.getItem("demon_renamed_subfolders") || "{}");
          Object.keys(renMap).forEach(k => {
            if (k.startsWith(`${cat}::`) && renMap[k] === oldName) renMap[k] = newName;
          });
          if (oldName === "Unsorted") delete renMap[`${cat}::Unsorted`];
          else renMap[`${cat}::${oldName}`] = newName;
          localStorage.setItem("demon_renamed_subfolders", JSON.stringify(renMap));
        } catch (err) {}
        state.assets.forEach(a => {
          if (a.category === cat && a.subfolder === oldName) {
            a.subfolder = newName;
            state.assetFolderOverrides[a.id] = newName;
          }
        });
        saveFolderOverrides();
        if (state.expandedSubfolders && state.expandedSubfolders.has(`${cat}::${oldName}`)) {
          state.expandedSubfolders.delete(`${cat}::${oldName}`);
          state.expandedSubfolders.add(`${cat}::${newName}`);
        }
        if (state.activeFolder === oldName) state.activeFolder = newName;
        if (PProBridge && PProBridge.syncSubfolderOnDisk) {
          PProBridge.syncSubfolderOnDisk(cat, oldName, newName, state.assets);
        }
        saveCustomImportedAssets();
        renderSubfolders();
        renderBreadcrumbs();
        renderAssets();
        showToast(`✅ Subfolder renamed to "${newName}"`);
      });
    });

    if (els.btnBatchRenderMogrt && !state.isBatchRendering) {
      const showBatch = ["mogrt", "transition", "overlay", "backgrounds", "myfolder"].includes(state.activeCategory);
      els.btnBatchRenderMogrt.style.display = showBatch ? "inline-flex" : "none";
      updateBatchRenderButtonLabel();
    }
  }

  function setupSidebarResizer() {
    const handle = els.sidebarResizer;
    const sidebar = els.treeSidebar;
    if (!handle || !sidebar) return;

    try {
      const saved = localStorage.getItem("demon_sidebar_width");
      if (saved) sidebar.style.width = saved;
    } catch (e) {}

    let isResizing = false;
    let startX = 0;
    let startW = 0;

    handle.addEventListener("mousedown", (e) => {
      isResizing = true;
      startX = e.clientX;
      startW = sidebar.getBoundingClientRect().width;
      handle.classList.add("resizing");
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    });

    window.addEventListener("mousemove", (e) => {
      if (!isResizing) return;
      const newW = Math.max(150, Math.min(360, startW + (e.clientX - startX)));
      sidebar.style.width = `${newW}px`;
    });

    window.addEventListener("mouseup", () => {
      if (isResizing) {
        isResizing = false;
        handle.classList.remove("resizing");
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        try {
          localStorage.setItem("demon_sidebar_width", sidebar.style.width);
        } catch (e) {}
      }
    });
  }

  function setSelectionToolbarButton(button, iconName, label, count = 0) {
    if (!button) return;
    const paths = {
      select: '<path d="M9 5h10v14H9z"/><path d="M5 8H4v13h11v-1"/><path d="m12 12 2 2 4-4"/>',
      done: '<path d="m5 12 4 4L19 6"/>',
      render: '<rect x="3" y="4" width="18" height="16" rx="2.5" fill="currentColor" fill-opacity="0.14"/><polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" fill-opacity="0.35"/>',
      stop: '<path d="M6 6h12v12H6z"/>',
      delete: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
      move: '<path d="M3 7h7l2 2h9v11H3z"/><path d="M12 12v5m-2-2 2 2 2-2"/>'
    };
    const countText = count > 0 ? ` (${count > 99 ? "99+" : count})` : "";
    button.innerHTML = `<svg class="selection-toolbar-icon" viewBox="0 0 24 24" aria-hidden="true">${paths[iconName] || paths.select}</svg>${countText ? `<span class="selection-toolbar-count-text">${countText}</span>` : ""}`;
    button.classList.toggle("has-count", !!countText);
    button.setAttribute("aria-label", `${label}${countText}`);
    button.title = `${label}${countText}`;
  }

  function updateBatchRenderButtonLabel() {
    if (!els.btnBatchRenderMogrt || state.isBatchRendering) return;
    if (state.selectedMogrtRenderIds.size > 0) {
      setSelectionToolbarButton(els.btnBatchRenderMogrt, "render", `Render Selected (${state.selectedMogrtRenderIds.size})`);
    } else {
      setSelectionToolbarButton(els.btnBatchRenderMogrt, "render", "Render All");
    }
    updateMultiSelectUI();
  }

  function updateMultiSelectUI() {
    const combined = new Set([...state.selectedAssetIds, ...state.selectedMogrtRenderIds]);
    if (els.btnBatchRenderMogrt) {
      els.btnBatchRenderMogrt.style.order = "3";
      if (state.multiSelectMode) {
        const renderCount = Array.from(new Set([...state.selectedAssetIds, ...state.selectedMogrtRenderIds]))
          .filter(id => isPreviewRenderSupported(state.assets.find(a => a.id === id))).length;
        const canRender = renderCount > 0;
        els.btnBatchRenderMogrt.style.display = "inline-flex";
        setSelectionToolbarButton(els.btnBatchRenderMogrt, "render", "Render", renderCount);
        els.btnBatchRenderMogrt.disabled = !canRender;
        els.btnBatchRenderMogrt.title = canRender ? "Selected items ke previews render karein" : "Render ke liye MOGRT ya video asset select karein";
      } else {
        const showBatch = ["mogrt", "transition", "overlay", "backgrounds", "myfolder"].includes(state.activeCategory);
        els.btnBatchRenderMogrt.style.display = showBatch ? "inline-flex" : "none";
        setSelectionToolbarButton(els.btnBatchRenderMogrt, "render", "Render All");
        els.btnBatchRenderMogrt.disabled = false;
        els.btnBatchRenderMogrt.title = "Current folder ke previews render karein";
      }
    }
    if (els.btnDeleteSelected) {
      els.btnDeleteSelected.style.display = state.multiSelectMode ? "inline-flex" : "none";
      setSelectionToolbarButton(els.btnDeleteSelected, "delete", combined.size ? `Delete (${combined.size})` : "Delete", combined.size);
      els.btnDeleteSelected.style.order = "2";
    }
    if (els.btnMoveSelected) {
      els.btnMoveSelected.style.display = state.multiSelectMode ? "inline-flex" : "none";
      els.btnMoveSelected.disabled = combined.size === 0;
      setSelectionToolbarButton(els.btnMoveSelected, "move", `Move (${combined.size})`, combined.size);
      els.btnMoveSelected.style.order = "1";
    }
  }

  // Real-time check: does this MOGRT or video asset need/have a rendered preview?
  function isRenderableAsset(asset) {
    if (!asset || asset.isPreset) return false;
    if (asset.category === "mogrt") return true;
    if (/\.(mov|avi|mkv|wmv|flv|mts|m2ts)$/i.test(asset.name || "")) return true;
    return false;
  }

  function isPreviewRenderSupported(asset) {
    return isRenderableAsset(asset) || Boolean(asset && /\.(mp4|webm|m4v)$/i.test(asset.name || ""));
  }

  async function renderAssetMidThumbnail(asset) {
    if (!asset || !PProBridge || !PProBridge.getVideoMidThumbnail) return null;
    const url = await PProBridge.getVideoMidThumbnail(asset);
    if (url) asset.videoMidThumbUrl = url;
    return url;
  }

  function isMogrtPreviewRendered(asset) {
    if (!isPreviewRenderSupported(asset)) return false;

    if (typeof require === "function") {
      try {
        const fs = require("fs");
        const path = require("path");
        const os = require("os");

        // 1. Verify existing previewVideoUrl on disk if it's a rendered video file:/// URL
        if (asset.previewVideoUrl && asset.previewVideoUrl.startsWith("file:///") && !/\.mov$/i.test(asset.previewVideoUrl)) {
          const diskPath = decodeURIComponent(asset.previewVideoUrl.replace("file:///", ""));
          const expectedCacheBase = PProBridge.getAssetPreviewCacheBase ? PProBridge.getAssetPreviewCacheBase(asset) : null;
          const previewLeaf = path.basename(diskPath);
          const isOldSharedPreview = /_preview2s_low\.mp4$/i.test(previewLeaf) || /_mogrt_preview3s\.mp4$/i.test(previewLeaf) || (/_preview2s_vp8\.webm$/i.test(previewLeaf) && expectedCacheBase && !previewLeaf.startsWith(expectedCacheBase));
          if (!isOldSharedPreview && fs.existsSync(diskPath) && fs.statSync(diskPath).size > 1024) {
            return true;
          } else {
            // File was deleted! Clear stale cache so checkbox returns
            asset.previewVideoUrl = null;
            delete state.mogrtMediaCache[asset.id];
          }
        } else if (asset.previewVideoUrl && /\.mov$/i.test(asset.previewVideoUrl)) {
          asset.previewVideoUrl = null;
        }

        // 2. Check active Preview Cache Dir
        const cacheDir = PProBridge.getPreviewCacheDir && PProBridge.getPreviewCacheDir();
        if (!cacheDir) return false;
        const cacheBase = PProBridge.getAssetPreviewCacheBase ? PProBridge.getAssetPreviewCacheBase(asset) : (asset.cleanName || asset.name || "mogrt").replace(/[^a-zA-Z0-9_-]/g, "_");
        const cachedPreview = path.join(cacheDir, cacheBase + (asset.category === "mogrt" ? "_mogrt_preview3s.mp4" : "_preview2s_vp8.webm"));
        if (fs.existsSync(cachedPreview) && fs.statSync(cachedPreview).size > 1024) {
          asset.previewVideoUrl = "file:///" + cachedPreview.replace(/\\/g, "/");
          return true;
        }

        // 3. Check sidecar .mp4/.webm video next to .mogrt or .mov (never match .mp4/.webm itself!)
        const filePath = asset.nativePath || asset.filePath;
        if (filePath && isRenderableAsset(asset)) {
          const dir = path.dirname(filePath);
          const base = path.basename(filePath, path.extname(filePath));
          for (const ext of [".mp4", ".webm"]) {
            const sidecarVid = path.join(dir, base + ext);
            if (fs.existsSync(sidecarVid)) {
              asset.previewVideoUrl = "file:///" + sidecarVid.replace(/\\/g, "/");
              return true;
            }
          }
        }
      } catch (e) {}
    }

    if (asset.previewVideoUrl && !asset.previewVideoUrl.startsWith("file:///")) return true;
    if (state.mogrtMediaCache[asset.id] && state.mogrtMediaCache[asset.id].videoUrl) return true;
    return false;
  }

  // Render Breadcrumbs for current drill-down
  function renderBreadcrumbs() {
    if (!els.breadcrumbBar || !els.breadcrumbTrail) return;
    if (!state.activeFolder || state.activeFolder === "all") {
      els.breadcrumbBar.style.display = "none";
      return;
    }

    els.breadcrumbBar.style.display = "flex";
    const parts = state.activeFolder.split(" / ");
    let html = `<button class="breadcrumb-crumb" data-folder="all">Home</button>`;
    let accum = "";

    parts.forEach((part, index) => {
      accum = index === 0 ? part : `${accum} / ${part}`;
      html += `<span class="breadcrumb-sep">/</span>`;
      const isLast = index === parts.length - 1;
      html += `<button class="breadcrumb-crumb ${isLast ? "current" : ""}" data-folder="${accum}">📁 ${part}</button>`;
    });

    els.breadcrumbTrail.innerHTML = html;
  }

  // Setup Draggable Splitter & Size Presets for Preview Window
  function setupResizer() {
    const handle = els.resizerHandle;
    const pane = els.previewSidePane;
    if (!handle || !pane) return;

    let isResizing = false;
    let startX = 0;
    let startWidth = 0;

    try {
      const savedWidth = localStorage.getItem("premiere_preview_width");
      if (savedWidth) {
        pane.style.width = `${Math.max(180, Math.min(650, parseInt(savedWidth, 10)))}px`;
      }
      const savedSize = localStorage.getItem("premiere_preview_size") || "md";
      setPreviewSize(savedSize);
    } catch (e) {}

    handle.addEventListener("mousedown", (e) => {
      isResizing = true;
      startX = e.clientX;
      startWidth = pane.getBoundingClientRect().width;
      handle.classList.add("resizing");
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    });

    window.addEventListener("mousemove", (e) => {
      if (!isResizing) return;
      const deltaX = startX - e.clientX;
      const newWidth = Math.max(180, Math.min(650, startWidth + deltaX));
      pane.style.width = `${newWidth}px`;
    });

    window.addEventListener("mouseup", () => {
      if (isResizing) {
        isResizing = false;
        handle.classList.remove("resizing");
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        try {
          localStorage.setItem("premiere_preview_width", pane.style.width);
        } catch (e) {}
      }
    });

    handle.addEventListener("dblclick", () => {
      pane.style.width = "300px";
      try {
        localStorage.setItem("premiere_preview_width", "300px");
      } catch (e) {}
      showToast("Preview window width reset to 300px");
    });
  }

  function setPreviewSize(size) {
    const box = els.previewScreenBox;
    if (!box) return;
    box.classList.remove("size-sm", "size-md", "size-lg");
    box.classList.add(`size-${size}`);

    document.querySelectorAll(".size-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.size === size);
    });

    try {
      localStorage.setItem("premiere_preview_size", size);
    } catch (e) {}
  }

  // Populate New Folder Parent Select
  function updateNewFolderParentOptions() {
    if (!els.newFolderParentSelect) return;
    const category = els.newFolderCategorySelect ? els.newFolderCategorySelect.value : state.activeCategory;
    const folders = state.customFolders[category] || [];
    let opts = `<option value="">📁 Root (Top Level Folder)</option>`;
    folders.forEach(f => {
      opts += `<option value="${f}">📁 ${f}</option>`;
    });
    els.newFolderParentSelect.innerHTML = opts;
  }

  // Event Listeners
  function attachEventListeners() {
    // Link folder
    if (els.btnLinkFolder) {
      els.btnLinkFolder.addEventListener("click", handleFolderSelection);
    }

    // Change MOGRT Preview Cache Path
    if (els.btnCachePath) {
      els.btnCachePath.addEventListener("click", async () => {
        const currentDir = PProBridge.getPreviewCacheDir ? PProBridge.getPreviewCacheDir() : "";
        let pickedPath = null;

        // 1. Try CEP cep.fs.showOpenDialogEx
        if (window.cep && window.cep.fs && window.cep.fs.showOpenDialogEx) {
          try {
            const res = window.cep.fs.showOpenDialogEx(false, true, "Select Preview Cache Folder", currentDir || "", []);
            if (res && res.err === 0 && res.data && res.data.length > 0) {
              pickedPath = res.data[0];
            }
          } catch (e) {}
        }

        // 2. Try __adobe_cep__.showOpenDialog
        if (!pickedPath && window.__adobe_cep__ && window.__adobe_cep__.showOpenDialog) {
          try {
            const folder = await PProBridge.selectFolder();
            if (folder && folder.fullPath) {
              pickedPath = folder.fullPath;
            }
          } catch (e) {}
        }

        // 3. Try Browser File System Access API folder picker
        if (!pickedPath && !window.__adobe_cep__ && typeof window.showDirectoryPicker === "function") {
          try {
            const dirHandle = await window.showDirectoryPicker({ mode: "readwrite" });
            if (dirHandle && dirHandle.name) {
              pickedPath = dirHandle.name;
            }
          } catch (e) {
            return; // user cancelled
          }
        }

        if (pickedPath) {
          localStorage.setItem("demon_preview_cache_dir", pickedPath);
          state.mogrtMediaCache = {};
          els.btnCachePath.title = `Cache Path: ${pickedPath}`;
          showToast(`💾 Preview Cache Folder set: ${pickedPath}`);
          if (state.selectedAsset && state.selectedAsset.category === "mogrt") {
            selectAsset(state.selectedAsset);
          }
        } else if (!window.__adobe_cep__) {
          const manual = prompt("Preview Cache Folder Path daalein (e.g. D:\\MogrtPreviews):", currentDir);
          if (manual !== null && manual.trim()) {
            localStorage.setItem("demon_preview_cache_dir", manual.trim());
            state.mogrtMediaCache = {};
            showToast(`💾 Preview Cache Path set: ${manual.trim()}`);
          }
        }
      });
    }
    els.btnRefresh.addEventListener("click", () => {
      showToast("🔄 Reloading Demon Assets Manager...");
      setTimeout(() => {
        window.location.reload();
      }, 150);
    });

    if (els.btnHelp) {
      els.btnHelp.addEventListener("click", showHelpInfo);
    }
    if (els.btnLoadStatus) {
      els.btnLoadStatus.addEventListener("click", showHelpInfo);
    }

    const btnMasterLibrary = document.getElementById("btnMasterLibrary");
    if (btnMasterLibrary) {
      const existingMaster = PProBridge && PProBridge.getMasterLibraryDir ? PProBridge.getMasterLibraryDir() : "";
      if (existingMaster) {
        btnMasterLibrary.title = `Master Library: ${existingMaster} (Click to change & consolidate)`;
      }
      btnMasterLibrary.addEventListener("click", async () => {
        if (!PProBridge || !PProBridge.selectFolder) return;
        const folderObj = await PProBridge.selectFolder();
        if (!folderObj || !folderObj.fullPath) return;
        PProBridge.setMasterLibraryDir(folderObj.fullPath);
        btnMasterLibrary.title = `Master Library: ${folderObj.fullPath} (Click to change & consolidate)`;
        showToast("📦 Moving all imported assets to Master Library folder...");
        const res = PProBridge.consolidateAssetsToMaster(state.assets);
        saveCustomImportedAssets();
        renderAssets();
        showToast(`✅ Master Library set! Moved: ${res.movedCount}, Already/Skipped: ${res.skippedCount}${res.failCount ? `, Failed: ${res.failCount}` : ""}`);
      });
    }

    const btnRenameSubfolder = document.getElementById("btnRenameSubfolder");
    const btnDeleteSubfolder = document.getElementById("btnDeleteSubfolder");
    const pencilIconSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" fill="currentColor" fill-opacity="0.18"/></svg>';
    const doneCheckSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" fill-opacity="0.18"/><polyline points="8 12.5 11 15.5 16.5 9.5"/></svg>';
    if (btnRenameSubfolder) {
      btnRenameSubfolder.addEventListener("click", () => {
        state.subfolderEditMode = !state.subfolderEditMode;
        state.selectedFoldersForDelete.clear();
        btnRenameSubfolder.classList.toggle("active", state.subfolderEditMode);
        btnRenameSubfolder.innerHTML = state.subfolderEditMode ? doneCheckSvg : pencilIconSvg;
        btnRenameSubfolder.style.color = state.subfolderEditMode ? "#55d98a" : "#ffd166";
        btnRenameSubfolder.title = state.subfolderEditMode ? "Save & Exit Edit Mode" : "Edit Subfolders";
        if (btnDeleteSubfolder) {
          btnDeleteSubfolder.style.display = state.subfolderEditMode ? "inline-flex" : "none";
          btnDeleteSubfolder.disabled = true;
          btnDeleteSubfolder.title = "Select subfolders to delete";
        }
        renderSubfolders();
        if (state.subfolderEditMode) {
          showToast("✏️ Edit Mode ON — Subfolder ke aage ✏️ se rename ya 🗑️ se delete karein, ✅ se save karein.");
        } else {
          showToast("✅ Changes saved!");
        }
      });
    }

    if (btnDeleteSubfolder) {
      btnDeleteSubfolder.addEventListener("click", () => {
        const selected = Array.from(state.selectedFoldersForDelete);
        if (!selected.length) {
          showToast("🗑️ Pehle pencil par click karke subfolder checkbox select karein.");
          return;
        }
        const selectedFolders = selected.map(key => {
          const splitAt = key.indexOf("::");
          return { category: key.slice(0, splitAt), folder: key.slice(splitAt + 2) };
        });
        const foldersToDelete = new Set();
        selectedFolders.forEach(({ category, folder }) => {
          (state.customFolders[category] || []).forEach(existing => {
            if (existing === folder || existing.startsWith(folder + " / ")) foldersToDelete.add(`${category}::${existing}`);
          });
          state.assets.forEach(asset => {
            if (asset.category === category && (asset.subfolder === folder || (asset.subfolder || "").startsWith(folder + " / "))) {
              foldersToDelete.add(`${category}::${asset.subfolder}`);
            }
          });
          foldersToDelete.add(`${category}::${folder}`);
        });
        if (!foldersToDelete.size) {
          showToast("⚠️ Koi folder select nahi hua.");
          return;
        }
        if (!confirm(`${selectedFolders.length} selected folder(s) aur unke andar ke saare assets ko extension se delete karein?`)) {
          return;
        }
        Object.keys(state.customFolders).forEach(category => {
          state.customFolders[category] = (state.customFolders[category] || []).filter(folder => !foldersToDelete.has(`${category}::${folder}`));
        });
        let deletedCount = 0;
        const remainingAssets = [];
        state.assets.forEach(a => {
          if (a.category && foldersToDelete.has(`${a.category}::${a.subfolder}`)) {
            if (state.currentPlayingAsset && state.currentPlayingAsset.id === a.id) {
              stopAudioPlayback();
            }
            state.deletedAssetIds.add(a.id);
            state.favorites.delete(a.id);
            state.selectedAssetIds.delete(a.id);
            state.selectedMogrtRenderIds.delete(a.id);
            delete state.assetFolderOverrides[a.id];
            if (state.selectedAsset && state.selectedAsset.id === a.id) state.selectedAsset = null;
            deletedCount++;
          } else {
            remainingAssets.push(a);
          }
        });
        state.assets = remainingAssets;
        try {
          localStorage.setItem("demon_deleted_asset_ids", JSON.stringify(Array.from(state.deletedAssetIds)));
        } catch (e) {}
        saveFavorites();
        saveCustomFolders();
        saveFolderOverrides();
        try {
          const renMap = JSON.parse(localStorage.getItem("demon_renamed_subfolders") || "{}");
          Object.keys(renMap).forEach(k => { if (foldersToDelete.has(k)) delete renMap[k]; });
          localStorage.setItem("demon_renamed_subfolders", JSON.stringify(renMap));
        } catch (e) {}
        state.selectedFoldersForDelete.clear();
        state.expandedSubfolders = new Set(Array.from(state.expandedSubfolders).filter(key => !foldersToDelete.has(key)));
        if (selectedFolders.some(({ category, folder }) => state.activeCategory === category && (state.activeFolder === folder || state.activeFolder.startsWith(folder + " / ")))) state.activeFolder = "all";
        saveCustomImportedAssets();
        updateCounts();
        renderSubfolders();
        renderBreadcrumbs();
        renderAssets();
        btnDeleteSubfolder.disabled = true;
        btnDeleteSubfolder.title = "Select subfolders to delete";
        showToast(`🗑️ ${selectedFolders.length} folder(s) aur ${deletedCount} asset(s) delete ho gaye!`);
      });
    }

    // Search
    els.searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value.trim().toLowerCase();
      els.searchClear.style.display = state.searchQuery ? "block" : "none";
      if (state.searchQuery) {
        const q = state.searchQuery;
        const matches = state.assets.filter(a => {
          const name = (a.cleanName || a.name || "").toLowerCase();
          const sub = (a.subfolder || "").toLowerCase();
          const tags = Array.isArray(a.tags) ? a.tags.join(" ").toLowerCase() : "";
          return name.includes(q) || sub.includes(q) || tags.includes(q);
        });
        state.expandedCategories.clear();
        if (state.expandedSubfolders) state.expandedSubfolders.clear();
        matches.forEach(a => {
          if (a.category) state.expandedCategories.add(a.category);
          if (state.expandedSubfolders && a.category && a.subfolder) {
            state.expandedSubfolders.add(`${a.category}::${a.subfolder}`);
          }
        });
      } else {
        state.expandedCategories.clear();
        if (state.expandedSubfolders) state.expandedSubfolders.clear();
      }
      renderSubfolders();
      renderAssets();
    });

    els.searchClear.addEventListener("click", () => {
      els.searchInput.value = "";
      state.searchQuery = "";
      els.searchClear.style.display = "none";
      state.expandedCategories.clear();
      if (state.expandedSubfolders) state.expandedSubfolders.clear();
      renderSubfolders();
      renderAssets();
    });

    // Category Tabs (guarded for legacy compatibility)
    if (els.categoryTabs) {
      els.categoryTabs.addEventListener("click", (e) => {
        const btn = e.target.closest(".tab-btn");
        if (!btn) return;
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        state.selectedFoldersForDelete.clear();
        const deleteFolderButton = document.getElementById("btnDeleteSubfolder");
        if (deleteFolderButton) deleteFolderButton.disabled = true;
        state.activeCategory = btn.dataset.category;
        state.activeFolder = "all";
        state.activeTag = "all";
        renderSubfolders();
        renderBreadcrumbs();
        renderTags();
        renderAssets();
      });
    }

    // Left Accordion Tree Clicks (Category -> Subfolder -> Asset)
    if (els.treeList) {
      els.treeList.addEventListener("click", (e) => {
        const catBtn = e.target.closest(".tree-cat-btn");
        if (catBtn) {
          const cat = catBtn.dataset.category;
          state.selectedFoldersForDelete.clear();
          const deleteFolderButton = document.getElementById("btnDeleteSubfolder");
          if (deleteFolderButton) deleteFolderButton.disabled = true;
          if (state.expandedCategories.has(cat)) {
            state.expandedCategories.delete(cat);
          } else {
            state.expandedCategories.clear();
            state.expandedCategories.add(cat);
          }
          state.activeCategory = cat;
          state.activeFolder = "all";
          state.activeTag = "all";
          // Update active class in-place without rebuilding innerHTML so dblclick still fires
          els.treeList.querySelectorAll(".tree-sub-btn").forEach(b => {
            b.classList.toggle("active", b.dataset.folder === folder && b.dataset.category === cat);
          });
          renderBreadcrumbs();
          renderTags();
          renderAssets();
          return;
        }

        const folderCheckbox = e.target.closest(".subfolder-delete-checkbox");
        if (folderCheckbox) {
          const key = `${folderCheckbox.dataset.category}::${folderCheckbox.dataset.folder}`;
          if (folderCheckbox.checked) state.selectedFoldersForDelete.add(key);
          else state.selectedFoldersForDelete.delete(key);
          const deleteFolderButton = document.getElementById("btnDeleteSubfolder");
          if (deleteFolderButton) {
            deleteFolderButton.disabled = state.selectedFoldersForDelete.size === 0;
            deleteFolderButton.title = state.selectedFoldersForDelete.size
              ? `Delete selected subfolders (${state.selectedFoldersForDelete.size})`
              : "Select subfolders to delete";
          }
          renderSubfolders();
          return;
        }

        const subBtn = e.target.closest(".tree-sub-btn");
        if (subBtn) {
          const cat = subBtn.dataset.category;
          const folder = subBtn.dataset.folder;
          if (e.target.closest(".tree-chevron") && cat && folder && folder !== "all") {
            e.stopPropagation();
            const subKey = `${cat}::${folder}`;
            if (state.expandedSubfolders.has(subKey)) state.expandedSubfolders.delete(subKey);
            else state.expandedSubfolders.add(subKey);
            renderSubfolders();
            return;
          }
          state.lastSelectionContext = "sidebar-folders";
          state.selectedTreeAssetIds.clear();
          state.focusedTreeAssetId = null;
          state.selectedAsset = null;
          els.treeList.querySelectorAll(".tree-asset-btn").forEach(b => b.classList.remove("selected"));

          if (e.shiftKey && state.lastClickedSubfolder && cat === state.activeCategory) {
            const allBtns = Array.from(els.treeList.querySelectorAll(`.tree-sub-btn[data-category="${cat}"]`));
            const idx1 = allBtns.findIndex(b => b.dataset.folder === state.lastClickedSubfolder);
            const idx2 = allBtns.findIndex(b => b.dataset.folder === folder);
            if (idx1 !== -1 && idx2 !== -1) {
              const startIdx = Math.min(idx1, idx2);
              const endIdx = Math.max(idx1, idx2);
              if (!state.selectedSubfolders) state.selectedSubfolders = new Set();
              for (let i = startIdx; i <= endIdx; i++) {
                state.selectedSubfolders.add(allBtns[i].dataset.folder);
              }
              state.activeCategory = cat;
              state.activeFolder = folder;
              els.treeList.querySelectorAll(".tree-sub-btn").forEach(b => {
                b.classList.toggle("active", b.dataset.category === cat && state.selectedSubfolders.has(b.dataset.folder));
              });
              renderBreadcrumbs();
              renderTags();
              renderAssets();
              return;
            }
          }

          if ((e.ctrlKey || e.metaKey) && cat === state.activeCategory) {
            if (!state.selectedSubfolders) state.selectedSubfolders = new Set();
            if (state.selectedSubfolders.has(folder)) {
              state.selectedSubfolders.delete(folder);
            } else {
              state.selectedSubfolders.add(folder);
              state.lastClickedSubfolder = folder;
            }
            const remaining = Array.from(state.selectedSubfolders);
            state.activeFolder = remaining.length > 0 ? remaining[remaining.length - 1] : "all";
            els.treeList.querySelectorAll(".tree-sub-btn").forEach(b => {
              b.classList.toggle("active", b.dataset.category === cat && state.selectedSubfolders.has(b.dataset.folder));
            });
            renderBreadcrumbs();
            renderTags();
            renderAssets();
            return;
          }

          state.selectedSubfolders = new Set([folder]);
          state.lastClickedSubfolder = folder;
          state.activeCategory = cat;
          state.activeFolder = folder;
          if (!state.lastFolderByCategory) state.lastFolderByCategory = {};
          state.lastFolderByCategory[cat] = folder;
          state.activeTag = "all";
          // Update active class in-place without rebuilding innerHTML so dblclick still fires
          els.treeList.querySelectorAll(".tree-sub-btn").forEach(b => {
            b.classList.toggle("active", b.dataset.folder === folder && b.dataset.category === cat);
          });
          renderBreadcrumbs();
          renderTags();
          renderAssets();
          return;
        }

        // Double-click handler attached once below

        const assetBtn = e.target.closest(".tree-asset-btn");
        if (assetBtn) {
          const asset = state.assets.find(a => a.id === assetBtn.dataset.id);
          if (asset) {
            state.lastSelectionContext = "sidebar-assets";
            els.treeList.querySelectorAll(".tree-sub-btn").forEach(b => b.classList.remove("active"));

            if (e.shiftKey && state.lastClickedTreeAssetId) {
              const allAssetBtns = Array.from(els.treeList.querySelectorAll(".tree-asset-btn"));
              const idx1 = allAssetBtns.findIndex(b => b.dataset.id === state.lastClickedTreeAssetId);
              const idx2 = allAssetBtns.findIndex(b => b.dataset.id === asset.id);
              if (idx1 !== -1 && idx2 !== -1) {
                const from = Math.min(idx1, idx2);
                const to = Math.max(idx1, idx2);
                for (let i = from; i <= to; i++) {
                  state.selectedTreeAssetIds.add(allAssetBtns[i].dataset.id);
                }
              } else {
                state.selectedTreeAssetIds.add(asset.id);
              }
              els.treeList.querySelectorAll(".tree-asset-btn").forEach(b => {
                b.classList.toggle("selected", state.selectedTreeAssetIds.has(b.dataset.id));
              });
              state.selectedAsset = asset;
              return;
            }

            if (e.ctrlKey || e.metaKey) {
              if (state.selectedTreeAssetIds.has(asset.id)) {
                state.selectedTreeAssetIds.delete(asset.id);
                if (state.focusedTreeAssetId === asset.id) state.focusedTreeAssetId = null;
                if (state.selectedAsset && state.selectedAsset.id === asset.id) state.selectedAsset = null;
              } else {
                state.selectedTreeAssetIds.add(asset.id);
                state.lastClickedTreeAssetId = asset.id;
                state.selectedAsset = asset;
              }
              els.treeList.querySelectorAll(".tree-asset-btn").forEach(b => {
                b.classList.toggle("selected", state.selectedTreeAssetIds.has(b.dataset.id));
              });
              return;
            }

            state.selectedTreeAssetIds = new Set([asset.id]);
            state.lastClickedTreeAssetId = asset.id;
            state.focusedTreeAssetId = asset.id;
            els.treeList.querySelectorAll(".tree-asset-btn").forEach(b => {
              b.classList.toggle("selected", b.dataset.id === asset.id);
            });
            renderAssets();
            selectAsset(asset);
            handlePlayTrigger(asset);
          }
        }
      });

      els.treeList.addEventListener("dragstart", (e) => {
        const assetBtn = e.target.closest(".tree-asset-btn");
        if (!assetBtn) return;
        const assetId = assetBtn.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (!asset) return;
        const realPath = asset.filePath || asset.nativePath || asset.name;
        e.dataTransfer.setData("com.adobe.cep.dnd.file.0", realPath);
        e.dataTransfer.setData("text/plain", realPath);
        e.dataTransfer.setData("application/x-demon-asset-id", assetId);
        const normUrl = "file:///" + realPath.replace(/\\/g, "/");
        e.dataTransfer.setData("DownloadURL", `application/octet-stream:${asset.name}:${normUrl}`);
        e.dataTransfer.setData("text/uri-list", normUrl);
        e.dataTransfer.effectAllowed = "copyMove";
        assetBtn.classList.add("dragging");
      });

      els.treeList.addEventListener("dragend", async (e) => {
        const assetBtn = e.target.closest(".tree-asset-btn");
        if (!assetBtn) return;
        assetBtn.classList.remove("dragging");
        const asset = state.assets.find(a => a.id === assetBtn.dataset.id);
        if (!asset || !PProBridge || !PProBridge.isCEP) return;
        const isAE = PProBridge.hostApp === "AEFT";
        if (!isAE && asset.category !== "mogrt") return;
        const outsidePanel = e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight;
        if (outsidePanel) {
          showToast(`⚡ Dropping "${asset.cleanName || asset.name}" to Timeline at Playhead...`);
          const res = await PProBridge.insertToTimelineEmptyTrack(asset);
          if (res && res.success) showToast(`🎬 ${res.message || "Added to Timeline!"}`);
          else showToast(`⚠️ ${res ? res.message : "Timeline insert failed"}`);
        }
      });

      els.treeList.addEventListener("dblclick", async (e) => {
        const subBtn = e.target.closest(".tree-sub-btn");
        if (subBtn) {
          const cat = subBtn.dataset.category;
          const folder = subBtn.dataset.folder;
          if (e.target.closest(".tree-chevron") && cat && folder && folder !== "all") {
            e.stopPropagation();
            const subKey = `${cat}::${folder}`;
            if (state.expandedSubfolders.has(subKey)) state.expandedSubfolders.delete(subKey);
            else state.expandedSubfolders.add(subKey);
            renderSubfolders();
            return;
          }
          if (cat && folder && folder !== "all") {
            const subKey = `${cat}::${folder}`;
            if (state.expandedSubfolders.has(subKey)) {
              state.expandedSubfolders.delete(subKey);
            } else {
              const parts = folder.split(" / ");
              let accum = "";
              parts.forEach((p, idx) => {
                accum = idx === 0 ? p : `${accum} / ${p}`;
                state.expandedSubfolders.add(`${cat}::${accum}`);
              });
            }
            renderSubfolders();
          }
          return;
        }
        const assetBtn = e.target.closest(".tree-asset-btn");
        if (!assetBtn) return;
        const asset = state.assets.find(a => a.id === assetBtn.dataset.id);
        if (asset) {
          showToast(`⚡ Adding "${asset.name}" to Timeline empty track...`);
          const res = await PProBridge.insertToTimelineEmptyTrack(asset);
          if (res && res.success) {
            showToast(`🎬 ${res.message || "Added to empty layer!"}`);
          } else {
            showToast(`⚠️ ${res ? res.message : "Timeline insert failed"}`);
          }
        }
      });
    }

    // Sub-Folders Chips Click
    if (els.subfoldersList) {
      els.subfoldersList.addEventListener("click", (e) => {
        const chip = e.target.closest(".folder-chip");
        if (!chip) return;
        document.querySelectorAll(".folder-chip").forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        state.activeFolder = chip.dataset.folder;
        state.activeTag = "all";
        renderBreadcrumbs();
        renderTags();
        renderAssets();
      });
    }

    // Breadcrumbs Navigation Click
    if (els.breadcrumbTrail) {
      els.breadcrumbTrail.addEventListener("click", (e) => {
        const crumb = e.target.closest(".breadcrumb-crumb");
        if (!crumb) return;
        state.activeFolder = crumb.dataset.folder;
        state.activeTag = "all";
        renderSubfolders();
        renderBreadcrumbs();
        renderTags();
        renderAssets();
      });
    }

    // Section Import Button (📥 + Add Files)
    if (els.btnImportToSection) {
      els.btnImportToSection.addEventListener("click", triggerSectionImport);
    }

    // Section Import Folder Button (📁 + Add Folder)
    if (els.btnImportFolderSection) {
      els.btnImportFolderSection.addEventListener("click", triggerFolderImport);
    }

    // Hidden File Input Change
    if (els.sectionFileInput) {
      els.sectionFileInput.addEventListener("change", (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        const category = (!state.activeCategory || state.activeCategory === "favorite") ? "sfx" : state.activeCategory;
        const targetFolder = state.activeFolder === "all" ? "Unsorted" : state.activeFolder;
        processImportedFiles(files, category, targetFolder);
        els.sectionFileInput.value = "";
      });
    }

    // Hidden Folder Input Change
    if (els.sectionFolderInput) {
      els.sectionFolderInput.addEventListener("change", (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        const category = (!state.activeCategory || state.activeCategory === "favorite") ? "sfx" : state.activeCategory;
        processImportedFolderFiles(files, category);
        els.sectionFolderInput.value = "";
      });
    }

    // New Folder Modal Triggers
    if (els.btnOpenNewFolderModal) {
      els.btnOpenNewFolderModal.addEventListener("click", () => {
        els.newFolderNameInput.value = "";
        if (state.activeCategory && state.activeCategory !== "favorite") {
          els.newFolderCategorySelect.value = state.activeCategory;
        } else {
          els.newFolderCategorySelect.value = "mogrt";
        }
        updateNewFolderParentOptions();
        if (state.selectedSubfolders && state.selectedSubfolders.size > 1) {
        const matchesAny = Array.from(state.selectedSubfolders).some(sf =>
          asset.subfolder === sf || (asset.subfolder && asset.subfolder.startsWith(sf + " /"))
        );
        if (!matchesAny) return false;
      } else if (state.activeFolder !== "all") {
          els.newFolderParentSelect.value = state.activeFolder;
        }
        els.newFolderModal.classList.add("show");
        setTimeout(() => els.newFolderNameInput.focus(), 50);
      });
    }

    if (els.newFolderCategorySelect) {
      els.newFolderCategorySelect.addEventListener("change", () => {
        updateNewFolderParentOptions();
      });
    }

    if (els.btnCloseFolderModal) {
      els.btnCloseFolderModal.addEventListener("click", () => {
        els.newFolderModal.classList.remove("show");
      });
    }

    if (els.btnCancelFolder) {
      els.btnCancelFolder.addEventListener("click", () => {
        els.newFolderModal.classList.remove("show");
      });
    }

    const newFolderTypeSelect = document.getElementById("newFolderTypeSelect");
    const newFolderSubOptions = document.getElementById("newFolderSubOptions");
    if (newFolderTypeSelect && newFolderSubOptions) {
      newFolderTypeSelect.addEventListener("change", () => {
        newFolderSubOptions.style.display = newFolderTypeSelect.value === "main" ? "none" : "flex";
      });
    }

    if (els.btnConfirmCreateFolder) {
      els.btnConfirmCreateFolder.addEventListener("click", () => {
        const rawName = els.newFolderNameInput.value.trim();
        if (!rawName) {
          showToast("Please enter a folder name!");
          return;
        }

        if (newFolderTypeSelect && newFolderTypeSelect.value === "main") {
          const catId = "cat_" + rawName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
          if (!catId || catId === "cat_") return;
          try {
            const customMains = JSON.parse(localStorage.getItem("demon_custom_main_categories") || "[]");
            if (!customMains.some(c => c.id === catId || c.label.toLowerCase() === rawName.toLowerCase())) {
              customMains.push({ id: catId, label: rawName });
              localStorage.setItem("demon_custom_main_categories", JSON.stringify(customMains));
            }
          } catch (e) {}
          if (!state.customFolders[catId]) {
            state.customFolders[catId] = [];
            saveCustomFolders();
          }
          if (els.newFolderCategorySelect && !Array.from(els.newFolderCategorySelect.options).some(o => o.value === catId)) {
            const opt = document.createElement("option");
            opt.value = catId;
            opt.textContent = "📁 " + rawName;
            els.newFolderCategorySelect.appendChild(opt);
          }
          els.newFolderModal.classList.remove("show");
          renderSubfolders();
          showToast(`✅ Main Folder "${rawName}" created!`);
          return;
        }
        const category = els.newFolderCategorySelect.value;
        const parentFolder = els.newFolderParentSelect.value;

        const folderName = parentFolder ? `${parentFolder} / ${rawName}` : rawName;

        // A deleted folder may have a stale rename-to-Unsorted entry. Clear it when the same path is recreated.
        try {
          const renMap = JSON.parse(localStorage.getItem("demon_renamed_subfolders") || "{}");
          delete renMap[`${category}::${folderName}`];
          localStorage.setItem("demon_renamed_subfolders", JSON.stringify(renMap));
        } catch (e) {}

        if (!state.customFolders[category]) {
          state.customFolders[category] = [];
        }
        if (!state.customFolders[category].includes(folderName)) {
          state.customFolders[category].push(folderName);
          saveCustomFolders();
        }

        els.newFolderModal.classList.remove("show");
        showToast(`📁 Subfolder "${folderName}" created in ${category.toUpperCase()}!`);

        state.activeCategory = category;
        state.activeFolder = folderName;
        state.activeTag = "all";

        document.querySelectorAll(".tab-btn").forEach(b => {
          b.classList.toggle("active", b.dataset.category === category);
        });

        renderSubfolders();
        renderBreadcrumbs();
        renderTags();
        renderAssets();
      });
    }

    // Move Modal Handlers
    if (els.btnCloseMoveModal) {
      els.btnCloseMoveModal.addEventListener("click", closeMoveModal);
    }
    if (els.btnCancelMove) {
      els.btnCancelMove.addEventListener("click", closeMoveModal);
    }
    if (els.btnConfirmMove) {
      els.btnConfirmMove.addEventListener("click", confirmMoveAsset);
    }

    // Multi-Select & Batch Move Controls
    if (els.btnMultiSelectToggle) {
      els.btnMultiSelectToggle.addEventListener("click", () => {
        if (!state.multiSelectMode) {
          state.multiSelectMode = true;
          renderAssets();
          updateMultiSelectUI();
          return;
        }
        const visibleIds = state.currentFilteredAssetIds || [];
        const allSelected = visibleIds.length > 0 && visibleIds.every(id => state.selectedAssetIds.has(id));
        visibleIds.forEach(id => {
          if (allSelected) {
            state.selectedAssetIds.delete(id);
            state.selectedMogrtRenderIds.delete(id);
          } else {
            state.selectedAssetIds.add(id);
            const asset = state.assets.find(a => a.id === id);
            if (asset && asset.category === "mogrt" && !asset.isPreset && !isMogrtPreviewRendered(asset)) state.selectedMogrtRenderIds.add(id);
          }
        });
        renderAssets();
        updateMultiSelectUI();
      });
    }
    if (els.btnSelectionDone) {
      els.btnSelectionDone.addEventListener("click", () => {
        state.multiSelectMode = false;
        state.selectedAssetIds.clear();
        state.selectedMogrtRenderIds.clear();
        renderAssets();
        updateMultiSelectUI();
      });
    }
    if (els.btnMoveSelected) {
      els.btnMoveSelected.addEventListener("click", () => {
        const combined = Array.from(new Set([...state.selectedAssetIds, ...state.selectedMogrtRenderIds]));
        const items = combined.map(id => state.assets.find(a => a.id === id)).filter(Boolean);
        if (!items.length) return showToast("Move karne ke liye pehle files select karein!");
        openMoveModal(items);
      });
    }
    if (els.btnDeleteSelected) {
      els.btnDeleteSelected.addEventListener("click", () => {
        const combined = Array.from(new Set([...state.selectedAssetIds, ...state.selectedMogrtRenderIds]));
        const items = combined.map(id => state.assets.find(a => a.id === id)).filter(Boolean);
        if (!items.length) return showToast("Delete karne ke liye pehle files select karein!");
        openDeleteModal(items);
      });
    }

    // Delete Modal Handlers
    if (els.btnCloseDeleteModal) {
      els.btnCloseDeleteModal.addEventListener("click", closeDeleteModal);
    }
    if (els.btnCancelDelete) {
      els.btnCancelDelete.addEventListener("click", closeDeleteModal);
    }
    if (els.btnConfirmDelete) {
      els.btnConfirmDelete.addEventListener("click", confirmDeleteAsset);
    }

    // Inspector Delete Button
    if (els.inspectorDeleteBtn) {
      els.inspectorDeleteBtn.addEventListener("click", () => {
        if (state.selectedAsset) openDeleteModal(state.selectedAsset);
      });
    }

    // Inspector Folder Selector
    if (els.inspectorFolderSelect) {
      els.inspectorFolderSelect.addEventListener("change", (e) => {
        if (!state.selectedAsset) return;
        const newFolder = e.target.value;
        state.selectedAsset.subfolder = newFolder;
        state.assetFolderOverrides[state.selectedAsset.id] = newFolder;
        saveFolderOverrides();
        saveCustomImportedAssets();
        showToast(`Moved to 📁 ${newFolder || "Root"}`);
        renderSubfolders();
        renderBreadcrumbs();
        renderAssets();
      });
    }

    // Sub-tags bar
    if (els.tagsBar) {
      els.tagsBar.addEventListener("click", (e) => {
        const pill = e.target.closest(".tag-pill");
        if (!pill) return;
        document.querySelectorAll(".tag-pill").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        state.activeTag = pill.dataset.tag;
        renderAssets();
      });
    }

    // View toggle (guarded if buttons removed) & Card Size Slider
    if (els.btnViewList) {
      els.btnViewList.addEventListener("click", () => {
        state.viewMode = "list";
        els.btnViewList.classList.add("active");
        if (els.btnViewGrid) els.btnViewGrid.classList.remove("active");
        renderAssets();
      });
    }
    if (els.btnViewGrid) {
      els.btnViewGrid.addEventListener("click", () => {
        state.viewMode = "grid";
        els.btnViewGrid.classList.add("active");
        if (els.btnViewList) els.btnViewList.classList.remove("active");
        renderAssets();
      });
    }

    const gridSizeSlider = document.getElementById("gridSizeSlider");
    if (gridSizeSlider) {
      const applyGridSize = (val) => {
        const px = Math.max(90, Math.min(260, parseInt(val, 10) || 155));
        const scale = Math.max(0.65, Math.min(1.2, px / 155)).toFixed(3);
        document.documentElement.style.setProperty("--grid-card-size", `${px}px`);
        document.documentElement.style.setProperty("--grid-scale", scale);
      };
      const savedSize = localStorage.getItem("demon_grid_size");
      if (savedSize) {
        gridSizeSlider.value = savedSize;
        applyGridSize(savedSize);
      }
      gridSizeSlider.addEventListener("input", (e) => {
        applyGridSize(e.target.value);
        try { localStorage.setItem("demon_grid_size", e.target.value); } catch (err) {}
      });
    }

    // Audio Player Controls
    els.playerPlayBtn.addEventListener("click", toggleAudioPlayback);
    els.playerStopBtn.addEventListener("click", stopAudioPlayback);
    els.volumeSlider.addEventListener("input", (e) => {
      state.volume = parseFloat(e.target.value);
      state.audioElement.volume = state.volume;
      try { localStorage.setItem("demon_audio_volume", String(state.volume)); } catch (err) {}
    });

    els.playerProgressBar.addEventListener("click", (e) => {
      if (!state.audioElement.duration) return;
      const rect = els.playerProgressBar.getBoundingClientRect();
      const clickPos = (e.clientX - rect.left) / rect.width;
      state.audioElement.currentTime = clickPos * state.audioElement.duration;
    });

    state.audioElement.addEventListener("timeupdate", () => {
      if (!state.audioElement.duration) return;
      const pct = (state.audioElement.currentTime / state.audioElement.duration) * 100;
      els.playerProgressFill.style.width = `${pct}%`;
      if (els.inspectorProgressFill) els.inspectorProgressFill.style.width = `${pct}%`;
      const timeStr = `${formatTime(state.audioElement.currentTime)} / ${formatTime(state.audioElement.duration)}`;
      els.playerTime.textContent = timeStr;
      if (els.inspectorTime) els.inspectorTime.textContent = timeStr;
      if (state.currentPlayingAsset && !state.isScrubDragging) {
        const playingCard = document.querySelector(`.grid-card[data-id="${state.currentPlayingAsset.id}"] .audio-scrub-cursor`);
        if (playingCard) playingCard.style.left = `${pct}%`;
      }
    });

    state.audioElement.addEventListener("ended", () => {
      stopAudioPlayback();
    });

    if (els.assetsContainer) {
      els.assetsContainer.addEventListener("click", (e) => {
        if (e.target === els.assetsContainer || e.target.classList.contains("assets-grid") || e.target.classList.contains("assets-list")) {
          if (state.selectedAsset || state.selectedAssetIds.size > 0 || state.selectedMogrtRenderIds.size > 0 || state.multiSelectMode) {
            state.selectedAsset = null;
            state.selectedAssetIds.clear();
            state.selectedMogrtRenderIds.clear();
            state.multiSelectMode = false;
            state.lastSelectedAnchorId = null;
            renderAssets();
            updateMultiSelectUI();
          }
        }
      });
    }

    // OS File Explorer Drag & Drop (Folders + Files directly into extension)
    const workspaceEl = document.getElementById("mainWorkspace");
    if (workspaceEl) {
      const isInternalDrag = (dt) => {
        if (!dt || !dt.types) return false;
        const types = Array.from(dt.types);
        return types.includes("application/x-demon-asset-id") || types.includes("application/x-demon-subfolder");
      };
      workspaceEl.addEventListener("dragover", (e) => {
        if (isInternalDrag(e.dataTransfer)) return;
        const types = Array.from((e.dataTransfer && e.dataTransfer.types) || []);
        if (!types.includes("Files")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        workspaceEl.classList.add("os-drop-active");
      });
      workspaceEl.addEventListener("dragleave", (e) => {
        if (e.target === workspaceEl || !workspaceEl.contains(e.relatedTarget)) {
          workspaceEl.classList.remove("os-drop-active");
        }
      });
      workspaceEl.addEventListener("drop", (e) => {
        if (isInternalDrag(e.dataTransfer)) return;
        const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
        workspaceEl.classList.remove("os-drop-active");
        if (files.length === 0) return;
        e.preventDefault();
        e.stopPropagation();

        const targetCat = (state.activeCategory && state.activeCategory !== "favorite")
          ? state.activeCategory
          : "myfolder";
        if (state.activeCategory !== targetCat) {
          state.activeCategory = targetCat;
          state.activeFolder = "all";
        }

        if (typeof require === "function") {
          try {
            const fs = require("fs");
            const path = require("path");
            const droppedFiles = [];
            let folderCount = 0;
            files.forEach(f => {
              const fp = f && f.path;
              if (!fp || !fs.existsSync(fp)) return;
              if (fs.statSync(fp).isDirectory()) {
                folderCount++;
                processNodeFolderImport(fp, targetCat, fs, path);
              } else {
                droppedFiles.push(fp);
              }
            });
            if (droppedFiles.length > 0) {
              const targetFolder = (state.activeFolder && state.activeFolder !== "all") ? state.activeFolder : "General";
              processImportedPaths(droppedFiles, targetCat, targetFolder);
            }
            if (folderCount === 0 && droppedFiles.length === 0) {
              showToast("⚠️ Dropped items ka disk path nahi mila.");
            }
            return;
          } catch (err) {
            console.warn("OS drop import error:", err);
          }
        }
        processImportedFiles(files, targetCat, (state.activeFolder && state.activeFolder !== "all") ? state.activeFolder : "General");
      });
    }
    if (els.btnRedo) els.btnRedo.addEventListener("click", performRedo);

    // Right-Click Context Menu (Reveal in File Explorer for Assets & Subfolders)
    const contextMenu = document.getElementById("contextMenu");
    const ctxRevealBtn = document.getElementById("ctxRevealExplorer");
    let ctxTarget = null;
    const hideContextMenu = () => {
      if (contextMenu) contextMenu.style.display = "none";
      ctxTarget = null;
    };
    const showContextMenu = (x, y, targetInfo) => {
      if (!contextMenu) return;
      ctxTarget = targetInfo;
      contextMenu.style.display = "block";
      const rect = contextMenu.getBoundingClientRect();
      const left = Math.min(x, window.innerWidth - rect.width - 8);
      const top = Math.min(y, window.innerHeight - rect.height - 8);
      contextMenu.style.left = `${Math.max(4, left)}px`;
      contextMenu.style.top = `${Math.max(4, top)}px`;
    };
    document.addEventListener("click", hideContextMenu);
    window.addEventListener("blur", hideContextMenu);
    if (ctxRevealBtn) {
      ctxRevealBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!ctxTarget || !PProBridge || !PProBridge.revealInExplorer) return;
        const res = PProBridge.revealInExplorer(ctxTarget.path, ctxTarget.isFile);
        if (!res || !res.success) {
          showToast(`⚠️ ${res ? res.message : "File path nahi mila."}`);
        }
        hideContextMenu();
      });
    }
    if (els.assetsContainer) {
      els.assetsContainer.addEventListener("contextmenu", (e) => {
        const card = e.target.closest(".grid-card, .asset-row");
        if (!card) return;
        e.preventDefault();
        const asset = state.assets.find(a => a.id === card.dataset.id);
        const filePath = asset && (asset.nativePath || asset.filePath);
        if (!filePath) {
          showToast("⚠️ Is asset ka local disk path available nahi hai.");
          return;
        }
        selectAsset(asset);
        showContextMenu(e.clientX, e.clientY, { path: filePath, isFile: true });
      });
    }
    if (els.treeList) {
      els.treeList.addEventListener("contextmenu", (e) => {
        const subBtn = e.target.closest(".tree-sub-btn");
        if (!subBtn) return;
        e.preventDefault();
        const cat = subBtn.dataset.category;
        const folder = subBtn.dataset.folder;
        if (!cat || !folder || folder === "all") return;
        const matchAsset = state.assets.find(a =>
          a.category === cat &&
          (a.nativePath || a.filePath) &&
          (a.subfolder === folder || (a.subfolder || "").startsWith(folder + " / "))
        );
        let folderPath = "";
        if (matchAsset && typeof require === "function") {
          const path = require("path");
          let dir = path.dirname(matchAsset.nativePath || matchAsset.filePath);
          const extraDepth = matchAsset.subfolder === folder
            ? 0
            : matchAsset.subfolder.slice(folder.length + 3).split(" / ").length;
          for (let i = 0; i < extraDepth; i++) dir = path.dirname(dir);
          folderPath = dir;
        }
        if (!folderPath) {
          showToast("⚠️ Is subfolder ka local disk path nahi mila (pehle assets import karein).");
          return;
        }
        showContextMenu(e.clientX, e.clientY, { path: folderPath, isFile: false });
      });
    }

    // Global Keyboard Shortcuts (capture phase so Esc/Delete/Ctrl+A/F5/Undo/Redo work even when checkboxes or sliders have focus)
    window.addEventListener("keydown", (e) => {
      if ((e.key === "F5" || e.keyCode === 116) && document.hasFocus()) {
        e.preventDefault();
        e.stopPropagation();
        window.location.reload();
        return;
      }

      const isEscape = e.key === "Escape" || e.key === "Esc" || e.keyCode === 27;
      const deleteModalOpen = els.deleteAssetModal && els.deleteAssetModal.classList.contains("show");
      if (deleteModalOpen) {
        if (e.key === "Enter") {
          e.preventDefault();
          confirmDeleteAsset();
          return;
        }
        if (isEscape) {
          e.preventDefault();
          closeDeleteModal();
          return;
        }
      }

      const target = e.target;
      const inputType = target && target.tagName === "INPUT" ? (target.type || "text").toLowerCase() : "";
      const isTextInput = target && (
        (target.tagName === "INPUT" && !["checkbox", "radio", "range", "button", "submit"].includes(inputType)) ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable
      );

      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "f" || e.keyCode === 70)) {
        if (els.searchInput) {
          e.preventDefault();
          e.stopPropagation();
          if (els.treeSidebar) els.treeSidebar.classList.add("search-open");
          els.searchInput.focus();
          els.searchInput.select();
        }
        return;
      }

      if (isEscape) {
        const helpModalEl = document.getElementById("helpModal");
        if (helpModalEl && helpModalEl.classList.contains("show")) {
          e.preventDefault();
          helpModalEl.classList.remove("show");
          return;
        }
        if (target === els.searchInput && els.searchInput) {
          e.preventDefault();
          e.stopPropagation();
          if (els.searchInput.value) {
            els.searchInput.value = "";
            state.searchQuery = "";
            if (els.searchClear) els.searchClear.classList.remove("visible");
            renderAssets();
          }
          if (els.treeSidebar) els.treeSidebar.classList.remove("search-open");
          els.searchInput.blur();
          return;
        }
        if (state.multiSelectMode || state.selectedAssetIds.size > 0 || state.selectedMogrtRenderIds.size > 0 || state.selectedAsset || state.selectedTreeAssetIds.size > 0 || (state.selectedSubfolders && state.selectedSubfolders.size > 0) || state.focusedTreeAssetId) {
          e.preventDefault();
          e.stopPropagation();
          state.selectedAssetIds.clear();
          state.selectedMogrtRenderIds.clear();
          state.selectedTreeAssetIds.clear();
          state.selectedSubfolders = new Set();
          state.focusedTreeAssetId = null;
          state.multiSelectMode = false;
          state.selectedAsset = null;
          state.lastSelectedAnchorId = null;
          renderSubfolders();
          renderAssets();
          updateMultiSelectUI();
        }
        return;
      }

      if (isTextInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) performRedo();
        else performUndo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        performRedo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        const visibleIds = state.currentFilteredAssetIds || [];
        if (visibleIds.length > 0) {
          e.preventDefault();
          state.multiSelectMode = true;
          visibleIds.forEach(id => state.selectedAssetIds.add(id));
          state.lastSelectedAnchorId = visibleIds[0];
          const firstAsset = state.assets.find(a => a.id === visibleIds[0]);
          if (firstAsset) state.selectedAsset = firstAsset;
          renderAssets();
          updateMultiSelectUI();
        }
        return;
      }

      if (e.key === "F2" || e.keyCode === 113) {
        e.preventDefault();
        if (state.lastSelectionContext === "sidebar-folders" && state.activeCategory && state.activeFolder && state.activeFolder !== "all") {
          const cat = state.activeCategory;
          const oldName = state.activeFolder;
          const baseTitle = oldName.includes(" / ") ? oldName.split(" / ").pop() : oldName;
          const newLeafRaw = prompt(`Rename subfolder "${baseTitle}" to:`, baseTitle);
          if (!newLeafRaw) return;
          const newLeaf = newLeafRaw.trim();
          if (!newLeaf || newLeaf === baseTitle) return;
          const parentPrefix = oldName.includes(" / ") ? oldName.slice(0, oldName.lastIndexOf(" / ") + 3) : "";
          const newName = parentPrefix + newLeaf;

          pushUndoSnapshot(`Rename "${baseTitle}"`);
          if (state.customFolders && Array.isArray(state.customFolders[cat])) {
            state.customFolders[cat] = state.customFolders[cat].map(f => {
              if (f === oldName) return newName;
              if (f.startsWith(oldName + " / ")) return newName + f.slice(oldName.length);
              return f;
            });
            saveCustomFolders();
          }
          try {
            const renMap = JSON.parse(localStorage.getItem("demon_renamed_subfolders") || "{}");
            renMap[`${cat}::${oldName}`] = newName;
            localStorage.setItem("demon_renamed_subfolders", JSON.stringify(renMap));
          } catch (err) {}
          state.assets.forEach(a => {
            if (a.category === cat) {
              if (a.subfolder === oldName) {
                a.subfolder = newName;
                state.assetFolderOverrides[a.id] = newName;
              } else if ((a.subfolder || "").startsWith(oldName + " / ")) {
                a.subfolder = newName + a.subfolder.slice(oldName.length);
                state.assetFolderOverrides[a.id] = a.subfolder;
              }
            }
          });
          saveFolderOverrides();
          if (state.expandedSubfolders.has(`${cat}::${oldName}`)) {
            state.expandedSubfolders.delete(`${cat}::${oldName}`);
            state.expandedSubfolders.add(`${cat}::${newName}`);
          }
          state.activeFolder = newName;
          state.selectedSubfolders = new Set([newName]);
          saveCustomImportedAssets();
          renderSubfolders();
          renderBreadcrumbs();
          renderAssets();
          showToast(`✅ Subfolder renamed to "${newLeaf}"`);
          return;
        }

        const renameTarget = state.selectedAsset
          || (state.selectedTreeAssetIds.size === 1 ? state.assets.find(a => a.id === Array.from(state.selectedTreeAssetIds)[0]) : null);
        if (renameTarget) {
          const currLabel = renameTarget.cleanName || renameTarget.name;
          const newNameRaw = prompt(`Rename asset "${currLabel}" to:`, currLabel);
          if (!newNameRaw) return;
          const newName = newNameRaw.trim();
          if (!newName || newName === currLabel) return;
          pushUndoSnapshot(`Rename "${currLabel}"`);
          const dotIdx = renameTarget.name ? renameTarget.name.lastIndexOf(".") : -1;
          const ext = dotIdx > 0 ? renameTarget.name.slice(dotIdx) : "";
          renameTarget.cleanName = newName;
          renameTarget.name = ext && !newName.toLowerCase().endsWith(ext.toLowerCase()) ? newName + ext : newName;
          saveCustomImportedAssets();
          renderSubfolders();
          renderAssets();
          selectAsset(renameTarget);
          showToast(`✅ Renamed to "${newName}"`);
        }
        return;
      }

      if (e.key === "Delete") {
        if (state.lastSelectionContext === "sidebar-folders" && state.selectedSubfolders && state.selectedSubfolders.size > 0 && state.activeCategory) {
          const pairs = Array.from(state.selectedSubfolders)
            .filter(f => f && f !== "all")
            .map(folder => ({ category: state.activeCategory, folder }));
          if (pairs.length > 0) {
            e.preventDefault();
            openDeleteFoldersModal(pairs);
          }
          return;
        }
        if (state.lastSelectionContext === "sidebar-assets" && state.selectedTreeAssetIds.size > 0) {
          const targets = state.assets.filter(a => state.selectedTreeAssetIds.has(a.id));
          if (targets.length > 0) {
            e.preventDefault();
            openDeleteModal(targets);
          }
          return;
        }
        const combinedIds = Array.from(new Set([...state.selectedAssetIds, ...state.selectedMogrtRenderIds]));
        let targets = combinedIds.length > 0
          ? state.assets.filter(a => combinedIds.includes(a.id))
          : (state.selectedAsset ? [state.selectedAsset] : []);
        if (targets.length > 0) {
          e.preventDefault();
          openDeleteModal(targets);
        }
        return;
      }

      if (e.code === "Space") {
        if (target && target.tagName === "BUTTON") target.blur();
        e.preventDefault();
        toggleAudioPlayback();
        return;
      }

      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && document.hasFocus()) {
        if (els.searchInput) {
          e.preventDefault();
          if (els.treeSidebar) els.treeSidebar.classList.add("search-open");
          els.searchInput.focus();
          els.searchInput.select();
        }
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-8]$/.test(e.key)) {
        const catOrder = ["mogrt", "transition", "backgrounds", "overlay", "sfx", "music", "favorite", "myfolder"];
        const nextCat = catOrder[parseInt(e.key, 10) - 1];
        if (nextCat) {
          e.preventDefault();
          state.activeCategory = nextCat;
          state.activeFolder = "all";
          state.selectedSubfolders = new Set();
          state.activeTag = "all";
          renderSubfolders();
          renderBreadcrumbs();
          renderTags();
          renderAssets();
        }
        return;
      }

      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
        const visibleIds = state.currentFilteredAssetIds || [];
        if (visibleIds.length === 0) return;
        e.preventDefault();
        const currId = (state.selectedAsset && visibleIds.includes(state.selectedAsset.id))
          ? state.selectedAsset.id
          : (state.lastSelectedAnchorId && visibleIds.includes(state.lastSelectedAnchorId) ? state.lastSelectedAnchorId : null);
        const currIdx = currId ? visibleIds.indexOf(currId) : -1;
        let nextIdx = currIdx;

        if (currIdx === -1) {
          nextIdx = (e.key === "ArrowRight" || e.key === "ArrowDown") ? 0 : visibleIds.length - 1;
        } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          const delta = e.key === "ArrowRight" ? 1 : -1;
          nextIdx = Math.max(0, Math.min(visibleIds.length - 1, currIdx + delta));
        } else {
          const cards = Array.from(document.querySelectorAll("#assetsContainer .grid-card, #assetsContainer .asset-row"));
          const currCard = cards[currIdx];
          if (currCard) {
            const currRect = currCard.getBoundingClientRect();
            const candidates = cards
              .map((c, idx) => ({ idx, rect: c.getBoundingClientRect() }))
              .filter(item => e.key === "ArrowDown"
                ? item.rect.top > currRect.top + 8
                : item.rect.bottom < currRect.bottom - 8);
            if (candidates.length > 0) {
              const targetRowEdge = e.key === "ArrowDown"
                ? Math.min(...candidates.map(c => c.rect.top))
                : Math.max(...candidates.map(c => c.rect.bottom));
              const rowCandidates = candidates.filter(c => e.key === "ArrowDown"
                ? Math.abs(c.rect.top - targetRowEdge) <= 8
                : Math.abs(c.rect.bottom - targetRowEdge) <= 8);
              rowCandidates.sort((a, b) => Math.abs(a.rect.left - currRect.left) - Math.abs(b.rect.left - currRect.left));
              nextIdx = rowCandidates[0].idx;
            }
          }
        }

        const nextAsset = state.assets.find(a => a.id === visibleIds[nextIdx]);
        if (nextAsset) {
          state.lastSelectedAnchorId = nextAsset.id;
          selectAsset(nextAsset);
          const cardEl = document.querySelector(`.grid-card[data-id="${nextAsset.id}"], .asset-row[data-id="${nextAsset.id}"]`);
          if (cardEl) {
            cardEl.scrollIntoView({ block: "nearest", inline: "nearest" });
            document.querySelectorAll("#assetsContainer .card-preview-thumb video").forEach(v => {
              if (!cardEl.contains(v)) {
                v.pause();
                try { v.currentTime = 0; } catch (err) {}
              }
            });
            const vid = cardEl.querySelector(".card-preview-thumb video");
            if (vid) {
              if (!vid.getAttribute("src") && vid.dataset.previewSrc) {
                vid.setAttribute("src", vid.dataset.previewSrc);
                vid.load();
              }
              const playSelectedVid = () => {
                if (state.selectedAsset && state.selectedAsset.id === nextAsset.id) {
                  try { vid.currentTime = 0; } catch (err) {}
                  vid.play().catch(() => {});
                }
              };
              if (vid.readyState >= 2) playSelectedVid();
              else vid.addEventListener("loadeddata", playSelectedVid, { once: true });
            }
          }
        }
        return;
      }

      if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const anyModalOpen = document.querySelector(".preview-modal.show");
        if (!anyModalOpen && state.selectedAsset) {
          e.preventDefault();
          const asset = state.selectedAsset;
          showToast(`⚡ Adding "${asset.name}" to Timeline empty track...`);
          PProBridge.insertToTimelineEmptyTrack(asset).then(res => {
            if (res && res.success) showToast(`🎬 ${res.message || "Added to empty layer!"}`);
            else showToast(`⚠️ ${res ? res.message : "Timeline insert failed"}`);
          });
        }
        return;
      }

      if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (state.selectedAsset) {
          e.preventDefault();
          toggleFavorite(state.selectedAsset.id);
        }
      }
    }, true);

    // Side Preview Inspector Listeners
    if (els.btnToggleSidePreview) {
      els.btnToggleSidePreview.addEventListener("click", () => {
        const isCollapsed = els.previewSidePane.classList.toggle("collapsed");
        if (els.resizerHandle) els.resizerHandle.classList.toggle("collapsed", isCollapsed);
        els.btnToggleSidePreview.classList.toggle("active", !isCollapsed);
      });
    }

    if (els.btnCloseSidePreview) {
      els.btnCloseSidePreview.addEventListener("click", () => {
        els.previewSidePane.classList.add("collapsed");
        if (els.resizerHandle) els.resizerHandle.classList.add("collapsed");
        if (els.btnToggleSidePreview) els.btnToggleSidePreview.classList.remove("active");
      });
    }

    // Preview Size Buttons (S / M / L)
    if (els.previewSizeControls) {
      els.previewSizeControls.addEventListener("click", (e) => {
        const btn = e.target.closest(".size-btn");
        if (!btn) return;
        setPreviewSize(btn.dataset.size);
      });
    }

    if (els.sideWaveformPlay) {
      els.sideWaveformPlay.addEventListener("click", (e) => {
        e.stopPropagation();
        if (state.selectedAsset) handlePlayTrigger(state.selectedAsset);
      });
    }

    if (els.sideWaveformBox) {
      els.sideWaveformBox.addEventListener("click", () => {
        if (state.selectedAsset) handlePlayTrigger(state.selectedAsset);
      });
    }

    if (els.inspectorPlayBtn) {
      els.inspectorPlayBtn.addEventListener("click", () => {
        if (state.selectedAsset) handlePlayTrigger(state.selectedAsset);
      });
    }

    if (els.inspectorStarBtn) {
      els.inspectorStarBtn.addEventListener("click", () => {
        if (state.selectedAsset) toggleFavorite(state.selectedAsset.id);
      });
    }

    if (els.inspectorImportBtn) {
      els.inspectorImportBtn.addEventListener("click", () => {
        if (state.selectedAsset) handleImport(state.selectedAsset);
      });
    }

    if (els.inspectorTimelineBtn) {
      els.inspectorTimelineBtn.addEventListener("click", async () => {
        if (!state.selectedAsset) return;
        try {
          showToast(`Inserting ${state.selectedAsset.name} to timeline...`);
          const res = await PProBridge.insertMogrtToTimeline(state.selectedAsset);
          showToast(`⚡ ${res.message || "MOGRT added to Timeline!"}`);
        } catch (err) {
          showToast(`❌ Error: ${err.message || "Failed to insert"}`);
        }
      });
    }

    // Render Real MOGRT Video Preview via Premiere Pro
    async function triggerRenderMogrtPreview() {
      if (!state.selectedAsset || state.selectedAsset.category !== "mogrt") return;
      const asset = state.selectedAsset;
      showToast(`🎬 Rendering real preview for "${asset.cleanName || asset.name}"...`);
      const res = await PProBridge.renderMogrtPreview(asset);
      if (res && res.success && res.previewUrl) {
        asset.previewVideoUrl = res.previewUrl;
        await renderAssetMidThumbnail(asset);
        state.mogrtMediaCache[asset.id] = { videoUrl: res.previewUrl, imgUrl: asset.previewImgUrl || null, checked: true };
        saveCustomImportedAssets();
        showToast(`✅ ${res.message || "Real preview ready!"}`);
        state.selectedMogrtRenderIds.delete(asset.id);
        renderAssets();
        updateBatchRenderButtonLabel();
        if (state.selectedAsset && state.selectedAsset.id === asset.id) {
          selectAsset(asset);
        }
      } else {
        showToast(`⚠️ ${res ? res.message : "Preview render nahi ho paya"}`);
      }
    }

    if (els.btnRenderMogrtPreview) {
      els.btnRenderMogrtPreview.addEventListener("click", triggerRenderMogrtPreview);
    }
    if (els.inspectorRenderPreviewBtn) {
      els.inspectorRenderPreviewBtn.addEventListener("click", triggerRenderMogrtPreview);
    }

    // Batch Render All MOGRTs in current tab/folder
    if (els.btnBatchRenderMogrt) {
      els.btnBatchRenderMogrt.addEventListener("click", async () => {
        if (state.isBatchRendering) {
          state.isBatchRendering = false;
          if (PProBridge && PProBridge.cancelActiveRender) PProBridge.cancelActiveRender();
          setSelectionToolbarButton(els.btnBatchRenderMogrt, "stop", "Stopping...");
          showToast("⏹ Batch render cancelled!");
          return;
        }

        const targets = state.assets.filter(a => {
          if (!isPreviewRenderSupported(a)) return false;
          if (state.multiSelectMode) return state.selectedAssetIds.has(a.id);
          if (state.activeCategory && state.activeCategory !== "favorite" && a.category !== state.activeCategory) return false;
          if (state.selectedMogrtRenderIds.size > 0) {
            return state.selectedMogrtRenderIds.has(a.id);
          }
          if (state.selectedSubfolders && state.selectedSubfolders.size > 1) {
            const matchesAny = Array.from(state.selectedSubfolders).some(sf =>
              a.subfolder === sf || (a.subfolder && a.subfolder.startsWith(sf + " /"))
            );
            if (!matchesAny) return false;
          } else if (state.activeFolder !== "all") {
            if (a.subfolder !== state.activeFolder && !((a.subfolder || "").startsWith(state.activeFolder + " /"))) {
              return false;
            }
          }
          return true;
        });

        if (targets.length === 0) {
          showToast("Selected items me render karne layak video ya MOGRT nahi mila!");
          return;
        }

        const pendingTargets = targets.filter(a => !isMogrtPreviewRendered(a));
        if (pendingTargets.length === 0) {
          showToast(`✅ Sabhi ${targets.length} previews already rendered hain!`);
          return;
        }
        targets.length = 0;
        targets.push(...pendingTargets);

        state.isBatchRendering = true;
        if (PProBridge) PProBridge._renderCancelled = false;
        let renderedCount = 0;
        let cachedCount = 0;
        let failCount = 0;
        let lastFailMsg = "";
        let wasCancelled = false;

        for (let i = 0; i < targets.length; i++) {
          if (!state.isBatchRendering || (PProBridge && PProBridge._renderCancelled)) {
            wasCancelled = true;
            break;
          }
          const asset = targets[i];
          setSelectionToolbarButton(els.btnBatchRenderMogrt, "stop", `Stop (${i + 1}/${targets.length})`);

          // Skip ONLY if a real rendered .mp4 preview already exists on disk
          if (isMogrtPreviewRendered(asset)) {
            state.selectedMogrtRenderIds.delete(asset.id);
            if (!asset.videoMidThumbUrl && asset.previewVideoUrl) await renderAssetMidThumbnail(asset);
            cachedCount++;
            renderAssets();
            continue;
          }

          showToast(`🎬 Rendering ${i + 1}/${targets.length}: ${asset.cleanName || asset.name}...`);
          const res = await PProBridge.renderMogrtPreview(asset, false);
          if (!state.isBatchRendering || (PProBridge && PProBridge._renderCancelled) || (res && res.cancelled)) {
            wasCancelled = true;
            break;
          }
          if (res && res.success && res.previewUrl) {
            asset.previewVideoUrl = res.previewUrl;
            await renderAssetMidThumbnail(asset);
            state.mogrtMediaCache[asset.id] = { videoUrl: res.previewUrl, imgUrl: asset.previewImgUrl || null, checked: true };
            state.selectedMogrtRenderIds.delete(asset.id);
            if (res.cached) cachedCount++;
            else renderedCount++;
            renderAssets();
          } else {
            failCount++;
            if (res && res.message) lastFailMsg = res.message;
            if (res && res.message && res.message.includes("Premiere Pro ke andar")) {
              showToast(`⚠️ ${res.message}`);
              break;
            }
          }
        }

        state.isBatchRendering = false;
        saveCustomImportedAssets();
        renderAssets();
        updateBatchRenderButtonLabel();

        if (state.selectedAsset && state.selectedAsset.category === "mogrt") {
          selectAsset(state.selectedAsset);
        }
        if (wasCancelled) {
          showToast(`⏹ Batch render cancelled! Rendered: ${renderedCount}, Cached: ${cachedCount}`);
        } else {
          showToast(`✅ Batch Complete! Rendered: ${renderedCount}, Cached: ${cachedCount}${failCount ? `, Failed: ${failCount} (${lastFailMsg})` : ""}`);
        }
      });
    }

    // Video Modal
    els.modalClose.addEventListener("click", closeVideoModal);
    els.previewModal.addEventListener("click", (e) => {
      if (e.target === els.previewModal) closeVideoModal();
    });

    els.modalImportBtn.addEventListener("click", () => {
      if (activeModalAsset) handleImport(activeModalAsset);
    });
  }

  // Trigger Section Import (supports CEP native dialog & fallback HTML5)
  function triggerSectionImport() {
    const category = (!state.activeCategory || state.activeCategory === "favorite") ? "sfx" : state.activeCategory;
    const targetFolder = state.activeFolder === "all" ? "Unsorted" : state.activeFolder;

    // Try CEP native open dialog
    if (window.__adobe_cep__ && window.__adobe_cep__.showOpenDialog) {
      try {
        const fileTypes = category === "music" || category === "sfx" ? ["mp3", "wav", "aac", "ogg", "flac", "m4a"]
          : category === "transition" ? ["mp4", "mov", "webm"]
          : category === "overlay" ? ["mp4", "mov", "png", "jpg", "jpeg", "webp"]
          : ["mogrt", "mp4", "mov", "mp3", "wav"];

        const res = window.__adobe_cep__.showOpenDialog(true, false, `Select files to add to ${category.toUpperCase()} -> ${targetFolder}`, "", fileTypes);
        let filePaths = [];
        if (typeof res === "string") {
          try {
            const parsed = JSON.parse(res);
            filePaths = Array.isArray(parsed) ? parsed : (parsed.data || []);
          } catch (e) {
            if (res.length > 0) filePaths = [res];
          }
        } else if (Array.isArray(res)) {
          filePaths = res;
        }

        if (filePaths && filePaths.length > 0) {
          processImportedPaths(filePaths, category, targetFolder);
          return;
        }
      } catch (e) {
        console.warn("CEP showOpenDialog fallback:", e);
      }
    }

    // Fallback: standard file picker input
    if (els.sectionFileInput) {
      if (category === "music" || category === "sfx") {
        els.sectionFileInput.accept = "audio/*,.mp3,.wav,.aac,.ogg,.flac,.m4a";
      } else if (category === "transition") {
        els.sectionFileInput.accept = "video/*,.mp4,.mov,.webm";
      } else if (category === "overlay") {
        els.sectionFileInput.accept = "video/*,image/*,.mp4,.mov,.png,.jpg,.jpeg";
      } else if (category === "mogrt") {
        els.sectionFileInput.accept = ".mogrt";
      } else {
        els.sectionFileInput.accept = "*/*";
      }
      els.sectionFileInput.click();
    }
  }

  // Trigger Folder Import (Recursively scans folder & creates matching subfolders)
  async function triggerFolderImport() {
    const category = (!state.activeCategory || state.activeCategory === "favorite") ? "sfx" : state.activeCategory;

    // 1. Try CEP modern folder picker via PProBridge.selectFolder()
    if (PProBridge && PProBridge.isCEP) {
      try {
        const folderObj = await PProBridge.selectFolder();
        if (!folderObj || !folderObj.fullPath) return;
        if (typeof require !== "undefined") {
          const fs = require("fs");
          const path = require("path");
          processNodeFolderImport(folderObj.fullPath, category, fs, path);
          return;
        }
      } catch(e) {
        console.warn("CEP folder picker error:", e);
      }
    }

    // 2. Fallback to HTML5 directory picker
    if (els.sectionFolderInput) {
      els.sectionFolderInput.click();
    }
  }

  // Node.js recursive folder scanner (for CEP runtime in Premiere Pro)
  function processNodeFolderImport(rootPath, category, fs, path) {
    const rootBase = path.basename(rootPath);
    const supportedAudio = [".mp3", ".wav", ".aac", ".ogg", ".flac", ".m4a"];
    const supportedVideo = [".mp4", ".mov", ".webm"];
    const supportedOverlay = [".mp4", ".mov", ".png", ".jpg", ".jpeg", ".webp"];
    const supportedMogrt = [".mogrt"];

    function isSupported(ext) {
      ext = ext.toLowerCase();
      if (category === "music" || category === "sfx") return supportedAudio.includes(ext);
      if (category === "transition") return supportedVideo.includes(ext);
      if (category === "overlay") return supportedOverlay.includes(ext);
      if (category === "mogrt") return supportedMogrt.includes(ext);
      return true;
    }

    const newAssets = [];
    const newlyCreatedFolders = new Set();

    function walk(currentDir, currentSubfolder) {
      let items = [];
      try {
        items = fs.readdirSync(currentDir, { withFileTypes: true });
      } catch(e) { return; }

      for (const item of items) {
        const full = path.join(currentDir, item.name);
        if (item.isDirectory()) {
          const subPath = currentSubfolder ? `${currentSubfolder} / ${item.name}` : item.name;
          newlyCreatedFolders.add(subPath);
          walk(full, subPath);
        } else if (item.isFile()) {
          const ext = path.extname(item.name);
          if (isSupported(ext)) {
            const cleanName = path.basename(item.name, ext);
            const subName = currentSubfolder || rootBase;
            newlyCreatedFolders.add(subName);
            newAssets.push({
              id: `custom_${Date.now()}_${newAssets.length}_${Math.random().toString(36).substr(2, 5)}`,
              name: item.name,
              cleanName: cleanName,
              category: category,
              subfolder: subName,
              extension: ext.replace(".", "").toUpperCase(),
              filePath: full,
              url: "file:///" + full.replace(/\\/g, "/"),
              duration: "0:30",
              tags: [category, (subName || "").toLowerCase().replace(/ \/ /g, ",")],
              isCustom: true
            });
          }
        }
      }
    }

    newlyCreatedFolders.add(rootBase);
    walk(rootPath, rootBase);

    if (!state.customFolders[category]) state.customFolders[category] = [];
    newlyCreatedFolders.forEach(f => {
      if (!state.customFolders[category].includes(f)) {
        state.customFolders[category].push(f);
      }
    });
    saveCustomFolders();

    const { unique: uniqueAssets, skippedDupes } = filterUniqueNewAssets(newAssets);
    if (uniqueAssets.length > 0) {
      if (PProBridge && PProBridge.getMasterLibraryDir && PProBridge.getMasterLibraryDir()) {
        uniqueAssets.forEach(a => PProBridge.moveAssetFileToMaster(a));
      }
      state.assets = [...state.assets, ...uniqueAssets];
      saveCustomImportedAssets();
      updateCounts();
      const dupNote = skippedDupes > 0 ? ` (${skippedDupes} duplicate skip)` : "";
      showToast(`📁 Imported folder "${rootBase}" (${newlyCreatedFolders.size} subfolders, ${uniqueAssets.length} assets)${dupNote}!`);
      renderSubfolders();
      renderBreadcrumbs();
      renderTags();
      renderAssets();
      selectAsset(uniqueAssets[0]);
    } else if (skippedDupes > 0) {
      renderSubfolders();
      showToast(`ℹ️ "${rootBase}" ke sabhi ${skippedDupes} asset(s) pehle se maujood hain (duplicate skip)!`);
    } else {
      showToast(`No supported media files found in "${rootBase}".`);
    }
  }

  // HTML5 directory picker processor (reads webkitRelativePath for nested folders)
  function processImportedFolderFiles(files, category) {
    const supportedAudio = ["mp3", "wav", "aac", "ogg", "flac", "m4a"];
    const supportedVideo = ["mp4", "mov", "webm"];
    const supportedOverlay = ["mp4", "mov", "png", "jpg", "jpeg", "webp"];
    const supportedMogrt = ["mogrt"];

    function isSupported(ext) {
      ext = ext.toLowerCase();
      if (category === "music" || category === "sfx") return supportedAudio.includes(ext);
      if (category === "transition") return supportedVideo.includes(ext);
      if (category === "overlay") return supportedOverlay.includes(ext);
      if (category === "mogrt") return supportedMogrt.includes(ext);
      return true;
    }

    const newAssets = [];
    const newlyCreatedFolders = new Set();
    let rootFolderName = "";

    // Build sidecar preview map for MOGRTs (matching Title.mp4 / Title.png in same folder)
    const sidecarPreviews = {};
    if (category === "mogrt") {
      files.forEach(file => {
        const relPath = file.webkitRelativePath || file.name;
        const parts = relPath.split("/").filter(Boolean);
        const dirKey = parts.length > 1 ? parts.slice(0, -1).join("/") : "";
        const fName = file.name;
        const dIdx = fName.lastIndexOf(".");
        if (dIdx === -1) return;
        const base = fName.substring(0, dIdx).toLowerCase();
        const ext = fName.substring(dIdx + 1).toLowerCase();
        const key = `${dirKey}::${base}`;
        if (["mp4", "webm", "mov"].includes(ext)) {
          if (!sidecarPreviews[key]) sidecarPreviews[key] = {};
          sidecarPreviews[key].videoUrl = URL.createObjectURL(file);
        } else if (["png", "jpg", "jpeg", "webp"].includes(ext)) {
          if (!sidecarPreviews[key]) sidecarPreviews[key] = {};
          sidecarPreviews[key].imgUrl = URL.createObjectURL(file);
        }
      });
    }

    files.forEach((file, idx) => {
      const relPath = file.webkitRelativePath || file.name;
      const parts = relPath.split("/").filter(Boolean);
      if (parts.length > 0 && !rootFolderName) {
        rootFolderName = parts[0];
      }

      const fileName = file.name;
      const dotIdx = fileName.lastIndexOf(".");
      const ext = dotIdx !== -1 ? fileName.substring(dotIdx + 1).toLowerCase() : "";
      if (!isSupported(ext)) return;

      const baseName = dotIdx !== -1 ? fileName.substring(0, dotIdx) : fileName;
      
      let subfolder = "";
      if (parts.length > 2) {
        subfolder = parts.slice(1, -1).join(" / ");
        let accum = "";
        for (let i = 1; i < parts.length - 1; i++) {
          accum = i === 1 ? parts[i] : `${accum} / ${parts[i]}`;
          newlyCreatedFolders.add(accum);
        }
      } else if (parts.length === 2) {
        subfolder = rootFolderName || "General";
        newlyCreatedFolders.add(subfolder);
      } else {
        subfolder = "General";
        newlyCreatedFolders.add(subfolder);
      }

      const blobUrl = URL.createObjectURL(file);
      const realPath = file.path || file.name;
      const dirKey = parts.length > 1 ? parts.slice(0, -1).join("/") : "";
      const sidecar = sidecarPreviews[`${dirKey}::${baseName.toLowerCase()}`];

      const asset = {
        id: `custom_${Date.now()}_${idx}_${Math.random().toString(36).substr(2, 5)}`,
        name: fileName,
        cleanName: baseName,
        category: category,
        subfolder: subfolder,
        extension: ext.toUpperCase(),
        filePath: realPath,
        url: blobUrl,
        previewVideoUrl: sidecar && sidecar.videoUrl ? sidecar.videoUrl : null,
        previewImgUrl: sidecar && sidecar.imgUrl ? sidecar.imgUrl : null,
        duration: "0:30",
        tags: [category, subfolder.toLowerCase().replace(/ \/ /g, ",")],
        isCustom: true
      };

      state.fileObjMap[asset.id] = file;

      newAssets.push(asset);
    });

    if (!state.customFolders[category]) state.customFolders[category] = [];
    newlyCreatedFolders.forEach(f => {
      if (!state.customFolders[category].includes(f)) {
        state.customFolders[category].push(f);
      }
    });
    saveCustomFolders();

    const { unique: uniqueAssets, skippedDupes } = filterUniqueNewAssets(newAssets);
    if (uniqueAssets.length > 0) {
      if (PProBridge && PProBridge.getMasterLibraryDir && PProBridge.getMasterLibraryDir()) {
        uniqueAssets.forEach(a => PProBridge.moveAssetFileToMaster(a));
      }
      state.assets = [...state.assets, ...uniqueAssets];
      saveCustomImportedAssets();
      updateCounts();
      const dupNote = skippedDupes > 0 ? ` (${skippedDupes} duplicate skip)` : "";
      showToast(`📁 Imported folder "${rootFolderName}" (${newlyCreatedFolders.size} subfolders, ${uniqueAssets.length} assets)${dupNote}!`);
      renderSubfolders();
      renderBreadcrumbs();
      renderTags();
      renderAssets();
      selectAsset(uniqueAssets[0]);
    } else if (skippedDupes > 0) {
      renderSubfolders();
      showToast(`ℹ️ "${rootFolderName || "folder"}" ke sabhi ${skippedDupes} asset(s) pehle se maujood hain (duplicate skip)!`);
    } else {
      showToast(`No supported files found in "${rootFolderName || "folder"}".`);
    }
  }

  // Process files selected via CEP Open Dialog
  function processImportedPaths(paths, category, targetFolder) {
    const newAssets = paths.map((fp, idx) => {
      const norm = fp.replace(/\\/g, "/");
      const fileName = norm.split("/").pop();
      const dotIdx = fileName.lastIndexOf(".");
      const baseName = dotIdx !== -1 ? fileName.substring(0, dotIdx) : fileName;
      const ext = dotIdx !== -1 ? fileName.substring(dotIdx + 1).toUpperCase() : "FILE";
      return {
        id: `custom_${Date.now()}_${idx}_${Math.random().toString(36).substr(2, 5)}`,
        name: fileName,
        cleanName: baseName,
        category: category,
        subfolder: targetFolder,
        extension: ext,
        filePath: fp,
        url: "file:///" + norm,
        duration: "0:30",
        tags: [category, targetFolder.toLowerCase()],
        isCustom: true
      };
    });

    const { unique: uniqueAssets, skippedDupes } = filterUniqueNewAssets(newAssets);
    if (uniqueAssets.length > 0 && targetFolder) {
      if (!state.customFolders[category]) state.customFolders[category] = [];
      if (!state.customFolders[category].includes(targetFolder)) state.customFolders[category].push(targetFolder);
      saveCustomFolders();
    }

    if (uniqueAssets.length > 0) {
      if (PProBridge && PProBridge.getMasterLibraryDir && PProBridge.getMasterLibraryDir()) {
        uniqueAssets.forEach(a => PProBridge.moveAssetFileToMaster(a));
      }
      state.assets = [...state.assets, ...uniqueAssets];
      saveCustomImportedAssets();
      updateCounts();
      const dupNote = skippedDupes > 0 ? ` (${skippedDupes} duplicate skip)` : "";
      showToast(`📥 Added ${uniqueAssets.length} file(s) into "${targetFolder}"${dupNote}!`);
      renderSubfolders();
      renderBreadcrumbs();
      renderTags();
      renderAssets();
      selectAsset(uniqueAssets[0]);
    } else if (skippedDupes > 0) {
      showToast(`ℹ️ Ye sabhi ${skippedDupes} file(s) pehle se library me maujood hain (duplicate skip)!`);
    }
  }

  // Process files selected via HTML5 input
  function processImportedFiles(files, category, targetFolder) {
    const newAssets = [];
    files.forEach((file, idx) => {
      const fileName = file.name;
      const dotIdx = fileName.lastIndexOf(".");
      const baseName = dotIdx !== -1 ? fileName.substring(0, dotIdx) : fileName;
      const ext = dotIdx !== -1 ? fileName.substring(dotIdx + 1).toUpperCase() : "FILE";
      const blobUrl = URL.createObjectURL(file);
      const realPath = file.path || file.name;

      const asset = {
        id: `custom_${Date.now()}_${idx}_${Math.random().toString(36).substr(2, 5)}`,
        name: fileName,
        cleanName: baseName,
        category: category,
        subfolder: targetFolder,
        extension: ext,
        filePath: realPath,
        url: blobUrl,
        duration: "0:30",
        tags: [category, targetFolder.toLowerCase()],
        isCustom: true
      };

      state.fileObjMap[asset.id] = file;

      newAssets.push(asset);
    });

    const { unique: uniqueAssets, skippedDupes } = filterUniqueNewAssets(newAssets);
    if (uniqueAssets.length > 0 && targetFolder) {
      if (!state.customFolders[category]) state.customFolders[category] = [];
      if (!state.customFolders[category].includes(targetFolder)) state.customFolders[category].push(targetFolder);
      saveCustomFolders();
    }

    if (uniqueAssets.length > 0) {
      if (PProBridge && PProBridge.getMasterLibraryDir && PProBridge.getMasterLibraryDir()) {
        uniqueAssets.forEach(a => PProBridge.moveAssetFileToMaster(a));
      }
      state.assets = [...state.assets, ...uniqueAssets];
      saveCustomImportedAssets();
      updateCounts();
      const dupNote = skippedDupes > 0 ? ` (${skippedDupes} duplicate skip)` : "";
      showToast(`📥 Added ${uniqueAssets.length} file(s) into "${targetFolder}"${dupNote}!`);
      renderSubfolders();
      renderBreadcrumbs();
      renderTags();
      renderAssets();
      selectAsset(uniqueAssets[0]);
    } else if (skippedDupes > 0) {
      showToast(`ℹ️ Ye sabhi ${skippedDupes} file(s) pehle se library me maujood hain (duplicate skip)!`);
    }
  }

  // Open Move Asset Modal (supports single asset or array of assets)
  function openMoveModal(assetOrList) {
    const list = Array.isArray(assetOrList) ? assetOrList : [assetOrList];
    if (list.length === 0) return;

    state.movingAssets = list;
    state.movingAsset = list[0];

    if (list.length === 1) {
      els.moveAssetLabel.textContent = `Asset: ${list[0].name}`;
    } else {
      els.moveAssetLabel.textContent = `Moving ${list.length} selected items`;
    }

    const cat = list[0].category;
    const folders = (cat !== "favorite" && state.customFolders[cat]) ? state.customFolders[cat] : [];

    let optHtml = `<option value="">📁 General (Root)</option>`;
    if (!folders.includes("Unsorted")) {
      optHtml += `<option value="Unsorted">📁 Unsorted</option>`;
    }
    folders.forEach(f => {
      const isSel = (list.length === 1 && list[0].subfolder === f) ? "selected" : "";
      const depth = (f.match(/\//g) || []).length;
      const indent = "&nbsp;&nbsp;".repeat(depth);
      optHtml += `<option value="${f}" ${isSel}>${indent}📁 ${f}</option>`;
    });

    els.moveTargetFolderSelect.innerHTML = optHtml;
    els.moveAssetModal.classList.add("show");
  }

  function closeMoveModal() {
    els.moveAssetModal.classList.remove("show");
    state.movingAsset = null;
    state.movingAssets = [];
  }

  function captureLibrarySnapshot(label = "Action") {
    let renamedSubfolders = {};
    try { renamedSubfolders = JSON.parse(localStorage.getItem("demon_renamed_subfolders") || "{}"); } catch (e) {}
    return {
      label,
      assets: state.assets.map(a => ({ ...a, tags: Array.isArray(a.tags) ? [...a.tags] : [] })),
      deletedAssetIds: Array.from(state.deletedAssetIds),
      favorites: Array.from(state.favorites),
      assetFolderOverrides: { ...state.assetFolderOverrides },
      customFolders: JSON.parse(JSON.stringify(state.customFolders)),
      renamedSubfolders,
      expandedSubfolders: Array.from(state.expandedSubfolders),
      activeFolder: state.activeFolder,
      selectedSubfolders: Array.from(state.selectedSubfolders || [])
    };
  }

  function updateUndoRedoUI() {
    if (els.btnUndo) {
      const canUndo = state.undoStack.length > 0;
      els.btnUndo.disabled = !canUndo;
      els.btnUndo.style.opacity = canUndo ? "1" : "0.35";
      els.btnUndo.title = canUndo
        ? `Undo: ${state.undoStack[state.undoStack.length - 1].label} (Ctrl+Z)`
        : "Undo (Ctrl+Z)";
    }
    if (els.btnRedo) {
      const canRedo = state.redoStack.length > 0;
      els.btnRedo.disabled = !canRedo;
      els.btnRedo.style.opacity = canRedo ? "1" : "0.35";
      els.btnRedo.title = canRedo
        ? `Redo: ${state.redoStack[state.redoStack.length - 1].label} (Ctrl+Y)`
        : "Redo (Ctrl+Y)";
    }
  }

  function pushUndoSnapshot(label) {
    state.undoStack.push(captureLibrarySnapshot(label));
    if (state.undoStack.length > 25) state.undoStack.shift();
    state.redoStack = [];
    updateUndoRedoUI();
  }

  function restoreLibrarySnapshot(snap) {
    if (!snap) return;
    const prevFoldersById = new Map(state.assets.map(a => [a.id, a.subfolder]));
    state.assets = snap.assets.map(a => ({ ...a, tags: Array.isArray(a.tags) ? [...a.tags] : [] }));
    state.deletedAssetIds = new Set(snap.deletedAssetIds || []);
    state.favorites = new Set(snap.favorites || []);
    state.assetFolderOverrides = { ...(snap.assetFolderOverrides || {}) };
    state.customFolders = JSON.parse(JSON.stringify(snap.customFolders || { sfx: [], transition: [], mogrt: [], music: [], overlay: [] }));
    state.expandedSubfolders = new Set(snap.expandedSubfolders || []);
    if (snap.activeFolder !== undefined) state.activeFolder = snap.activeFolder;
    state.selectedSubfolders = new Set(snap.selectedSubfolders || []);
    state.selectedAssetIds.clear();
    state.selectedMogrtRenderIds.clear();
    state.selectedTreeAssetIds.clear();
    state.focusedTreeAssetId = null;
    state.multiSelectMode = false;

    if (PProBridge && PProBridge.moveAssetFileToMaster) {
      state.assets.forEach(item => {
        if (prevFoldersById.has(item.id) && prevFoldersById.get(item.id) !== item.subfolder) {
          PProBridge.moveAssetFileToMaster(item);
        }
      });
    }

    try {
      localStorage.setItem("demon_deleted_asset_ids", JSON.stringify(Array.from(state.deletedAssetIds)));
      localStorage.setItem("demon_renamed_subfolders", JSON.stringify(snap.renamedSubfolders || {}));
    } catch (e) {}
    saveCustomFolders();
    saveFolderOverrides();
    saveCustomImportedAssets();
    saveFavorites();
    updateCounts();
    renderSubfolders();
    renderBreadcrumbs();
    renderTags();
    renderAssets();
    updateMultiSelectUI();
    updateUndoRedoUI();
  }

  function performUndo() {
    if (state.undoStack.length === 0) return;
    const snap = state.undoStack.pop();
    state.redoStack.push(captureLibrarySnapshot(snap.label));
    restoreLibrarySnapshot(snap);
    showToast(`↶ Undo: ${snap.label}`);
  }

  function performRedo() {
    if (state.redoStack.length === 0) return;
    const snap = state.redoStack.pop();
    state.undoStack.push(captureLibrarySnapshot(snap.label));
    restoreLibrarySnapshot(snap);
    showToast(`↷ Redo: ${snap.label}`);
  }

  function confirmMoveAsset() {
    const list = (state.movingAssets && state.movingAssets.length > 0)
      ? state.movingAssets
      : (state.movingAsset ? [state.movingAsset] : []);
    if (list.length === 0) return;

    pushUndoSnapshot(`Move ${list.length} item(s)`);

    const targetFolder = els.moveTargetFolderSelect.value;
    list.forEach(item => {
      item.subfolder = targetFolder;
      state.assetFolderOverrides[item.id] = targetFolder;
      if (PProBridge && PProBridge.moveAssetFileToMaster) {
        PProBridge.moveAssetFileToMaster(item);
      }
      state.selectedAssetIds.delete(item.id);
      state.selectedMogrtRenderIds.delete(item.id);
    });

    saveFolderOverrides();
    saveCustomImportedAssets();
    showToast(`📂 Moved ${list.length} item(s) to "${targetFolder || "General"}"!`);
    closeMoveModal();
    renderSubfolders();
    renderBreadcrumbs();
    renderAssets();
    updateBatchRenderButtonLabel();
    if (state.selectedAsset && list.some(x => x.id === state.selectedAsset.id)) {
      selectAsset(state.selectedAsset);
    }
  }

  // Open / Close / Confirm Delete Asset or Subfolder Modal
  function openDeleteModal(assetOrList) {
    const list = Array.isArray(assetOrList) ? assetOrList : [assetOrList];
    if (list.length === 0) return;
    state.deletingFolders = [];
    state.deletingAssets = list;
    state.deletingAsset = list[0];
    if (els.deleteAssetLabel) {
      els.deleteAssetLabel.textContent = list.length === 1
        ? list[0].name
        : `${list.length} selected items`;
    }
    if (els.deleteAssetModal) els.deleteAssetModal.classList.add("show");
  }

  function openDeleteFoldersModal(folderPairs) {
    if (!folderPairs || folderPairs.length === 0) return;
    state.deletingAssets = [];
    state.deletingAsset = null;
    state.deletingFolders = folderPairs;
    if (els.deleteAssetLabel) {
      els.deleteAssetLabel.textContent = folderPairs.length === 1
        ? `📁 ${folderPairs[0].folder} (and all assets inside)`
        : `📁 ${folderPairs.length} selected folders (and all assets inside)`;
    }
    if (els.deleteAssetModal) els.deleteAssetModal.classList.add("show");
  }

  function closeDeleteModal() {
    if (els.deleteAssetModal) els.deleteAssetModal.classList.remove("show");
    state.deletingAsset = null;
    state.deletingAssets = [];
    state.deletingFolders = [];
  }

  function confirmDeleteAsset() {
    if (state.deletingFolders && state.deletingFolders.length > 0) {
      const selectedFolders = [...state.deletingFolders];
      const foldersToDelete = new Set();
      selectedFolders.forEach(({ category, folder }) => {
        (state.customFolders[category] || []).forEach(existing => {
          if (existing === folder || existing.startsWith(folder + " / ")) foldersToDelete.add(`${category}::${existing}`);
        });
        state.assets.forEach(asset => {
          if (asset.category === category && (asset.subfolder === folder || (asset.subfolder || "").startsWith(folder + " / "))) {
            foldersToDelete.add(`${category}::${asset.subfolder}`);
          }
        });
        foldersToDelete.add(`${category}::${folder}`);
      });

      pushUndoSnapshot(`Delete ${selectedFolders.length} folder(s)`);
      Object.keys(state.customFolders).forEach(category => {
        state.customFolders[category] = (state.customFolders[category] || []).filter(folder => !foldersToDelete.has(`${category}::${folder}`));
      });

      let deletedCount = 0;
      const remainingAssets = [];
      state.assets.forEach(a => {
        if (a.category && foldersToDelete.has(`${a.category}::${a.subfolder}`)) {
          if (state.currentPlayingAsset && state.currentPlayingAsset.id === a.id) stopAudioPlayback();
          state.deletedAssetIds.add(a.id);
          state.favorites.delete(a.id);
          state.selectedAssetIds.delete(a.id);
          state.selectedMogrtRenderIds.delete(a.id);
          state.selectedTreeAssetIds.delete(a.id);
          delete state.assetFolderOverrides[a.id];
          if (state.selectedAsset && state.selectedAsset.id === a.id) state.selectedAsset = null;
          if (state.focusedTreeAssetId === a.id) state.focusedTreeAssetId = null;
          deletedCount++;
        } else {
          remainingAssets.push(a);
        }
      });
      state.assets = remainingAssets;
      try {
        localStorage.setItem("demon_deleted_asset_ids", JSON.stringify(Array.from(state.deletedAssetIds)));
        const renMap = JSON.parse(localStorage.getItem("demon_renamed_subfolders") || "{}");
        Object.keys(renMap).forEach(k => { if (foldersToDelete.has(k)) delete renMap[k]; });
        localStorage.setItem("demon_renamed_subfolders", JSON.stringify(renMap));
      } catch (e) {}
      saveFavorites();
      saveCustomFolders();
      saveFolderOverrides();
      saveCustomImportedAssets();
      state.expandedSubfolders = new Set(Array.from(state.expandedSubfolders).filter(key => !foldersToDelete.has(key)));
      state.selectedSubfolders = new Set();
      if (selectedFolders.some(({ category, folder }) => state.activeCategory === category && (state.activeFolder === folder || (state.activeFolder || "").startsWith(folder + " / ")))) {
        state.activeFolder = "all";
      }
      closeDeleteModal();
      updateCounts();
      renderSubfolders();
      renderBreadcrumbs();
      renderTags();
      renderAssets();
      updateUndoRedoUI();
      showToast(`🗑️ ${selectedFolders.length} folder(s) aur ${deletedCount} asset(s) delete ho gaye!`);
      return;
    }

    const list = (state.deletingAssets && state.deletingAssets.length > 0)
      ? state.deletingAssets
      : (state.deletingAsset ? [state.deletingAsset] : []);
    if (list.length === 0) return;

    pushUndoSnapshot(`Delete ${list.length} item(s)`);

    const delIds = new Set(list.map(a => a.id));
    const delKeys = new Set(list.map(getAssetDedupeKey).filter(Boolean));
    state.assets.forEach(a => {
      if (delIds.has(a.id) || delKeys.has(getAssetDedupeKey(a))) {
        delIds.add(a.id);
      }
    });

    if (state.currentPlayingAsset && delIds.has(state.currentPlayingAsset.id)) {
      stopAudioPlayback();
    }

    delIds.forEach(id => {
      state.deletedAssetIds.add(id);
      state.favorites.delete(id);
      state.selectedAssetIds.delete(id);
      state.selectedMogrtRenderIds.delete(id);
    });

    try {
      localStorage.setItem("demon_deleted_asset_ids", JSON.stringify(Array.from(state.deletedAssetIds)));
    } catch (e) {}

    state.assets = state.assets.filter(a => !delIds.has(a.id));
    saveCustomImportedAssets();
    saveFavorites();

    showToast(list.length === 1
      ? `🗑️ "${list[0].cleanName || list[0].name}" deleted from library!`
      : `🗑️ ${list.length} items deleted from library!`);
    closeDeleteModal();

    if (state.selectedAsset && delIds.has(state.selectedAsset.id)) {
      state.selectedAsset = null;
    }

    updateCounts();
    renderSubfolders();
    renderBreadcrumbs();
    renderTags();
    renderAssets();
    updateBatchRenderButtonLabel();
    setAssetsLoadStatus(true);
  }

  // Handle Folder Selection via UXP Bridge
  async function handleFolderSelection() {
    try {
      showToast("Select your assets folder...");
      const folder = await PProBridge.selectFolder();
      if (!folder) return;

      if (els.folderStatusText) {
        els.folderStatusText.textContent = `📁 ${folder.name}`;
      }
      showToast("Scanning folder for assets...");

      const scannedAssets = await PProBridge.scanFolderForAssets(folder);
      if (scannedAssets.length > 0) {
        state.assets = [...scannedAssets, ...state.assets.filter(a => !scannedAssets.some(sa => sa.name === a.name))];
        showToast(`Loaded ${scannedAssets.length} local assets!`);
      } else {
        showToast("No media files found in selected folder.");
      }
      updateCounts();
      renderTags();
      renderAssets();
    } catch (err) {
      console.error(err);
      showToast("Folder selection canceled or unsupported.");
    }
  }

  // Render Sub-tags dynamically based on active category
  function renderTags() {
    if (!els.tagsBar) return;
    const relevantAssets = state.assets.filter(a => {
      if (state.activeCategory === "favorite") {
        if (!state.favorites.has(a.id)) return false;
      } else if (state.activeCategory !== "all") {
        if (a.category !== state.activeCategory) return false;
      }
      if (state.selectedSubfolders && state.selectedSubfolders.size > 1) {
        const matchesAny = Array.from(state.selectedSubfolders).some(sf =>
          asset.subfolder === sf || (asset.subfolder && asset.subfolder.startsWith(sf + " /"))
        );
        if (!matchesAny) return false;
      } else if (state.activeFolder !== "all") {
        if (a.subfolder !== state.activeFolder && !((a.subfolder || "").startsWith(state.activeFolder + " /"))) return false;
      }
      return true;
    });

    const tagSet = new Set();
    relevantAssets.forEach(a => (a.tags || []).forEach(t => tagSet.add(t)));

    let html = `<button class="tag-pill ${state.activeTag === "all" ? "active" : ""}" data-tag="all">All Tags</button>`;
    tagSet.forEach(tag => {
      const activeClass = state.activeTag === tag ? "active" : "";
      html += `<button class="tag-pill ${activeClass}" data-tag="${tag}">${capitalize(tag)}</button>`;
    });

    els.tagsBar.innerHTML = html;
  }

  // Filter & Render Assets
  function renderAssets() {
    const previewHeader = document.getElementById("previewFolderHeader");
    const previewTitle = document.getElementById("previewFolderTitle");
    if (previewHeader && previewTitle) {
      if (state.activeFolder && state.activeFolder !== "all") {
        previewTitle.textContent = state.activeFolder;
        previewHeader.style.display = "flex";
      } else if (state.activeCategory) {
        const catLabels = { mogrt: "MOGRTs", transition: "Transitions", backgrounds: "Backgrounds", overlay: "Overlays", sfx: "SFX", music: "BG Music", favorite: "Favorites", myfolder: "My folder" };
        previewTitle.textContent = catLabels[state.activeCategory] || state.activeCategory;
        previewHeader.style.display = "flex";
      } else {
        previewHeader.style.display = "none";
      }
    }
    if (els.btnBatchRenderMogrt && !state.isBatchRendering) {
      const showBatch = ["mogrt", "transition", "overlay", "backgrounds", "myfolder"].includes(state.activeCategory);
      els.btnBatchRenderMogrt.style.display = showBatch ? "inline-flex" : "none";
    }
    if (els.volumeControlWrap) {
      const showVol = ["sfx", "music"].includes(state.activeCategory);
      els.volumeControlWrap.style.display = showVol ? "inline-flex" : "none";
    }
    if ((!state.activeCategory || (!state.activeFolder && state.activeCategory !== "favorite")) && !state.searchQuery) {
      els.filteredCount.textContent = "Select your category";
      els.assetsContainer.innerHTML = `
        <div class="welcome-preview-empty">
          <div style="font-size:28px;">📂</div>
          <div style="font-size:12px; font-weight:600; color:var(--text-primary);">Select Your Category</div>
          <div style="font-size:11px; color:var(--text-secondary); max-width:260px; line-height:1.45;">
            Choose a category from the top bar or a subfolder on the left to preview your assets here.
          </div>
        </div>
      `;
      updateGlobalRenderStatusDot();
      return;
    }

    let filtered = state.assets.filter(asset => {
      // Category filter
      if (state.activeCategory === "favorite") {
        if (!state.favorites.has(asset.id)) return false;
      } else if (state.activeCategory && state.activeCategory !== "all") {
        if (asset.category !== state.activeCategory) return false;
      }

      // Subfolder filter (matches exact or parent path)
      if (state.selectedSubfolders && state.selectedSubfolders.size > 1) {
        const matchesAny = Array.from(state.selectedSubfolders).some(sf =>
          asset.subfolder === sf || (asset.subfolder && asset.subfolder.startsWith(sf + " /"))
        );
        if (!matchesAny) return false;
      } else if (state.activeFolder !== "all") {
        if (asset.subfolder !== state.activeFolder && !((asset.subfolder || "").startsWith(state.activeFolder + " /"))) {
          return false;
        }
      }

      // Tag filter
      if (state.activeTag !== "all") {
        if (!asset.tags || !asset.tags.includes(state.activeTag)) return false;
      }

      // Search Query
      if (state.searchQuery) {
        const matchName = asset.name.toLowerCase().includes(state.searchQuery);
        const matchTags = (asset.tags || []).some(t => t.toLowerCase().includes(state.searchQuery));
        if (!matchName && !matchTags) return false;
      }

      return true;
    });

    if (state.focusedTreeAssetId && !state.searchQuery) {
      const focused = state.assets.find(a => a.id === state.focusedTreeAssetId);
      if (focused) filtered = [focused];
    }

    state.currentFilteredAssetIds = filtered.map(asset => asset.id);
    els.filteredCount.textContent = `Showing ${filtered.length} items`;

    if (filtered.length === 0) {
      els.assetsContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📁</div>
          <p>No assets found in this folder/section.</p>
          <button class="btn-icon" id="btnEmptyReset">Reset Filters</button>
        </div>
      `;
      const btnReset = document.getElementById("btnEmptyReset");
      if (btnReset) {
        btnReset.addEventListener("click", () => {
          els.searchInput.value = "";
          state.searchQuery = "";
          state.activeFolder = "all";
          state.activeTag = "all";
          renderSubfolders();
          renderBreadcrumbs();
          renderTags();
          renderAssets();
        });
      }
      return;
    }

    if (state.viewMode === "list") {
      renderListView(filtered);
    } else {
      renderGridView(filtered);
    }
    updateMultiSelectUI();
  }

  function renderListView(items) {
    let html = `<div class="assets-list">`;
    items.forEach(asset => {
      const isFav = state.favorites.has(asset.id);
      const isPlaying = state.currentPlayingAsset && state.currentPlayingAsset.id === asset.id;
      const isSelected = (state.selectedAsset && state.selectedAsset.id === asset.id) || state.selectedAssetIds.has(asset.id);
      const catClass = asset.category;

      let mogrtStatusHtml = "";
      if (state.multiSelectMode) {
        const isChecked = state.selectedAssetIds.has(asset.id) || state.selectedMogrtRenderIds.has(asset.id);
        const tickBadge = (asset.category === "mogrt" && !asset.isPreset && isMogrtPreviewRendered(asset))
          ? `<span class="mogrt-rendered-tick" title="Preview Rendered & Ready">✅</span>` : "";
        mogrtStatusHtml = `<input type="checkbox" class="mogrt-select-cb multi-select-cb" data-id="${asset.id}" ${isChecked ? "checked" : ""} title="Select Item">${tickBadge}`;
      } else if (asset.category === "mogrt" && !asset.isPreset) {
        if (isMogrtPreviewRendered(asset)) {
          state.selectedMogrtRenderIds.delete(asset.id);
          mogrtStatusHtml = `<span class="mogrt-rendered-tick" title="Preview Rendered & Ready (MP4 exists)">✅</span>`;
        } else {
          const isChecked = state.selectedMogrtRenderIds.has(asset.id) || state.selectedAssetIds.has(asset.id);
          mogrtStatusHtml = `<input type="checkbox" class="mogrt-select-cb" data-id="${asset.id}" ${isChecked ? "checked" : ""} title="Select to Render or Move">`;
        }
      }

      html += `
        <div class="asset-row ${isSelected ? "selected" : ""}" data-id="${asset.id}" draggable="true" title="Drag to Timeline / Bin • Double-click to place on empty timeline layer">
          <div class="asset-left">
            <span class="drag-grip" title="Drag & Drop into Premiere Pro">⠿</span>
            ${mogrtStatusHtml}
            <button class="play-trigger ${isPlaying ? "playing" : ""}" data-id="${asset.id}" title="${isPlaying ? "Pause" : "Play Preview"}">
              ${isPlaying ? "⏸" : "▶"}
            </button>
            <div class="asset-info">
              <span class="asset-name" title="${asset.name}">${asset.name}</span>
              <div class="asset-meta">
                <span class="cat-pill ${catClass}">${asset.category}</span>
                ${asset.subfolder ? `<span style="color:#aaa; font-size:9px;">📁 ${asset.subfolder}</span> <span>•</span>` : ""}
                <span>${asset.extension}</span>
                <span>•</span>
                <span>${asset.duration || "0:02"}</span>
                ${asset.tags && asset.tags.length ? `<span>• ${asset.tags.slice(0, 2).join(", ")}</span>` : ""}
              </div>
            </div>
          </div>
          <div class="asset-actions">
            <button class="star-btn ${isFav ? "active" : ""}" data-id="${asset.id}" title="${isFav ? "Remove Favorite" : "Add to Favorites"}">
              ${isFav ? "★" : "☆"}
            </button>
            <button class="delete-btn" data-id="${asset.id}" title="Delete from Library">
              🗑️
            </button>
          </div>
        </div>
      `;
    });
    html += `</div>`;
    els.assetsContainer.innerHTML = html;
    attachAssetEvents();
    drawCardWaveforms();
    drawPresetCardCanvases();
  }

  function drawPresetCardCanvases() {
    document.querySelectorAll(".card-preset-canvas").forEach(canvas => {
      const asset = state.assets.find(a => a.id === canvas.dataset.id);
      if (asset) startMogrtAnimation(canvas, asset, false);
    });
  }

  function getPresetWaveformPeaks(asset, numBars) {
    const t = (asset.synthType || "").toLowerCase();
    const peaks = [];
    for (let i = 0; i < numBars; i++) {
      const p = i / (numBars - 1);
      let v = 0.35;
      if (t === "riser") {
        v = 0.08 + Math.pow(p, 2.1) * 0.9;
      } else if (t === "impact") {
        v = i < 3 ? 0.95 : Math.max(0.06, 0.9 * Math.exp(-p * 4.5));
      } else if (t === "whoosh") {
        v = 0.1 + Math.sin(p * Math.PI) * 0.85;
      } else if (t === "pop" || t === "ding") {
        v = (i >= 4 && i <= 8) ? 0.9 : Math.max(0.05, 0.4 * Math.exp(-p * 5));
      } else if (t === "lofi") {
        v = 0.22 + (i % 4 === 0 ? 0.25 : 0.08) + Math.sin(i * 0.7) * 0.08;
      } else if (t === "upbeat") {
        v = 0.4 + (i % 3 === 0 ? 0.5 : 0.15) + Math.abs(Math.sin(i * 1.1)) * 0.1;
      } else {
        v = 0.25 + Math.abs(Math.sin(i * 0.65)) * 0.55;
      }
      peaks.push(Math.min(1, Math.max(0.05, v)));
    }
    return peaks;
  }

  state._waveformQueue = state._waveformQueue || [];
  state._waveformActiveCount = state._waveformActiveCount || 0;

  function _enqueueWaveformJob(fn) {
    return new Promise((resolve) => {
      state._waveformQueue.push({ fn, resolve });
      _drainWaveformQueue();
    });
  }

  function _drainWaveformQueue() {
    while (state._waveformActiveCount < 2 && state._waveformQueue.length > 0) {
      const { fn, resolve } = state._waveformQueue.shift();
      state._waveformActiveCount++;
      Promise.resolve().then(fn).then(resolve, () => resolve(null)).finally(() => {
        state._waveformActiveCount--;
        _drainWaveformQueue();
      });
    }
  }

  async function extractAudioPeaks(asset, numBars = 48) {
    if (state.audioWaveformCache[asset.id]) return state.audioWaveformCache[asset.id];
    if (asset.isPreset || !asset.url) {
      const p = getPresetWaveformPeaks(asset, numBars);
      state.audioWaveformCache[asset.id] = p;
      return p;
    }

    return _enqueueWaveformJob(async () => {
      if (state.audioWaveformCache[asset.id]) return state.audioWaveformCache[asset.id];
      try {
        let arrayBuf = null;
        const MAX_DECODE_BYTES = 15 * 1024 * 1024; // Skip RAM decode for >15MB files to prevent crashes
        if (typeof require === "function" && (asset.nativePath || asset.filePath)) {
          const fs = require("fs");
          const fp = asset.nativePath || asset.filePath;
          if (fs.existsSync(fp)) {
            const st = fs.statSync(fp);
            if (st.size <= MAX_DECODE_BYTES) {
              const b = fs.promises ? await fs.promises.readFile(fp) : fs.readFileSync(fp);
              arrayBuf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
            }
          }
        }
        if (!arrayBuf && asset.url && (asset.url.startsWith("blob:") || asset.url.startsWith("http"))) {
          const resp = await fetch(asset.url);
          const len = Number(resp.headers.get("content-length") || 0);
          if (!len || len <= MAX_DECODE_BYTES) {
            arrayBuf = await resp.arrayBuffer();
          }
        }
        if (arrayBuf && arrayBuf.byteLength <= MAX_DECODE_BYTES) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            if (!state._sharedWaveformCtx || state._sharedWaveformCtx.state === "closed") {
              state._sharedWaveformCtx = new AudioCtx();
            }
            const audioBuf = await state._sharedWaveformCtx.decodeAudioData(arrayBuf);
            const chData = audioBuf.getChannelData(0);
            const blockSize = Math.max(1, Math.floor(chData.length / numBars));
            const peaks = [];
            for (let i = 0; i < numBars; i++) {
              const start = i * blockSize;
              let max = 0;
              const step = Math.max(1, Math.floor(blockSize / 40));
              for (let j = 0; j < blockSize && start + j < chData.length; j += step) {
                const abs = Math.abs(chData[start + j]);
                if (abs > max) max = abs;
              }
              peaks.push(Math.max(0.05, Math.min(1, max)));
            }
            state.audioWaveformCache[asset.id] = peaks;
            return peaks;
          }
        }
      } catch (e) {}

      const fallback = getPresetWaveformPeaks(asset, numBars);
      state.audioWaveformCache[asset.id] = fallback;
      return fallback;
    });
  }

  function renderWaveformToCanvas(canvas, peaks) {
    if (!canvas || !peaks) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Center baseline
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const barW = Math.max(1.5, (w / peaks.length) - 1);
    const gap = w / peaks.length;

    peaks.forEach((amp, i) => {
      const barH = Math.max(2, amp * (h - 10));
      const x = i * gap;
      const y = (h - barH) / 2;
      // Color-code: low beat = cool cyan/grey, high beat = bright blue/purple
      ctx.fillStyle = amp > 0.7 ? "#74b9ff" : (amp > 0.4 ? "#20b8ea" : "#6c7a89");
      ctx.fillRect(x, y, barW, barH);
    });
  }

  function drawCardWaveforms() {
    if (state._waveformObserver) state._waveformObserver.disconnect();
    const canvases = document.querySelectorAll(".card-waveform-canvas");
    if (canvases.length === 0) return;

    const renderCanvas = async (canvas) => {
      if (canvas.dataset.waveformDrawn === "1") return;
      canvas.dataset.waveformDrawn = "1";
      const asset = state.assets.find(a => a.id === canvas.dataset.id);
      if (!asset) return;
      const peaks = await extractAudioPeaks(asset, 48);
      renderWaveformToCanvas(canvas, peaks);
    };

    if (typeof IntersectionObserver !== "undefined" && els.assetsContainer) {
      state._waveformObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          state._waveformObserver.unobserve(entry.target);
          renderCanvas(entry.target);
        });
      }, { root: els.assetsContainer, rootMargin: "200px 0px" });
      canvases.forEach(c => state._waveformObserver.observe(c));
    } else {
      canvases.forEach(c => renderCanvas(c));
    }
  }

  function buildGridCardHtml(asset) {
    const isFav = state.favorites.has(asset.id);
    const isPlaying = state.currentPlayingAsset && state.currentPlayingAsset.id === asset.id;
    const isSelected = (state.selectedAsset && state.selectedAsset.id === asset.id) || state.selectedAssetIds.has(asset.id);
    const catClass = asset.category;

    let mogrtGridBadge = "";
    if (state.multiSelectMode) {
      const isChecked = state.selectedAssetIds.has(asset.id) || state.selectedMogrtRenderIds.has(asset.id);
      mogrtGridBadge = `<input type="checkbox" class="mogrt-select-cb multi-select-cb" data-id="${asset.id}" ${isChecked ? "checked" : ""} title="Select Item">`;
    }

    let thumbMediaHtml = `<span>${getCategoryIcon(asset.category)}</span><div class="card-play-overlay">${isPlaying ? "⏸" : "▶"}</div>`;
    if (asset.category === "mogrt" && !asset.isPreset) {
      const hasVid = isMogrtPreviewRendered(asset);
      const cached = state.mogrtMediaCache[asset.id];
      const vidUrl = asset.previewVideoUrl || (cached && cached.videoUrl);
      const imgUrl = asset.previewImgUrl || (cached && cached.imgUrl);
      if (hasVid && vidUrl) {
        const posterUrl = asset.videoMidThumbUrl || imgUrl || "";
        thumbMediaHtml = `<video data-preview-src="${vidUrl}"${posterUrl ? ` poster="${posterUrl}"` : ""} muted loop playsinline preload="none"></video><div class="card-play-overlay">▶</div>`;
      } else if (imgUrl) {
        thumbMediaHtml = `<img src="${imgUrl}" alt="" loading="lazy" decoding="async">`;
      } else {
        thumbMediaHtml = `<span style="font-size:24px;">🎞️</span>`;
      }
    } else if (/\.(png|jpg|jpeg|webp|gif|bmp|svg)$/i.test(asset.name || "") && (asset.url || asset.filePath || asset.nativePath)) {
      const imgSrc = asset.url || ("file:///" + (asset.nativePath || asset.filePath).replace(/\\/g, "/"));
      thumbMediaHtml = `<img src="${imgSrc}" alt="${asset.cleanName || asset.name}" loading="lazy" decoding="async">`;
    } else if (isRenderableAsset(asset) && !isMogrtPreviewRendered(asset)) {
      // Do NOT load raw unrendered .mov/.avi/.mkv into <video> (prevents 100% RAM spike)
      thumbMediaHtml = `<span style="font-size:24px;">🎬</span>`;
    } else if ((asset.previewVideoUrl || (asset.url && (/\.(mp4|webm|mov|avi|mkv|wmv|m4v)$/i.test(asset.url) || asset.url.startsWith("blob:"))))) {
      const playSrc = asset.previewVideoUrl || asset.url;
      const posterUrl = asset.videoMidThumbUrl || asset.previewImgUrl || "";
      thumbMediaHtml = `<video data-preview-src="${playSrc}"${posterUrl ? ` poster="${posterUrl}"` : ""} muted loop playsinline preload="none"></video><div class="card-play-overlay">▶</div>`;
    } else if (asset.isPreset && (asset.category === "overlay" || asset.category === "transition")) {
      thumbMediaHtml = `<canvas class="card-preset-canvas" data-id="${asset.id}" width="180" height="100" style="width:100%; height:100%; display:block;"></canvas>`;
    } else if (asset.category === "sfx" || asset.category === "music") {
      thumbMediaHtml = `
        <canvas class="card-waveform-canvas" data-id="${asset.id}" width="160" height="64" style="width:100%; height:100%; display:block;"></canvas>
        ${asset.category === "music" ? `<div class="audio-scrub-cursor" aria-hidden="true"></div>` : ""}
        <div class="card-play-overlay">${isPlaying ? "⏸" : "▶"}</div>
      `;
    }

    return `
      <div class="grid-card ${isSelected ? "selected" : ""}" data-id="${asset.id}" draggable="true" title="Drag to Timeline / Bin • Double-click to place on empty timeline layer">
        <div class="card-preview-thumb play-trigger ${isPlaying ? "playing" : ""}" data-id="${asset.id}">
          ${mogrtGridBadge ? `<div class="card-status-corner">${mogrtGridBadge}</div>` : ""}
          <button class="star-btn card-star-btn ${isFav ? "active" : ""}" data-id="${asset.id}" title="${isFav ? "Remove Favorite" : "Add to Favorites"}">${isFav ? "★" : "☆"}</button>
          ${thumbMediaHtml}
        </div>
        <span class="card-name" title="${asset.name}">${asset.name}</span>
        <div class="card-footer" style="justify-content:space-between; width:100%;">
          <span class="cat-pill ${catClass}">${asset.category}</span>
          <div style="display:flex; align-items:center; gap:4px; width:100%;">
            ${isPlaying && asset.category === "music" ? `<button class="btn-icon card-stop-btn" data-id="${asset.id}" title="Stop Music" style="margin-left:auto; font-size:10px; padding:1px 6px; line-height:1.3; background:rgba(32,184,234,0.18); color:#74d9ff; border-color:rgba(32,184,234,0.45);">⏸ Stop</button>` : ""}
            ${isRenderableAsset(asset) ? `<button class="card-render-dot card-quick-render ${isMogrtPreviewRendered(asset) ? "rendered" : "needs-render"}" style="margin-left:auto !important;" data-id="${asset.id}" title="${isMogrtPreviewRendered(asset) ? "Preview Rendered & Ready" : "Click to Render Preview"}"></button>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  function renderGridView(items) {
    if (state._gridScrollObserver) {
      state._gridScrollObserver.disconnect();
      state._gridScrollObserver = null;
    }
    const BATCH_SIZE = 100;
    let renderedCount = Math.min(items.length, BATCH_SIZE);
    let html = `<div class="assets-grid">`;
    for (let i = 0; i < renderedCount; i++) {
      html += buildGridCardHtml(items[i]);
    }
    html += `</div>`;
    if (renderedCount < items.length) {
      html += `<div id="gridScrollSentinel" style="padding:10px; text-align:center; font-size:11px; color:var(--text-secondary);">Loading more (${items.length - renderedCount} remaining)...</div>`;
    }
    els.assetsContainer.innerHTML = html;
    attachAssetEvents();
    drawCardWaveforms();
    drawPresetCardCanvases();

    if (renderedCount < items.length && typeof IntersectionObserver !== "undefined") {
      const sentinel = document.getElementById("gridScrollSentinel");
      const gridEl = els.assetsContainer.querySelector(".assets-grid");
      if (sentinel && gridEl) {
        state._gridScrollObserver = new IntersectionObserver((entries) => {
          if (!entries.some(en => en.isIntersecting)) return;
          const nextEnd = Math.min(items.length, renderedCount + BATCH_SIZE);
          let chunkHtml = "";
          for (let i = renderedCount; i < nextEnd; i++) {
            chunkHtml += buildGridCardHtml(items[i]);
          }
          renderedCount = nextEnd;
          gridEl.insertAdjacentHTML("beforeend", chunkHtml);
          if (renderedCount >= items.length) {
            state._gridScrollObserver.disconnect();
            sentinel.remove();
          } else {
            sentinel.textContent = `Loading more (${items.length - renderedCount} remaining)...`;
          }
          attachAssetEvents();
          drawCardWaveforms();
          drawPresetCardCanvases();
        }, { root: els.assetsContainer, rootMargin: "300px 0px" });
        state._gridScrollObserver.observe(sentinel);
      }
    }
  }

  function drawPresetCardCanvases() {
    document.querySelectorAll(".card-preset-canvas").forEach(canvas => {
      const asset = state.assets.find(a => a.id === canvas.dataset.id);
      if (asset) startMogrtAnimation(canvas, asset, false);
    });
  }

  function getPresetWaveformPeaks(asset, numBars) {
    const t = (asset.synthType || "").toLowerCase();
    const peaks = [];
    for (let i = 0; i < numBars; i++) {
      const p = i / (numBars - 1);
      let v = 0.35;
      if (t === "riser") {
        v = 0.08 + Math.pow(p, 2.1) * 0.9;
      } else if (t === "impact") {
        v = i < 3 ? 0.95 : Math.max(0.06, 0.9 * Math.exp(-p * 4.5));
      } else if (t === "whoosh") {
        v = 0.1 + Math.sin(p * Math.PI) * 0.85;
      } else if (t === "pop" || t === "ding") {
        v = (i >= 4 && i <= 8) ? 0.9 : Math.max(0.05, 0.4 * Math.exp(-p * 5));
      } else if (t === "lofi") {
        v = 0.22 + (i % 4 === 0 ? 0.25 : 0.08) + Math.sin(i * 0.7) * 0.08;
      } else if (t === "upbeat") {
        v = 0.4 + (i % 3 === 0 ? 0.5 : 0.15) + Math.abs(Math.sin(i * 1.1)) * 0.1;
      } else {
        v = 0.25 + Math.abs(Math.sin(i * 0.65)) * 0.55;
      }
      peaks.push(Math.min(1, Math.max(0.05, v)));
    }
    return peaks;
  }

  state._waveformQueue = state._waveformQueue || [];
  state._waveformActiveCount = state._waveformActiveCount || 0;

  function _enqueueWaveformJob(fn) {
    return new Promise((resolve) => {
      state._waveformQueue.push({ fn, resolve });
      _drainWaveformQueue();
    });
  }

  function _drainWaveformQueue() {
    while (state._waveformActiveCount < 2 && state._waveformQueue.length > 0) {
      const { fn, resolve } = state._waveformQueue.shift();
      state._waveformActiveCount++;
      Promise.resolve().then(fn).then(resolve, () => resolve(null)).finally(() => {
        state._waveformActiveCount--;
        _drainWaveformQueue();
      });
    }
  }

  async function extractAudioPeaks(asset, numBars = 48) {
    if (state.audioWaveformCache[asset.id]) return state.audioWaveformCache[asset.id];
    if (asset.isPreset || !asset.url) {
      const p = getPresetWaveformPeaks(asset, numBars);
      state.audioWaveformCache[asset.id] = p;
      return p;
    }

    return _enqueueWaveformJob(async () => {
      if (state.audioWaveformCache[asset.id]) return state.audioWaveformCache[asset.id];
      try {
        let arrayBuf = null;
        const MAX_DECODE_BYTES = 15 * 1024 * 1024; // Skip RAM decode for >15MB files to prevent crashes
        if (typeof require === "function" && (asset.nativePath || asset.filePath)) {
          const fs = require("fs");
          const fp = asset.nativePath || asset.filePath;
          if (fs.existsSync(fp)) {
            const st = fs.statSync(fp);
            if (st.size <= MAX_DECODE_BYTES) {
              const b = fs.promises ? await fs.promises.readFile(fp) : fs.readFileSync(fp);
              arrayBuf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
            }
          }
        }
        if (!arrayBuf && asset.url && (asset.url.startsWith("blob:") || asset.url.startsWith("http"))) {
          const resp = await fetch(asset.url);
          const len = Number(resp.headers.get("content-length") || 0);
          if (!len || len <= MAX_DECODE_BYTES) {
            arrayBuf = await resp.arrayBuffer();
          }
        }
        if (arrayBuf && arrayBuf.byteLength <= MAX_DECODE_BYTES) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            if (!state._sharedWaveformCtx || state._sharedWaveformCtx.state === "closed") {
              state._sharedWaveformCtx = new AudioCtx();
            }
            const audioBuf = await state._sharedWaveformCtx.decodeAudioData(arrayBuf);
            const chData = audioBuf.getChannelData(0);
            const blockSize = Math.max(1, Math.floor(chData.length / numBars));
            const peaks = [];
            for (let i = 0; i < numBars; i++) {
              const start = i * blockSize;
              let max = 0;
              const step = Math.max(1, Math.floor(blockSize / 40));
              for (let j = 0; j < blockSize && start + j < chData.length; j += step) {
                const abs = Math.abs(chData[start + j]);
                if (abs > max) max = abs;
              }
              peaks.push(Math.max(0.05, Math.min(1, max)));
            }
            state.audioWaveformCache[asset.id] = peaks;
            return peaks;
          }
        }
      } catch (e) {}

      const fallback = getPresetWaveformPeaks(asset, numBars);
      state.audioWaveformCache[asset.id] = fallback;
      return fallback;
    });
  }

  function renderWaveformToCanvas(canvas, peaks) {
    if (!canvas || !peaks) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Center baseline
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const barW = Math.max(1.5, (w / peaks.length) - 1);
    const gap = w / peaks.length;

    peaks.forEach((amp, i) => {
      const barH = Math.max(2, amp * (h - 10));
      const x = i * gap;
      const y = (h - barH) / 2;
      // Color-code: low beat = cool cyan/grey, high beat = bright blue/purple
      ctx.fillStyle = amp > 0.7 ? "#74b9ff" : (amp > 0.4 ? "#20b8ea" : "#6c7a89");
      ctx.fillRect(x, y, barW, barH);
    });
  }

  function drawCardWaveforms() {
    if (state._waveformObserver) state._waveformObserver.disconnect();
    const canvases = document.querySelectorAll(".card-waveform-canvas");
    if (canvases.length === 0) return;

    const renderCanvas = async (canvas) => {
      if (canvas.dataset.waveformDrawn === "1") return;
      canvas.dataset.waveformDrawn = "1";
      const asset = state.assets.find(a => a.id === canvas.dataset.id);
      if (!asset) return;
      const peaks = await extractAudioPeaks(asset, 48);
      renderWaveformToCanvas(canvas, peaks);
    };

    if (typeof IntersectionObserver !== "undefined" && els.assetsContainer) {
      state._waveformObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          state._waveformObserver.unobserve(entry.target);
          renderCanvas(entry.target);
        });
      }, { root: els.assetsContainer, rootMargin: "200px 0px" });
      canvases.forEach(c => state._waveformObserver.observe(c));
    } else {
      canvases.forEach(c => renderCanvas(c));
    }
  }

  function attachAssetEvents() {
    if (state.videoThumbObserver) state.videoThumbObserver.disconnect();
    if (typeof IntersectionObserver !== "undefined" && PProBridge && PProBridge.getVideoMidThumbnail) {
      state.videoThumbObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          state.videoThumbObserver.unobserve(entry.target);
          const card = entry.target;
          const asset = state.assets.find(a => a.id === card.dataset.id);
          if (!asset) return;
          if (asset.category === "mogrt" && !asset.previewImgUrl) {
            extractMogrtMedia(asset).then(media => {
              if (!media) return;
              if (media.imgUrl) {
                asset.previewImgUrl = media.imgUrl;
                const thumb = card.querySelector(".card-preview-thumb");
                const placeholder = thumb && thumb.querySelector('span[style*="font-size:24px"]');
                if (placeholder) {
                  const image = document.createElement("img");
                  image.src = media.imgUrl;
                  image.alt = asset.cleanName || asset.name;
                  image.loading = "lazy";
                  image.decoding = "async";
                  placeholder.replaceWith(image);
                }
              }
            }).catch(() => {});
          }
          const videoPath = asset && (asset.previewVideoUrl || asset.name || "");
          if (asset.videoMidThumbUrl || !/\.(mp4|mov|webm|avi|mkv|m4v|mts|m2ts)$/i.test(videoPath)) return;
          PProBridge.getVideoMidThumbnail(asset).then(url => {
            if (!url) return;
            asset.videoMidThumbUrl = url;
            const video = card.querySelector(".card-preview-thumb video");
            if (video) video.poster = url;
            else {
              const thumb = card.querySelector(".card-preview-thumb");
              const placeholder = thumb && thumb.querySelector('span[style*="font-size:24px"]');
              if (placeholder) {
                const image = document.createElement("img");
                image.src = url;
                image.alt = asset.cleanName || asset.name;
                image.loading = "lazy";
                image.decoding = "async";
                placeholder.replaceWith(image);
              }
            }
          });
        });
      }, { root: els.assetsContainer, rootMargin: "300px 0px" });
    }
    function handleModifierAssetClick(e, asset) {
      if (!asset || (!e.shiftKey && !e.ctrlKey && !e.metaKey)) return false;
      e.preventDefault();
      e.stopPropagation();

      const visibleIds = state.currentFilteredAssetIds || [];
      if (e.shiftKey) {
        const anchorId = state.lastSelectedAnchorId || (state.selectedAsset && state.selectedAsset.id) || asset.id;
        const startIdx = visibleIds.indexOf(anchorId);
        const endIdx = visibleIds.indexOf(asset.id);
        state.multiSelectMode = true;
        if (startIdx !== -1 && endIdx !== -1) {
          const from = Math.min(startIdx, endIdx);
          const to = Math.max(startIdx, endIdx);
          for (let i = from; i <= to; i++) {
            state.selectedAssetIds.add(visibleIds[i]);
          }
        } else {
          state.selectedAssetIds.add(asset.id);
        }
        state.selectedAsset = asset;
        renderAssets();
        updateMultiSelectUI();
        return true;
      }

      if (e.ctrlKey || e.metaKey) {
        state.multiSelectMode = true;
        if (state.selectedAssetIds.has(asset.id) || state.selectedMogrtRenderIds.has(asset.id)) {
          state.selectedAssetIds.delete(asset.id);
          state.selectedMogrtRenderIds.delete(asset.id);
          if (state.selectedAsset && state.selectedAsset.id === asset.id) {
            state.selectedAsset = null;
          }
        } else {
          state.selectedAssetIds.add(asset.id);
          state.lastSelectedAnchorId = asset.id;
          state.selectedAsset = asset;
        }
        renderAssets();
        updateMultiSelectUI();
        return true;
      }

      return false;
    }

    // Row / Card selection, Double-Click and Drag & Drop
    document.querySelectorAll(".asset-row, .grid-card").forEach(el => {
      el.addEventListener("mousedown", (e) => {
        if (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey) return;
        state.lastSelectionContext = "preview";
        const assetId = el.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (asset) {
          state.lastSelectedAnchorId = asset.id;
          selectAsset(asset);
        }
      });

      el.addEventListener("click", (e) => {
        state.lastSelectionContext = "preview";
        const assetId = el.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (!asset) return;
        if (handleModifierAssetClick(e, asset)) return;
        state.lastSelectedAnchorId = asset.id;
        selectAsset(asset);
      });

      // Double-Click: Place into Timeline Empty Track / Layer
      el.addEventListener("dblclick", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        try { window.getSelection()?.removeAllRanges(); } catch (err) {}
        const assetId = el.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (asset) {
          showToast(`⚡ Adding "${asset.name}" to Timeline empty track...`);
          const res = await PProBridge.insertToTimelineEmptyTrack(asset);
          if (res && res.success) {
            showToast(`🎬 ${res.message || "Added to empty layer!"}`);
          } else {
            showToast(`⚠️ ${res ? res.message : "Timeline insert failed"}`);
          }
        }
      });

      // Drag and Drop (Native Adobe CEP Drag to Timeline / Project Bin)
      el.addEventListener("dragstart", (e) => {
        const assetId = el.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (!asset) return;

        const realPath = asset.filePath || asset.nativePath || asset.name;
        
        // Adobe CEP native drag-and-drop key format
        e.dataTransfer.setData("com.adobe.cep.dnd.file.0", realPath);
        e.dataTransfer.setData("text/plain", realPath);
        e.dataTransfer.setData("application/x-demon-asset-id", assetId);

        const normUrl = "file:///" + realPath.replace(/\\/g, "/");
        e.dataTransfer.setData("DownloadURL", `application/octet-stream:${asset.name}:${normUrl}`);
        e.dataTransfer.setData("text/uri-list", normUrl);
        e.dataTransfer.effectAllowed = "copyMove";

        el.classList.add("dragging");
        selectAsset(asset);
        if (e.dataTransfer.setDragImage) {
          try { e.dataTransfer.setDragImage(el, 24, 24); } catch (err) {}
        }
        if (asset.category === "mogrt") {
          showToast(`✊ Dragging "${asset.cleanName || asset.name}" — Timeline par chhodne par Playhead par add ho jayega!`);
        } else {
          showToast(`✊ Dragging "${asset.cleanName || asset.name}" — Drop into Timeline or Bin!`);
        }
      });

      const thumbVid = el.querySelector(".card-preview-thumb video");
      const audioScrubThumb = el.classList.contains("grid-card") ? el.querySelector(".card-preview-thumb") : null;
      const audioAsset = state.assets.find(a => a.id === el.dataset.id);
      if (audioScrubThumb && audioAsset && (audioAsset.category === "sfx" || audioAsset.category === "music") && audioAsset.url) {
        const startHoverAudio = () => {
          if (state.currentPlayingAsset && state.currentPlayingAsset.id === audioAsset.id) return;
          const hoverEl = state.audioHoverElement;
          state.hoverPlayAssetId = audioAsset.id;
          if (hoverEl.src !== audioAsset.url) {
            hoverEl.src = audioAsset.url;
          }
          hoverEl.volume = state.volume;
          const seekAndPlayHover = () => {
            if (state.hoverPlayAssetId !== audioAsset.id) return;
            if (audioAsset.category === "music") {
              const savedPos = state.audioScrubPositions.get(audioAsset.id);
              const ratioPos = (state.audioScrubAssetId === audioAsset.id && state.audioScrubCard && Number.isFinite(hoverEl.duration))
                ? state.audioScrubPendingRatio * hoverEl.duration
                : null;
              const startAt = savedPos !== undefined ? savedPos : (ratioPos !== null ? ratioPos : 0);
              if (Number.isFinite(startAt) && startAt > 0 && Number.isFinite(hoverEl.duration)) {
                try { hoverEl.currentTime = Math.min(startAt, Math.max(0, hoverEl.duration - 0.05)); } catch (err) {}
              }
            } else {
              try { hoverEl.currentTime = 0; } catch (err) {}
            }
            hoverEl.play().catch(() => {});
          };
          if (hoverEl.readyState >= 1) seekAndPlayHover();
          else hoverEl.addEventListener("loadedmetadata", seekAndPlayHover, { once: true });
        };
        const stopHoverAudio = () => {
          if (state.hoverPlayAssetId === audioAsset.id) state.hoverPlayAssetId = null;
          try {
            state.audioHoverElement.pause();
            state.audioHoverElement.currentTime = 0;
          } catch (err) {}
          if (audioAsset.category === "music" && state.currentPlayingAsset && state.currentPlayingAsset.id === audioAsset.id) {
            stopAudioPlayback();
          }
        };
        audioScrubThumb.addEventListener("mouseenter", startHoverAudio);
        audioScrubThumb.addEventListener("mouseleave", stopHoverAudio);
      }

      if (audioScrubThumb && audioAsset && audioAsset.category === "music" && audioAsset.url) {
        const scrubCursor = audioScrubThumb.querySelector(".audio-scrub-cursor");
        let suppressNextClick = false;
        const ensureScrubSource = () => {
          const scrubAudio = state.audioScrubElement;
          state.audioScrubAssetId = audioAsset.id;
          if (state.audioScrubSourceUrl !== audioAsset.url) {
            scrubAudio.pause();
            scrubAudio.src = audioAsset.url;
            scrubAudio.preload = "metadata";
            state.audioScrubSourceUrl = audioAsset.url;
            scrubAudio.load();
          }
        };
        const updateScrubAtClientX = (clientX, applyLivePlayback = false) => {
          const rect = audioScrubThumb.getBoundingClientRect();
          if (!rect.width) return;
          const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
          state.audioScrubPendingRatio = ratio;
          state.audioScrubCard = audioScrubThumb;
          if (scrubCursor) scrubCursor.style.left = `${ratio * 100}%`;
          ensureScrubSource();

          const scrubAudio = state.audioScrubElement;
          const livePlaying = state.currentPlayingAsset && state.currentPlayingAsset.id === audioAsset.id;
          const activeDuration = livePlaying && Number.isFinite(state.audioElement.duration) && state.audioElement.duration > 0
            ? state.audioElement.duration
            : (Number.isFinite(scrubAudio.duration) && scrubAudio.duration > 0 ? scrubAudio.duration : 0);

          if (activeDuration > 0) {
            const targetTime = ratio * activeDuration;
            state.audioScrubPositions.set(audioAsset.id, targetTime);
            if (applyLivePlayback && livePlaying) {
              try { state.audioElement.currentTime = targetTime; } catch (err) {}
            } else if (Number.isFinite(scrubAudio.duration) && scrubAudio.duration > 0 && Math.abs(scrubAudio.currentTime - targetTime) > 0.04) {
              try { scrubAudio.currentTime = targetTime; } catch (err) {}
            }
          }
        };

        if (scrubCursor) {
          scrubCursor.addEventListener("mousedown", (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
            const startX = e.clientX;
            let hasDragged = false;
            state.isScrubDragging = true;
            el.draggable = false;
            updateScrubAtClientX(e.clientX, true);

            const onDragMove = (moveEvent) => {
              if (Math.abs(moveEvent.clientX - startX) > 3) {
                hasDragged = true;
                suppressNextClick = true;
              }
              updateScrubAtClientX(moveEvent.clientX, true);
            };
            const onDragEnd = () => {
              state.isScrubDragging = false;
              el.draggable = true;
              window.removeEventListener("mousemove", onDragMove);
              window.removeEventListener("mouseup", onDragEnd);
              if (hasDragged) {
                setTimeout(() => { suppressNextClick = false; }, 0);
              }
            };
            window.addEventListener("mousemove", onDragMove);
            window.addEventListener("mouseup", onDragEnd);
          });
        }

        audioScrubThumb.addEventListener("mouseenter", () => {
          state.audioScrubCard = audioScrubThumb;
          ensureScrubSource();
        });
        audioScrubThumb.addEventListener("mousemove", (e) => {
          if (state.isScrubDragging) return;
          updateScrubAtClientX(e.clientX, false);
        });
        audioScrubThumb.addEventListener("mouseleave", () => {
          if (state.isScrubDragging) return;
          if (state.audioScrubCard === audioScrubThumb) state.audioScrubCard = null;
          state.audioScrubElement.pause();
        });
        audioScrubThumb._consumeSuppressScrubClick = () => {
          if (!suppressNextClick) return false;
          suppressNextClick = false;
          return true;
        };
        audioScrubThumb._seekAtClientX = (clientX) => updateScrubAtClientX(clientX, true);
      }
      if (state.videoThumbObserver && el.classList.contains("grid-card")) state.videoThumbObserver.observe(el);
      el.addEventListener("mouseenter", () => {
        const vid = el.querySelector(".card-preview-thumb video");
        if (vid) {
          if (!vid.getAttribute("src")) {
            const deferredSrc = vid.dataset.previewSrc;
            if (!deferredSrc) return;
            vid.setAttribute("src", deferredSrc);
            vid.load();
          }
          const startPreview = () => {
            if (!el.matches(":hover")) return;
            try { vid.currentTime = 0; } catch (e) {}
            vid.play().catch(() => {});
          };
          if (vid.readyState >= 2) startPreview();
          else vid.addEventListener("loadeddata", startPreview, { once: true });
        }
      });

      el.addEventListener("mouseleave", () => {
        const vid = el.querySelector(".card-preview-thumb video");
        if (vid) {
          try {
            vid.pause();
            vid.removeAttribute("src");
            vid.load();
          } catch (e) {}
        }
      });

      el.addEventListener("dragend", async (e) => {
        el.classList.remove("dragging");
        const assetId = el.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (!asset) return;
        const isAE = PProBridge && PProBridge.hostApp === "AEFT";
        if (!isAE && asset.category !== "mogrt") return;

        // Workaround: Premiere Timeline blocks native .mogrt OS drops; AE Timeline blocks CEP virtual drops
        const outsidePanel = e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight;
        if (outsidePanel && PProBridge.isCEP) {
          showToast(`⚡ Dropping "${asset.cleanName || asset.name}" to Timeline at Playhead...`);
          const res = await PProBridge.insertToTimelineEmptyTrack(asset);
          if (res && res.success) {
            showToast(`🎬 ${res.message || "Added to Timeline!"}`);
          } else {
            showToast(`⚠️ ${res ? res.message : "Timeline insert failed"}`);
          }
        }
      });
    });

    // Quick Render dot directly on Grid Card
    document.querySelectorAll(".card-quick-render").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const asset = state.assets.find(a => a.id === btn.dataset.id);
        if (!asset) return;
        if (isMogrtPreviewRendered(asset)) {
          if (!asset.videoMidThumbUrl && asset.previewVideoUrl) {
            await renderAssetMidThumbnail(asset);
            renderAssets();
          }
          showToast("✅ Preview already rendered & ready!");
          return;
        }
        btn.classList.add("rendering");
        showToast(`🎬 Rendering preview for "${asset.cleanName || asset.name}"...`);
        const res = await PProBridge.renderMogrtPreview(asset, true);
        btn.classList.remove("rendering");
        if (res && res.success && res.previewUrl) {
          asset.previewVideoUrl = res.previewUrl;
          await renderAssetMidThumbnail(asset);
          state.mogrtMediaCache[asset.id] = { videoUrl: res.previewUrl, imgUrl: asset.previewImgUrl || null, checked: true };
          state.selectedMogrtRenderIds.delete(asset.id);
          saveCustomImportedAssets();
          showToast(`✅ ${res.message || "Preview rendered!"}`);
          renderAssets();
          updateBatchRenderButtonLabel();
        } else {
          showToast(`⚠️ ${res ? res.message : "Render failed"}`);
        }
      });
    });

    // Update global #btnLoadStatus dot color across all folders/categories
    updateGlobalRenderStatusDot();

    // MOGRT Render Selection Checkboxes
    document.querySelectorAll(".mogrt-select-cb").forEach(cb => {
      cb.addEventListener("click", (e) => {
        e.stopPropagation();
      });
      cb.addEventListener("dblclick", (e) => {
        e.stopPropagation();
      });
      cb.addEventListener("change", (e) => {
        e.stopPropagation();
        const assetId = cb.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (cb.checked) {
          state.selectedAssetIds.add(assetId);
          if (asset && asset.category === "mogrt" && !asset.isPreset && !isMogrtPreviewRendered(asset)) {
            state.selectedMogrtRenderIds.add(assetId);
          }
        } else {
          state.selectedAssetIds.delete(assetId);
          state.selectedMogrtRenderIds.delete(assetId);
        }
        updateBatchRenderButtonLabel();
      });
    });

    // Play triggers
    document.querySelectorAll(".play-trigger").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (btn._consumeSuppressScrubClick && btn._consumeSuppressScrubClick()) return;
        const assetId = btn.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (asset) {
          if (handleModifierAssetClick(e, asset)) return;
          state.lastSelectedAnchorId = asset.id;
          selectAsset(asset);
          if (btn.classList.contains("card-preview-thumb") && asset.category === "music" && asset.url && state.currentPlayingAsset && state.currentPlayingAsset.id === asset.id) {
            if (btn._seekAtClientX) btn._seekAtClientX(e.clientX);
            return;
          }
          handlePlayTrigger(asset);
        }
      });
    });

    // Direct Stop button on playing Music cards
    document.querySelectorAll(".card-stop-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        stopAudioPlayback();
      });
    });

    // Move to folder trigger
    document.querySelectorAll(".move-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const assetId = btn.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (asset) openMoveModal(asset);
      });
    });

    // Delete trigger
    document.querySelectorAll(".delete-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const assetId = btn.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (asset) openDeleteModal(asset);
      });
    });

    // Star / Favorite
    document.querySelectorAll(".star-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const assetId = btn.dataset.id;
        toggleFavorite(assetId);
      });
    });

    // Import
    document.querySelectorAll(".import-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const assetId = btn.dataset.id;
        const asset = state.assets.find(a => a.id === assetId);
        if (asset) handleImport(asset);
      });
    });
  }

  function toggleFavorite(assetId) {
    pushUndoSnapshot("Favorite toggle");
    if (state.favorites.has(assetId)) {
      state.favorites.delete(assetId);
      showToast("Removed from Favorites");
    } else {
      state.favorites.add(assetId);
      showToast("Added to Favorites ⭐");
    }
    saveFavorites();
    renderAssets();
    if (state.selectedAsset && state.selectedAsset.id === assetId) {
      selectAsset(state.selectedAsset);
    }
  }

  // Browser-native deflate-raw decompression using Compression Streams API
  async function inflateRawBrowser(uint8Arr) {
    if (typeof DecompressionStream === "undefined") return null;
    const ds = new DecompressionStream("deflate-raw");
    const writer = ds.writable.getWriter();
    writer.write(uint8Arr);
    writer.close();
    const outBuf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(outBuf);
  }

  // Parse ZIP Central Directory and extract video (.mp4/.webm) and thumbnail (.png/.jpg) from .mogrt
  async function parseMogrtZipBytes(bytes) {
    const result = { videoUrl: null, imgUrl: null };
    if (!bytes || bytes.length < 22) return result;

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const decoder = new TextDecoder("utf-8");

    // Find End of Central Directory (PK\x05\x06)
    let eocdOffset = -1;
    const minOff = Math.max(0, bytes.length - 65558);
    for (let i = bytes.length - 22; i >= minOff; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) return result;

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);

    let videoCandidate = null;
    let imgCandidate = null;
    let pos = cdOffset;

    for (let idx = 0; idx < totalEntries && pos + 46 <= bytes.length; idx++) {
      if (bytes[pos] !== 0x50 || bytes[pos + 1] !== 0x4b || bytes[pos + 2] !== 0x01 || bytes[pos + 3] !== 0x02) {
        break;
      }
      const compMethod = view.getUint16(pos + 10, true);
      const compSize = view.getUint32(pos + 20, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const localHeaderOffset = view.getUint32(pos + 42, true);
      const entryName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      const lower = entryName.toLowerCase();

      pos += 46 + nameLen + extraLen + commentLen;

      if (lower.endsWith(".mp4") || lower.endsWith(".webm") || lower.endsWith(".mov")) {
        const isPreferred = lower.includes("thumb") || lower.includes("preview");
        if (!videoCandidate || isPreferred) {
          videoCandidate = { name: entryName, lower, compMethod, compSize, localHeaderOffset };
        }
      } else if (lower.endsWith("thumb.png") || lower.endsWith("thumbnail.png") || (!imgCandidate && (lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".jpeg")))) {
        const isPreferred = lower.endsWith("thumb.png") || lower.endsWith("thumbnail.png");
        if (!imgCandidate || isPreferred) {
          imgCandidate = { name: entryName, lower, compMethod, compSize, localHeaderOffset };
        }
      }
    }

    async function extractEntry(entry, mimeType) {
      if (!entry) return null;
      const lh = entry.localHeaderOffset;
      if (lh + 30 > bytes.length) return null;
      if (bytes[lh] !== 0x50 || bytes[lh + 1] !== 0x4b || bytes[lh + 2] !== 0x03 || bytes[lh + 3] !== 0x04) return null;

      const lNameLen = view.getUint16(lh + 26, true);
      const lExtraLen = view.getUint16(lh + 28, true);
      const dataStart = lh + 30 + lNameLen + lExtraLen;
      const compSlice = bytes.subarray(dataStart, dataStart + entry.compSize);

      let rawBytes = null;
      if (entry.compMethod === 0) {
        rawBytes = compSlice;
      } else if (entry.compMethod === 8) {
        if (typeof require === "function") {
          try {
            const zlib = require("zlib");
            rawBytes = new Uint8Array(zlib.inflateRawSync(Buffer.from(compSlice)));
          } catch (e) {}
        }
        if (!rawBytes) {
          try {
            rawBytes = await inflateRawBrowser(compSlice);
          } catch (e) {}
        }
      }
      if (!rawBytes) return null;
      const blob = new Blob([rawBytes], { type: mimeType });
      return URL.createObjectURL(blob);
    }

    if (videoCandidate) {
      const mime = videoCandidate.lower.endsWith(".webm") ? "video/webm" : "video/mp4";
      result.videoUrl = await extractEntry(videoCandidate, mime);
    }
    if (imgCandidate) {
      const mime = (imgCandidate.lower.endsWith(".jpg") || imgCandidate.lower.endsWith(".jpeg")) ? "image/jpeg" : "image/png";
      result.imgUrl = await extractEntry(imgCandidate, mime);
    }
    return result;
  }

  // Extract real video/image preview from .mogrt (works in both Browser and Premiere CEP)
  async function extractMogrtMedia(asset) {
    if (!asset) return { videoUrl: null, imgUrl: null };
    if (state.mogrtMediaCache[asset.id]) {
      const cached = state.mogrtMediaCache[asset.id];
      if (cached.videoUrl && cached.videoUrl.startsWith("file:///") && typeof require === "function") {
        try {
          const fs = require("fs");
          const diskP = decodeURIComponent(cached.videoUrl.replace("file:///", ""));
          if (!fs.existsSync(diskP)) {
            asset.previewVideoUrl = null;
            delete state.mogrtMediaCache[asset.id];
          } else {
            return cached;
          }
        } catch (e) {
          return cached;
        }
      } else {
        return cached;
      }
    }

    let videoUrl = asset.previewVideoUrl || null;
    let imgUrl = asset.previewImgUrl || null;

    // 1. In CEP (Node.js): Check sidecar files and rendered preview cache
    const filePath = asset.nativePath || asset.filePath;
    if (typeof require === "function" && filePath) {
      try {
        const fs = require("fs");
        const path = require("path");
        const os = require("os");
        const dir = path.dirname(filePath);
        const base = path.basename(filePath, path.extname(filePath));

        if (!videoUrl) {
          for (const ext of [".mp4", ".webm", ".mov"]) {
            const sidecarVid = path.join(dir, base + ext);
            if (fs.existsSync(sidecarVid)) {
              videoUrl = "file:///" + sidecarVid.replace(/\\/g, "/");
              break;
            }
          }
        }
        if (!videoUrl) {
          const cacheDir = PProBridge.getPreviewCacheDir && PProBridge.getPreviewCacheDir();
        if (!cacheDir) return false;
          const cacheBase = PProBridge.getAssetPreviewCacheBase ? PProBridge.getAssetPreviewCacheBase(asset) : (asset.cleanName || asset.name || "mogrt").replace(/[^a-zA-Z0-9_-]/g, "_");
          const cachedPreview = path.join(cacheDir, cacheBase + (asset.category === "mogrt" ? "_mogrt_preview3s.mp4" : "_preview2s_vp8.webm"));
          if (fs.existsSync(cachedPreview) && fs.statSync(cachedPreview).size > 1024) {
            videoUrl = "file:///" + cachedPreview.replace(/\\/g, "/");
          }
        }
        if (!imgUrl) {
          for (const ext of [".png", ".jpg", ".jpeg", ".mogrt.png"]) {
            const sidecarImg = path.join(dir, base + ext);
            if (fs.existsSync(sidecarImg)) {
              imgUrl = "file:///" + sidecarImg.replace(/\\/g, "/");
              break;
            }
          }
        }
      } catch (e) {}
    }

    // 2. Parse .mogrt ZIP bytes (Node.js fs OR Browser File / blob URL)
    if (!videoUrl || !imgUrl) {
      try {
        let bytes = null;
        if (typeof require === "function" && filePath) {
          const fs = require("fs");
          if (fs.existsSync(filePath)) {
            bytes = new Uint8Array(fs.readFileSync(filePath));
          }
        } else if (state.fileObjMap[asset.id]) {
          bytes = new Uint8Array(await state.fileObjMap[asset.id].arrayBuffer());
        } else if (asset.url && asset.url.startsWith("blob:")) {
          const resp = await fetch(asset.url);
          bytes = new Uint8Array(await resp.arrayBuffer());
        }

        if (bytes) {
          const extracted = await parseMogrtZipBytes(bytes);
          if (!videoUrl && extracted.videoUrl) videoUrl = extracted.videoUrl;
          if (!imgUrl && extracted.imgUrl) imgUrl = extracted.imgUrl;
        }
      } catch (e) {
        console.warn("MOGRT ZIP extraction skipped:", e);
      }
    }

    const media = { videoUrl, imgUrl };
    state.mogrtMediaCache[asset.id] = media;
    return media;
  }

  function stopMogrtAnimation(isModal) {
    if (isModal) {
      if (state.modalMogrtAnimId) {
        cancelAnimationFrame(state.modalMogrtAnimId);
        state.modalMogrtAnimId = null;
      }
    } else {
      if (state.mogrtAnimId) {
        cancelAnimationFrame(state.mogrtAnimId);
        state.mogrtAnimId = null;
      }
    }
  }

  // 60FPS Dynamic Motion Graphics Engine for Canvas
  function startMogrtAnimation(canvas, asset, isModal) {
    if (!canvas) return;
    stopMogrtAnimation(isModal);
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    const startTime = Date.now();

    const nameLower = (asset.name || "").toLowerCase();
    const tagsLower = (asset.tags || []).join(" ").toLowerCase();

    let style = "generic";
    if (nameLower.includes("lower") || nameLower.includes("third") || tagsLower.includes("third")) {
      style = "lower_third";
    } else if (nameLower.includes("subscribe") || nameLower.includes("bell") || tagsLower.includes("subscribe")) {
      style = "subscribe";
    } else if (nameLower.includes("hud") || nameLower.includes("cyber") || tagsLower.includes("tech")) {
      style = "cyber_hud";
    } else if (nameLower.includes("title") || nameLower.includes("intro") || nameLower.includes("kinetic")) {
      style = "title_intro";
    } else if (asset.category === "transition") {
      style = "transition";
    } else if (asset.category === "overlay") {
      style = "overlay";
    }

    function render() {
      const elapsed = (Date.now() - startTime) / 1000;
      const loop = elapsed % 4.0; // 4 second loop

      ctx.clearRect(0, 0, width, height);

      // Background
      ctx.fillStyle = "#0d0e15";
      ctx.fillRect(0, 0, width, height);

      // Video editing grid
      ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
      ctx.lineWidth = 1;
      const step = 24;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      if (style === "lower_third") {
        renderLowerThird(ctx, width, height, loop, asset);
      } else if (style === "subscribe") {
        renderSubscribe(ctx, width, height, loop, asset);
      } else if (style === "cyber_hud") {
        renderCyberHud(ctx, width, height, loop, asset);
      } else if (style === "title_intro") {
        renderTitleIntro(ctx, width, height, loop, asset);
      } else if (style === "transition") {
        renderTransition(ctx, width, height, loop, asset);
      } else if (style === "overlay") {
        renderOverlay(ctx, width, height, loop, asset);
      } else {
        renderGenericMogrt(ctx, width, height, loop, asset);
      }

      const animId = requestAnimationFrame(render);
      if (isModal) {
        state.modalMogrtAnimId = animId;
      } else {
        state.mogrtAnimId = animId;
      }
    }

    render();
  }

  function renderLowerThird(ctx, w, h, t, asset) {
    let enterProgress = 1;
    if (t < 0.6) {
      enterProgress = Math.sin((t / 0.6) * (Math.PI / 2));
    } else if (t > 3.4) {
      enterProgress = Math.max(0, 1 - ((t - 3.4) / 0.6));
    }

    const boxW = Math.round((w * 0.78) * enterProgress);
    const boxH = Math.round(h * 0.32);
    const boxX = Math.round(w * 0.08);
    const boxY = Math.round(h * 0.52);

    if (boxW > 8) {
      ctx.save();
      ctx.fillStyle = "rgba(18, 22, 36, 0.92)";
      ctx.shadowColor = "rgba(0, 210, 211, 0.3)";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(boxX, boxY, boxW, boxH, 6);
      else ctx.rect(boxX, boxY, boxW, boxH);
      ctx.fill();

      ctx.fillStyle = "#00d2d3";
      ctx.fillRect(boxX, boxY, 5, boxH);

      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(boxX + 10, boxY, boxW - 10, boxH, 4);
      else ctx.rect(boxX + 10, boxY, boxW - 10, boxH);
      ctx.clip();

      const title = asset.cleanName || "DEMON LOWER THIRD";
      ctx.font = `bold ${Math.round(h * 0.11)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.fillStyle = "#ffffff";
      ctx.fillText(title, boxX + 18, boxY + Math.round(boxH * 0.48));

      ctx.font = `500 ${Math.round(h * 0.07)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.fillStyle = "#00d2d3";
      ctx.fillText("● PREMIERE PRO MOGRT TEMPLATE", boxX + 18, boxY + Math.round(boxH * 0.82));
      ctx.restore();
    }
  }

  function renderSubscribe(ctx, w, h, t, asset) {
    const cx = w / 2;
    const cy = h / 2;
    const isClicked = t >= 1.2 && t <= 3.6;

    const btnW = Math.min(w * 0.75, 230);
    const btnH = Math.min(h * 0.28, 44);
    const btnX = cx - btnW / 2;
    const btnY = cy - btnH / 2;

    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(btnX, btnY, btnW, btnH, 22);
    else ctx.rect(btnX, btnY, btnW, btnH);

    if (isClicked) {
      ctx.fillStyle = "#272727";
      ctx.shadowColor = "rgba(0,0,0,0.4)";
      ctx.shadowBlur = 8;
    } else {
      ctx.fillStyle = "#ff0000";
      ctx.shadowColor = "rgba(255, 0, 0, 0.4)";
      ctx.shadowBlur = 12;
    }
    ctx.fill();

    ctx.font = `bold ${Math.round(btnH * 0.38)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (isClicked) {
      const bellTilt = (t >= 1.2 && t <= 2.2) ? Math.sin((t - 1.2) * 24) * 0.22 : 0;
      ctx.fillText("✓ SUBSCRIBED", btnX + (btnW * 0.42), cy);

      ctx.save();
      ctx.translate(btnX + btnW - 32, cy);
      ctx.rotate(bellTilt);
      ctx.font = `${Math.round(btnH * 0.48)}px sans-serif`;
      ctx.fillText("🔔", 0, 0);
      ctx.restore();

      if (t >= 1.2 && t <= 2.0) {
        const burstT = (t - 1.2) / 0.8;
        const colors = ["#fffa65", "#ff4d4d", "#00d2d3", "#e056fd", "#7bed9f"];
        for (let i = 0; i < 14; i++) {
          const angle = (i / 14) * Math.PI * 2;
          const dist = burstT * (40 + (i % 3) * 12);
          const px = btnX + btnW - 32 + Math.cos(angle) * dist;
          const py = cy + Math.sin(angle) * dist;
          ctx.fillStyle = colors[i % colors.length];
          ctx.beginPath();
          ctx.arc(px, py, 2.5 * (1 - burstT), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      ctx.fillText("▶ SUBSCRIBE", cx, cy);
    }
    ctx.restore();

    if (t < 1.4) {
      let cursorProgress = Math.min(1, t / 1.1);
      let curX = w * 0.15 + (cx - w * 0.15) * cursorProgress;
      let curY = h * 0.85 + (cy - h * 0.85) * cursorProgress;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(curX, curY);
      ctx.lineTo(curX, curY + 14);
      ctx.lineTo(curX + 4, curY + 10);
      ctx.lineTo(curX + 9, curY + 16);
      ctx.lineTo(curX + 11, curY + 15);
      ctx.lineTo(curX + 6, curY + 9);
      ctx.lineTo(curX + 11, curY + 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function renderCyberHud(ctx, w, h, t, asset) {
    const cx = w / 2;
    const cy = h / 2;

    ctx.save();
    ctx.strokeStyle = "#00d2d3";
    ctx.fillStyle = "#00d2d3";

    const rot1 = t * 0.8;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot1);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12, 10, 4, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(w, h) * 0.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const rot2 = -t * 1.4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot2);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "rgba(224, 86, 253, 0.8)";
    ctx.setLineDash([8, 6, 2, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(w, h) * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.lineWidth = 1;
    ctx.strokeStyle = "#00d2d3";
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy);
    ctx.lineTo(cx + 14, cy);
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx, cy + 14);
    ctx.stroke();

    const bSize = 14;
    const pad = 12;
    ctx.beginPath();
    ctx.moveTo(pad, pad + bSize); ctx.lineTo(pad, pad); ctx.lineTo(pad + bSize, pad);
    ctx.moveTo(w - pad - bSize, pad); ctx.lineTo(w - pad, pad); ctx.lineTo(w - pad, pad + bSize);
    ctx.moveTo(pad, h - pad - bSize); ctx.lineTo(pad, h - pad); ctx.lineTo(pad + bSize, h - pad);
    ctx.moveTo(w - pad - bSize, h - pad); ctx.lineTo(w - pad, h - pad); ctx.lineTo(w - pad, h - pad - bSize);
    ctx.stroke();

    ctx.font = `600 ${Math.round(h * 0.065)}px monospace`;
    ctx.fillText(`SYS.ONLINE // 60.0 FPS`, pad + 6, pad + 18);
    ctx.fillText(`TARGET: LOCKED`, pad + 6, h - pad - 6);
    ctx.textAlign = "right";
    ctx.fillText(`AZ: ${(t * 72 % 360).toFixed(1)}°`, w - pad - 6, pad + 18);
    ctx.fillText(`HUD_MOGRT_V2`, w - pad - 6, h - pad - 6);
    ctx.restore();
  }

  function renderTitleIntro(ctx, w, h, t, asset) {
    const cx = w / 2;
    const cy = h / 2;

    let scale = 1;
    if (t < 0.8) {
      const p = t / 0.8;
      scale = 0.6 + 0.45 * Math.sin(p * (Math.PI / 2));
    } else if (t > 3.4) {
      scale = Math.max(0.6, 1 - (t - 3.4) * 0.6);
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    const glowGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, w * 0.4);
    glowGrad.addColorStop(0, "rgba(165, 94, 234, 0.25)");
    glowGrad.addColorStop(1, "transparent");
    ctx.fillStyle = glowGrad;
    ctx.fillRect(-w / 2, -h / 2, w, h);

    const title = (asset.cleanName || "KINETIC TITLE").toUpperCase();
    ctx.font = `900 ${Math.round(h * 0.14)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#a55eea";
    ctx.shadowBlur = 18;
    ctx.fillText(title, 0, -Math.round(h * 0.04));

    const lineW = Math.min(w * 0.65, 260) * Math.min(1, t / 0.7);
    const grad = ctx.createLinearGradient(-lineW / 2, 0, lineW / 2, 0);
    grad.addColorStop(0, "#a55eea");
    grad.addColorStop(0.5, "#20b8ea");
    grad.addColorStop(1, "#a55eea");
    ctx.fillStyle = grad;
    ctx.fillRect(-lineW / 2, Math.round(h * 0.1), lineW, 3);

    ctx.font = `600 ${Math.round(h * 0.065)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillStyle = "#20b8ea";
    ctx.shadowBlur = 0;
    ctx.fillText("PREMIERE PRO MOTION TITLE", 0, Math.round(h * 0.22));

    ctx.restore();
  }

  function renderTransition(ctx, w, h, t, asset) {
    const cycle = t % 2.0;
    const sweep = (cycle / 1.6);

    ctx.save();
    ctx.fillStyle = "#1e272e";
    ctx.fillRect(0, 0, w, h);

    if (sweep <= 1.2) {
      const cutX = Math.round(w * (sweep * 1.2 - 0.1));
      const cutW = Math.round(w * 0.2);

      ctx.fillStyle = "#0984e3";
      ctx.fillRect(0, 0, cutX, h);

      const streakGrad = ctx.createLinearGradient(cutX - cutW, 0, cutX + 10, 0);
      streakGrad.addColorStop(0, "transparent");
      streakGrad.addColorStop(0.7, "rgba(255, 255, 255, 0.8)");
      streakGrad.addColorStop(1, "rgba(0, 210, 211, 1)");
      ctx.fillStyle = streakGrad;
      ctx.fillRect(cutX - cutW, 0, cutW + 10, h);
    }

    ctx.font = `bold ${Math.round(h * 0.1)}px -apple-system, sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(asset.cleanName || "TRANSITION CUT", w / 2, h / 2);
    ctx.restore();
  }

  function renderOverlay(ctx, w, h, t, asset) {
    ctx.save();
    ctx.fillStyle = "#050608";
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 18; i++) {
      const px = ((i * 37 + t * 25) % w);
      const py = ((i * 53 + Math.sin(t + i) * 20) % h);
      const rad = 6 + (i % 5) * 4;
      const alpha = 0.15 + (Math.sin(t * 2 + i) + 1) * 0.15;

      const bokeh = ctx.createRadialGradient(px, py, 1, px, py, rad);
      bokeh.addColorStop(0, `rgba(255, 190, 118, ${alpha})`);
      bokeh.addColorStop(1, "transparent");
      ctx.fillStyle = bokeh;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    const leakGrad = ctx.createRadialGradient(w, 0, 10, w, 0, w * 0.7);
    const leakAlpha = 0.2 + Math.sin(t * 1.5) * 0.1;
    leakGrad.addColorStop(0, `rgba(255, 121, 63, ${leakAlpha})`);
    leakGrad.addColorStop(1, "transparent");
    ctx.fillStyle = leakGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.font = `bold ${Math.round(h * 0.09)}px -apple-system, sans-serif`;
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.textAlign = "center";
    ctx.fillText(asset.cleanName || "OVERLAY PREVIEW", w / 2, h / 2);
    ctx.restore();
  }

  function renderGenericMogrt(ctx, w, h, t, asset) {
    const cx = w / 2;
    const cy = h / 2;

    ctx.save();
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#192a56");
    grad.addColorStop(0.5, "#273c75");
    grad.addColorStop(1, "#40739e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.font = `${Math.round(h * 0.22)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🎨", cx, cy - Math.round(h * 0.16));

    ctx.font = `bold ${Math.round(h * 0.09)}px -apple-system, sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(asset.cleanName || asset.name, cx, cy + Math.round(h * 0.14));

    ctx.font = `500 ${Math.round(h * 0.06)}px -apple-system, sans-serif`;
    ctx.fillStyle = "#00d2d3";
    ctx.fillText("Essential Graphics Template", cx, cy + Math.round(h * 0.3));
    ctx.restore();
  }

  function fitPreviewVideoToOrientation(video) {
    if (!video) return;
    const applyOrientation = () => {
      if (!video.videoWidth || !video.videoHeight) return;
      const portrait = video.videoHeight > video.videoWidth;
      video.style.width = portrait ? "auto" : "100%";
      video.style.maxWidth = "100%";
      video.style.height = "100%";
      video.style.aspectRatio = portrait ? `${video.videoWidth} / ${video.videoHeight}` : "";
    };
    if (video._orientationHandler) video.removeEventListener("loadedmetadata", video._orientationHandler);
    video._orientationHandler = applyOrientation;
    video.addEventListener("loadedmetadata", applyOrientation);
    applyOrientation();
  }

  // Select Asset and update Side Preview & Inspector
  function selectAsset(asset) {
    if (!asset) return;
    state.selectedAsset = asset;

    document.querySelectorAll(".asset-row, .grid-card").forEach(el => {
      el.classList.toggle("selected", el.dataset.id === asset.id);
    });

    if (els.inspectorTitle) els.inspectorTitle.textContent = asset.name;
    if (els.inspectorCategory) {
      els.inspectorCategory.textContent = asset.category.toUpperCase();
      els.inspectorCategory.className = `cat-pill ${asset.category}`;
    }
    if (els.inspectorExt) els.inspectorExt.textContent = asset.extension;
    if (els.inspectorDuration) els.inspectorDuration.textContent = asset.duration || "0:02";
    if (els.inspectorTime) els.inspectorTime.textContent = `0:00 / ${asset.duration || "0:02"}`;

    const isFav = state.favorites.has(asset.id);
    if (els.inspectorStarBtn) {
      els.inspectorStarBtn.textContent = isFav ? "★" : "☆";
      els.inspectorStarBtn.classList.toggle("active", isFav);
    }

    if (els.inspectorTags) {
      const tags = asset.tags && asset.tags.length ? asset.tags : [asset.category];
      els.inspectorTags.innerHTML = tags.map(t => `<span class="tag-pill">${t}</span>`).join("");
    }

    // Subfolder Selector in Inspector
    if (els.inspectorFolderSelect) {
      const folders = (asset.category !== "favorite" && state.customFolders[asset.category]) ? state.customFolders[asset.category] : [];
      let optHtml = `<option value="">📁 General (Root)</option>`;
      folders.forEach(f => {
        const isSel = asset.subfolder === f ? "selected" : "";
        optHtml += `<option value="${f}" ${isSel}>📁 ${f}</option>`;
      });
      els.inspectorFolderSelect.innerHTML = optHtml;
    }

    stopMogrtAnimation(false);

    const isAudio = asset.category === "sfx" || asset.category === "music";
    const isMogrt = asset.category === "mogrt";
    const isVideo = asset.category === "transition" || asset.category === "overlay";

    if (els.inspectorTimelineBtn) {
      els.inspectorTimelineBtn.style.display = isMogrt ? "flex" : "none";
    }
    if (els.inspectorRenderPreviewBtn) {
      els.inspectorRenderPreviewBtn.style.display = (isMogrt && !asset.isPreset) ? "flex" : "none";
    }

    if (els.sidePreviewVideo) {
      els.sidePreviewVideo.style.display = "none";
      try { els.sidePreviewVideo.pause(); } catch (e) {}
    }
    if (els.sidePreviewImg) els.sidePreviewImg.style.display = "none";
    if (els.sideMogrtBox) els.sideMogrtBox.style.display = "none";
    if (els.sideWaveformBox) els.sideWaveformBox.style.display = "none";
    if (els.sidePreviewPlaceholder) els.sidePreviewPlaceholder.style.display = "none";
    if (els.sideMogrtEmptyBox) els.sideMogrtEmptyBox.style.display = "none";

    if (isAudio) {
      if (els.sideWaveformBox) {
        els.sideWaveformBox.style.display = "flex";
        drawWaveform(state.currentPlayingAsset && state.currentPlayingAsset.id === asset.id);
      }
    } else if (isMogrt) {
      if (asset.isPreset) {
        if (els.sideMogrtBox && els.mogrtCanvas) {
          els.sideMogrtBox.style.display = "block";
          startMogrtAnimation(els.mogrtCanvas, asset, false);
        }
      } else {
        extractMogrtMedia(asset).then((media) => {
          if (!state.selectedAsset || state.selectedAsset.id !== asset.id) return;
          if (media.videoUrl && els.sidePreviewVideo) {
            els.sidePreviewVideo.src = media.videoUrl;
            fitPreviewVideoToOrientation(els.sidePreviewVideo);
            els.sidePreviewVideo.style.display = "block";
            els.sidePreviewVideo.play().catch(() => {});
            if (els.inspectorRenderPreviewBtn) els.inspectorRenderPreviewBtn.style.display = "none";
          } else if (media.imgUrl && els.sidePreviewImg) {
            els.sidePreviewImg.src = media.imgUrl;
            els.sidePreviewImg.style.display = "block";
          } else if (els.sideMogrtEmptyBox) {
            els.sideMogrtEmptyBox.style.display = "flex";
          }
        });
      }
    } else if (isVideo) {
      if (asset.url && (/\.(mp4|webm|mov)$/i.test(asset.url) || asset.url.startsWith("blob:"))) {
        if (els.sidePreviewVideo) {
          els.sidePreviewVideo.src = asset.url;
          fitPreviewVideoToOrientation(els.sidePreviewVideo);
          els.sidePreviewVideo.style.display = "block";
          els.sidePreviewVideo.play().catch(() => {});
        }
      } else if (els.sideMogrtBox && els.mogrtCanvas) {
        els.sideMogrtBox.style.display = "block";
        startMogrtAnimation(els.mogrtCanvas, asset, false);
      }
    }

    const isPlaying = state.currentPlayingAsset && state.currentPlayingAsset.id === asset.id;
    if (els.inspectorPlayBtn) els.inspectorPlayBtn.textContent = isPlaying ? "⏸" : "▶";
    if (els.sideWaveformPlay) els.sideWaveformPlay.textContent = isPlaying ? "⏸" : "▶";
  }

  // Draw Audio Waveform on Canvas
  function drawWaveform(isPlaying) {
    const canvas = els.waveformCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;

    if (state.waveformAnimId) {
      cancelAnimationFrame(state.waveformAnimId);
      state.waveformAnimId = null;
    }

    const numBars = 36;
    const barWidth = 4;
    const gap = (width - (numBars * barWidth)) / (numBars - 1);

    function render(frame) {
      ctx.clearRect(0, 0, width, height);

      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, "#1473e6");
      grad.addColorStop(0.5, "#20b8ea");
      grad.addColorStop(1, "#a55eea");
      ctx.fillStyle = grad;

      for (let i = 0; i < numBars; i++) {
        let factor = Math.sin((i / numBars) * Math.PI);
        let h = (factor * 42) + 10;

        if (isPlaying) {
          const wave = Math.sin((frame * 0.18) + (i * 0.45)) * 20;
          h = Math.max(8, Math.min(height - 12, h + wave));
        }

        const x = i * (barWidth + gap);
        const y = (height - h) / 2;

        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(x, y, barWidth, h, 2);
        } else {
          ctx.rect(x, y, barWidth, h);
        }
        ctx.fill();
      }

      if (isPlaying) {
        state.waveformAnimId = requestAnimationFrame(() => render(frame + 1));
      }
    }

    render(0);
  }

  // Handle Playback
  function handlePlayTrigger(asset) {
    if (asset.category === "transition" || asset.category === "overlay" || asset.category === "mogrt") {
      // Disabled popup modal on single click; double-click inserts directly to timeline
      // openVideoModal(asset);
      return;
    }

    if (state.currentPlayingAsset && state.currentPlayingAsset.id === asset.id) {
      stopAudioPlayback();
      return;
    }

    playAudioAsset(asset);
  }

  function playAudioAsset(asset) {
    if (state.audioHoverElement) {
      state.hoverPlayAssetId = null;
      try { state.audioHoverElement.pause(); } catch (e) {}
    }
    const isMusic = asset.category === "music";
    const savedScrubPosition = isMusic ? state.audioScrubPositions.get(asset.id) : undefined;
    const activeScrubRatio = isMusic && state.audioScrubAssetId === asset.id && state.audioScrubCard
      ? state.audioScrubPendingRatio
      : null;
    const hasScrubPosition = isMusic && (savedScrubPosition !== undefined || activeScrubRatio !== null);
    stopAudioPlayback();
    state.currentPlayingAsset = asset;
    state.lastPlayedAudioAsset = asset;

    els.playerCatBadge.textContent = asset.category.toUpperCase();
    els.playerCatBadge.className = `cat-pill ${asset.category}`;
    els.playerTrackTitle.textContent = asset.name;
    els.playerPlayBtn.textContent = "⏸";

    if (els.inspectorPlayBtn) els.inspectorPlayBtn.textContent = "⏸";
    if (els.sideWaveformPlay) els.sideWaveformPlay.textContent = "⏸";
    drawWaveform(true);

    if (asset.url && (asset.url.startsWith("blob:") || asset.url.startsWith("file:") || asset.url.startsWith("http"))) {
      state.audioElement.src = asset.url;
      state.audioElement.volume = state.volume;
      const startPlayback = () => state.audioElement.play().catch(err => {
        console.warn("HTML5 audio playback error, simulating progress:", err);
        simulateAudioProgress(asset);
      });
      if (hasScrubPosition) {
        const seekThenPlay = () => {
          try {
            const maxStart = Number.isFinite(state.audioElement.duration) ? Math.max(0, state.audioElement.duration - 0.05) : savedScrubPosition;
            const desiredStart = savedScrubPosition !== undefined
              ? savedScrubPosition
              : (Number.isFinite(state.audioElement.duration) ? activeScrubRatio * state.audioElement.duration : 0);
            state.audioElement.currentTime = Math.min(desiredStart || 0, Number.isFinite(maxStart) ? maxStart : (desiredStart || 0));
          } catch (e) {}
          startPlayback();
        };
        if (state.audioElement.readyState >= 1) seekThenPlay();
        else state.audioElement.addEventListener("loadedmetadata", seekThenPlay, { once: true });
      } else {
        startPlayback();
      }
    } else if (asset.isPreset && asset.synthType) {
      playSyntheticSFX(asset.synthType);
    } else {
      simulateAudioProgress(asset);
    }

    renderAssets();
  }

  function toggleAudioPlayback() {
    if (state.currentPlayingAsset && els.playerPlayBtn.textContent === "⏸") {
      stopAudioPlayback();
      return;
    }

    const targetAudio =
      (state.selectedAsset && (state.selectedAsset.category === "music" || state.selectedAsset.category === "sfx") ? state.selectedAsset : null) ||
      state.currentPlayingAsset ||
      state.lastPlayedAudioAsset ||
      state.assets.find(a => a.category === "music" || a.category === "sfx");

    if (targetAudio) playAudioAsset(targetAudio);
  }

  function stopAudioPlayback() {
    if (state.currentPlayingAsset && state.currentPlayingAsset.category === "music") {
      if (state.audioElement.ended) {
        state.audioScrubPositions.delete(state.currentPlayingAsset.id);
      } else if (Number.isFinite(state.audioElement.currentTime) && state.audioElement.currentTime > 0) {
        state.audioScrubPositions.set(state.currentPlayingAsset.id, state.audioElement.currentTime);
      }
    }
    if (state.activeSyntheticSource) {
      try { state.activeSyntheticSource.stop(); } catch (e) {}
      state.activeSyntheticSource = null;
    }
    if (state.audioContext) {
      try { state.audioContext.close(); } catch (e) {}
      state.audioContext = null;
    }
    state.audioElement.pause();
    state.audioElement.currentTime = 0;
    state.audioElement.removeAttribute("src");
    try { state.audioElement.load(); } catch (e) {}
    state.currentPlayingAsset = null;
    els.playerPlayBtn.textContent = "▶";
    els.playerProgressFill.style.width = "0%";
    els.playerTime.textContent = "0:00 / 0:00";
    if (els.inspectorPlayBtn) els.inspectorPlayBtn.textContent = "▶";
    if (els.sideWaveformPlay) els.sideWaveformPlay.textContent = "▶";
    if (els.inspectorProgressFill) els.inspectorProgressFill.style.width = "0%";
    drawWaveform(false);
    renderAssets();
  }

  function simulateAudioProgress(asset) {
    let current = 0;
    const total = 2.5;
    const interval = setInterval(() => {
      if (!state.currentPlayingAsset || state.currentPlayingAsset.id !== asset.id) {
        clearInterval(interval);
        return;
      }
      current += 0.1;
      const pct = Math.min((current / total) * 100, 100);
      els.playerProgressFill.style.width = `${pct}%`;
      if (els.inspectorProgressFill) els.inspectorProgressFill.style.width = `${pct}%`;
      const timeStr = `${formatTime(current)} / ${formatTime(total)}`;
      els.playerTime.textContent = timeStr;
      if (els.inspectorTime) els.inspectorTime.textContent = timeStr;
      if (current >= total) {
        clearInterval(interval);
        stopAudioPlayback();
      }
    }, 100);
  }

  // Web Audio Synthesizer
  function playSyntheticSFX(type) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!state.audioContext) state.audioContext = new AudioCtx();
      const ctx = state.audioContext;
      if (ctx.state === "suspended") ctx.resume();

      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(state.volume, now);
      masterGain.connect(ctx.destination);

      if (type === "whoosh") {
        const bufferSize = ctx.sampleRate * 0.8;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 3.0;
        filter.frequency.setValueAtTime(200, now);
        filter.frequency.exponentialRampToValueAtTime(1400, now + 0.35);
        filter.frequency.exponentialRampToValueAtTime(150, now + 0.75);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.8, now + 0.35);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.75);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        noise.start(now);
        noise.stop(now + 0.8);
        state.activeSyntheticSource = noise;
        animateAudioDuration(0.8);
      } else if (type === "pop") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.12);
        gain.gain.setValueAtTime(0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.15);
        animateAudioDuration(0.15);
      } else if (type === "ding") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(1200, now);
        osc.frequency.setValueAtTime(1200, now + 0.05);
        gain.gain.setValueAtTime(0.8, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 1.2);
        animateAudioDuration(1.2);
      } else if (type === "impact") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 1.5);
        gain.gain.setValueAtTime(1.0, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 1.5);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 1.5);
        animateAudioDuration(1.5);
      } else if (type === "glitch") {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.setValueAtTime(950, now + 0.05);
        osc.frequency.setValueAtTime(150, now + 0.1);
        osc.frequency.setValueAtTime(600, now + 0.15);
        gain.gain.setValueAtTime(0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.25);
        animateAudioDuration(0.25);
      } else {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(type === "riser" ? 100 : 440, now);
        if (type === "riser") osc.frequency.exponentialRampToValueAtTime(1200, now + 2.5);
        gain.gain.setValueAtTime(0.6, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 2.5);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(now);
        osc.stop(now + 2.5);
        animateAudioDuration(2.5);
      }
    } catch (e) {
      console.warn("WebAudio synthesis error:", e);
    }
  }

  function animateAudioDuration(dur) {
    let start = Date.now();
    const interval = setInterval(() => {
      const elapsed = (Date.now() - start) / 1000;
      const pct = Math.min((elapsed / dur) * 100, 100);
      els.playerProgressFill.style.width = `${pct}%`;
      if (els.inspectorProgressFill) els.inspectorProgressFill.style.width = `${pct}%`;
      const timeStr = `${formatTime(elapsed)} / ${formatTime(dur)}`;
      els.playerTime.textContent = timeStr;
      if (els.inspectorTime) els.inspectorTime.textContent = timeStr;
      if (elapsed >= dur) {
        clearInterval(interval);
        stopAudioPlayback();
      }
    }, 50);
  }

  // Video Modal
  // Video & MOGRT Modal
  function openVideoModal(asset) {
    activeModalAsset = asset;
    els.modalTitle.textContent = asset.name;
    els.previewModal.classList.add("show");

    stopMogrtAnimation(true);
    if (els.previewVideo) {
      els.previewVideo.style.display = "none";
      try { els.previewVideo.pause(); } catch (e) {}
    }
    if (els.modalPreviewImg) els.modalPreviewImg.style.display = "none";
    if (els.modalMogrtCanvas) els.modalMogrtCanvas.style.display = "none";

    if (asset.category === "mogrt") {
      if (asset.isPreset && els.modalMogrtCanvas) {
        els.modalMogrtCanvas.style.display = "block";
        startMogrtAnimation(els.modalMogrtCanvas, asset, true);
      } else {
        extractMogrtMedia(asset).then((media) => {
          if (!activeModalAsset || activeModalAsset.id !== asset.id) return;
          if (media.videoUrl && els.previewVideo) {
            els.previewVideo.src = media.videoUrl;
            fitPreviewVideoToOrientation(els.previewVideo);
            els.previewVideo.style.display = "block";
            els.previewVideo.play().catch(() => {});
          } else if (media.imgUrl && els.modalPreviewImg) {
            els.modalPreviewImg.src = media.imgUrl;
            els.modalPreviewImg.style.display = "block";
          } else {
            showToast("Is .mogrt me embedded video/thumb nahi hai — Premiere me 'Render Real Preview' use karein!");
          }
        });
      }
    } else if (asset.previewVideoUrl || (asset.url && (/\.(mp4|webm|mov)$/i.test(asset.url) || asset.url.startsWith("blob:")))) {
      isMogrtPreviewRendered(asset);
      const vidSrc = asset.previewVideoUrl || asset.url;
      if (els.previewVideo && vidSrc) {
        els.previewVideo.src = vidSrc;
        fitPreviewVideoToOrientation(els.previewVideo);
        els.previewVideo.style.display = "block";
        els.previewVideo.play().catch(() => {});
      }
    } else if (els.modalMogrtCanvas) {
      els.modalMogrtCanvas.style.display = "block";
      startMogrtAnimation(els.modalMogrtCanvas, asset, true);
    }
  }

  function closeVideoModal() {
    els.previewModal.classList.remove("show");
    if (els.previewVideo) {
      try { els.previewVideo.pause(); } catch (e) {}
    }
    stopMogrtAnimation(true);
    activeModalAsset = null;
  }

  // Handle Import to Premiere Pro Project Bin
  async function handleImport(asset) {
    try {
      showToast(`Importing ${asset.name}...`);
      const result = await PProBridge.importToPremiere(asset);
      showToast(`✅ ${result.message || "Imported successfully!"}`);
      if (els.previewModal.classList.contains("show")) {
        closeVideoModal();
      }
    } catch (err) {
      console.error(err);
      showToast(`❌ Error: ${err.message || "Could not import"}`);
    }
  }

  // Utilities
  let toastHideTimer = null;
  function showToast(msg) {
    els.toastNotice.textContent = msg;
    els.toastNotice.classList.add("show");
    if (toastHideTimer) clearTimeout(toastHideTimer);
    toastHideTimer = setTimeout(() => {
      els.toastNotice.classList.remove("show");
      toastHideTimer = null;
    }, 1200);
  }

  function showHelpInfo() {
    const helpModal = document.getElementById("helpModal");
    if (!helpModal) return;
    helpModal.classList.add("show");
    const closeBtn = document.getElementById("btnCloseHelpModal");
    if (closeBtn && !closeBtn._boundHelpClose) {
      closeBtn._boundHelpClose = true;
      closeBtn.addEventListener("click", () => helpModal.classList.remove("show"));
      helpModal.addEventListener("click", (e) => {
        if (e.target === helpModal) helpModal.classList.remove("show");
      });
    }
  }

  function getCategoryIcon(cat) {
    switch (cat) {
      case "sfx": return "🔊";
      case "transition": return "🎬";
      case "mogrt": return "🎨";
      case "music": return "🎵";
      case "overlay": return "🎞️";
      default: return "📄";
    }
  }

  function formatTime(seconds) {
    const s = Math.floor(seconds || 0);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? "0" : ""}${rem}`;
  }

  function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  // Auto-recheck MOGRT preview files on disk when panel regains focus
  window.addEventListener("focus", () => {
    if (state.activeCategory === "mogrt" && !state.isBatchRendering) {
      renderAssets();
      updateBatchRenderButtonLabel();
      if (state.selectedAsset && state.selectedAsset.category === "mogrt") {
        selectAsset(state.selectedAsset);
      }
    }
  });

  // Run
  init();
})();








