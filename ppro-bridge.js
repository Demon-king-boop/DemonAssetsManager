/**
 * Demon Assets Manager Bridge
 * Dual Support: Works in Adobe CEP (Premiere Pro Extensions) & Adobe UXP.
 */

const PProBridge = {
  isUXP: false,
  isCEP: false,
  hostApp: "PPRO",
  fs: null,

  init() {
    // Check CEP
    if (typeof window !== "undefined" && window.__adobe_cep__) {
      this.isCEP = true;
      try {
        const hostEnv = typeof window.__adobe_cep__.getHostEnvironment === "function"
          ? JSON.parse(window.__adobe_cep__.getHostEnvironment() || "{}")
          : {};
        if (hostEnv && hostEnv.appId) this.hostApp = hostEnv.appId;
      } catch (e) {}
      console.log(`[PProBridge] CEP environment detected (${this.hostApp}).`);
      try {
        if (typeof window.__adobe_cep__.registerKeyEventsInterest === "function") {
          window.__adobe_cep__.registerKeyEventsInterest(JSON.stringify([
            { keyCode: 27 },                // Escape
            { keyCode: 46 },                // Delete
            { keyCode: 13 },                // Enter
            { keyCode: 32 },                // Space
            { keyCode: 65, ctrlKey: true },                  // Ctrl + A
            { keyCode: 65, metaKey: true },                  // Cmd + A
            { keyCode: 90, ctrlKey: true },                  // Ctrl + Z (Undo)
            { keyCode: 90, ctrlKey: true, shiftKey: true },  // Ctrl + Shift + Z (Redo)
            { keyCode: 89, ctrlKey: true },                  // Ctrl + Y (Redo)
            { keyCode: 90, metaKey: true },                  // Cmd + Z (Undo)
            { keyCode: 90, metaKey: true, shiftKey: true },  // Cmd + Shift + Z (Redo)
            { keyCode: 89, metaKey: true },                  // Cmd + Y (Redo)
            { keyCode: 70, ctrlKey: true },                  // Ctrl + F (Search)
            { keyCode: 70, metaKey: true },                  // Cmd + F (Search)
            { keyCode: 70 },                                 // F (Favorite)
            { keyCode: 191 },                                // / (Search)
            { keyCode: 37 },                                 // ArrowLeft
            { keyCode: 38 },                                 // ArrowUp
            { keyCode: 39 },                                 // ArrowRight
            { keyCode: 40 },                                 // ArrowDown
            { keyCode: 49 }, { keyCode: 50 }, { keyCode: 51 }, { keyCode: 52 }, // 1-4
            { keyCode: 53 }, { keyCode: 54 }, { keyCode: 55 }, { keyCode: 56 }, // 5-8
            { keyCode: 113 },                                // F2 (Rename)
            { keyCode: 116 }                                 // F5 (Refresh extension)
          ]));
        }
      } catch (e) {
        console.warn("[PProBridge] registerKeyEventsInterest failed:", e);
      }
    }

    // Check UXP
    try {
      if (typeof require !== "undefined") {
        const uxp = require("uxp");
        if (uxp && uxp.storage && uxp.storage.localFileSystem) {
          this.fs = uxp.storage.localFileSystem;
          this.isUXP = true;
          console.log("[PProBridge] UXP environment detected.");
        }
      }
    } catch (e) {
      // Not UXP
    }

    if (!this.isCEP && !this.isUXP) {
      console.log("[PProBridge] Running in standalone web preview mode.");
    }
  },

  /** Verify that this panel can execute code in Premiere's host context. */
  checkPremiereConnection() {
    if (!this.isCEP || !window.__adobe_cep__) {
      return Promise.resolve({ connected: false, environment: this.isUXP ? "UXP" : "browser" });
    }
    return new Promise((resolve) => {
      let settled = false;
      const finish = (result) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };
      const timeout = setTimeout(() => finish({ connected: false, environment: "CEP", error: "Premiere host did not respond" }), 3000);
      try {
        const isAE = this.hostApp === "AEFT";
        const hostName = isAE ? "After Effects" : "Premiere Pro";
        const pingScript = isAE
          ? '"HOST_OK|" + (app.version ? app.version : "unknown") + "|" + (app.project ? "1" : "0")'
          : '"HOST_OK|" + (app.version ? app.version : "unknown") + "|" + (app.project ? "1" : "0")';
        window.__adobe_cep__.evalScript(
          pingScript,
          (raw) => {
            clearTimeout(timeout);
            const match = typeof raw === "string" && raw.match(/^HOST_OK\|([^|]+)\|([01])$/);
            if (match) finish({ connected: true, environment: "CEP", host: hostName, version: match[1], projectOpen: match[2] === "1" });
            else finish({ connected: false, environment: "CEP", error: String(raw || `${hostName} did not return a response`) });
          }
        );
      } catch (e) {
        clearTimeout(timeout);
        finish({ connected: false, environment: "CEP", error: e.message || String(e) });
      }
    });
  },

  /**
   * Prompts user to select ONE or MULTIPLE folders from their hard drive
   */
  async selectFolders() {
    if (this.isCEP) {
      // CEP showOpenDialogEx(allowMultipleSelection=true, chooseDirectory=true) supports Ctrl/Shift multi-folder selection natively
      try {
        if (window.cep && window.cep.fs && window.cep.fs.showOpenDialogEx) {
          const res = window.cep.fs.showOpenDialogEx(true, true, "Select Assets Folder(s)", "", []);
          if (res && res.err === 0 && Array.isArray(res.data) && res.data.length > 0) {
            return res.data.filter(Boolean).map(p => ({
              name: p.split(/[\\/]/).pop(),
              fullPath: p,
              isCEP: true
            }));
          }
          if (res && res.err === 0) return []; // User cancelled
        }
      } catch (ex) {
        console.warn("[PProBridge] showOpenDialogEx multi-folder error:", ex);
      }
      try {
        if (window.__adobe_cep__ && window.__adobe_cep__.showOpenDialog) {
          const res = window.__adobe_cep__.showOpenDialog(true, true, "Select Assets Folder(s)", "", []);
          let paths = [];
          if (typeof res === "string") {
            try {
              const parsed = JSON.parse(res);
              if (Array.isArray(parsed)) paths = parsed;
              else if (parsed && Array.isArray(parsed.data)) paths = parsed.data;
            } catch (e) {
              if (res.trim()) paths = [res.trim()];
            }
          } else if (Array.isArray(res)) {
            paths = res;
          }
          return paths.filter(Boolean).map(p => ({
            name: p.split(/[\\/]/).pop(),
            fullPath: p,
            isCEP: true
          }));
        }
      } catch (e) {
        console.warn("[PProBridge] __adobe_cep__.showOpenDialog multi-folder error:", e);
      }
    }
    const single = await this.selectFolder();
    return single ? [single] : [];
  },

  /**
   * Prompts user to select a folder from their hard drive
   */
  async selectFolder() {
    // 1. CEP Dialog (use modern Windows File Explorer on win32 instead of legacy Browse For Folder)
    if (this.isCEP) {
      if (typeof require === "function" && process.platform === "win32") {
        try {
          const { execFile } = require("child_process");
          const psScript = `
            Add-Type -AssemblyName System.Windows.Forms
            $dlg = New-Object System.Windows.Forms.OpenFileDialog
            $dlg.Title = 'Select Folder'
            $dlg.Filter = 'Folders|*.none'
            $dlg.ValidateNames = $false
            $dlg.CheckFileExists = $false
            $dlg.CheckPathExists = $true
            $dlg.FileName = 'Select Folder'
            if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
              [System.IO.Path]::GetDirectoryName($dlg.FileName)
            }
          `.trim();
          const folderPath = await new Promise((resolve) => {
            execFile(
              "powershell.exe",
              ["-NoProfile", "-STA", "-Command", psScript],
              { windowsHide: true },
              (err, stdout) => {
                const out = (stdout || "").trim();
                resolve(!err && out ? out : null);
              }
            );
          });
          if (folderPath) {
            return { name: folderPath.split(/[\\/]/).pop(), fullPath: folderPath, isCEP: true };
          }
          return null;
        } catch (psErr) {
          console.warn("[PProBridge] Modern folder dialog fallback:", psErr);
        }
      }

      try {
        const res = window.__adobe_cep__.showOpenDialog(false, true, "Select Assets Folder", "", []);
        let folderPath = null;
        if (typeof res === "string") {
          try {
            const parsed = JSON.parse(res);
            if (Array.isArray(parsed) && parsed.length > 0) folderPath = parsed[0];
            else if (parsed.data && parsed.data.length > 0) folderPath = parsed.data[0];
          } catch (e) {
            folderPath = res;
          }
        } else if (Array.isArray(res) && res.length > 0) {
          folderPath = res[0];
        } else if (res && res.data && res.data.length > 0) {
          folderPath = res.data[0];
        }

        if (folderPath) {
          return { name: folderPath.split(/[\\/]/).pop(), fullPath: folderPath, isCEP: true };
        }
        return null;
      } catch (err) {
        console.error("[PProBridge] CEP folder select error:", err);
      }
    }

    // 2. UXP Dialog
    if (this.isUXP && this.fs) {
      try {
        const folder = await this.fs.getFolder();
        if (!folder) return null;
        return folder;
      } catch (err) {
        console.error("[PProBridge] UXP folder select error:", err);
        throw err;
      }
    }

    return null;
  },

  /**
   * Scans a folder recursively for media assets
   */
  async scanFolderForAssets(folderObj) {
    if (!folderObj) return [];

    const discovered = [];
    const audioExts = [".wav", ".mp3", ".ogg", ".aac", ".aif", ".aiff", ".m4a"];
    const videoExts = [".mp4", ".mov", ".webm", ".avi", ".mkv"];
    const graphicExts = [".png", ".jpg", ".jpeg", ".gif", ".mogrt", ".prproj"];

    // 1. Scan via Node.js fs (in CEP)
    if (folderObj.isCEP && typeof require !== "undefined") {
      try {
        const fs = require("fs");
        const path = require("path");

        function walkNode(dirPath, parentCategory = "") {
          const items = fs.readdirSync(dirPath, { withFileTypes: true });
          for (const item of items) {
            const full = path.join(dirPath, item.name);
            const lowerName = item.name.toLowerCase();

            if (item.isDirectory()) {
              let catHint = parentCategory;
              if (lowerName.includes("sfx") || lowerName.includes("sound")) catHint = "sfx";
              else if (lowerName.includes("transition")) catHint = "transition";
              else if (lowerName.includes("mogrt") || lowerName.includes("template")) catHint = "mogrt";
              else if (lowerName.includes("music") || lowerName.includes("bgm")) catHint = "music";
              else if (lowerName.includes("overlay") || lowerName.includes("vfx")) catHint = "overlay";
              walkNode(full, catHint);
            } else if (item.isFile()) {
              const ext = path.extname(lowerName);
              let category = parentCategory || "sfx";

              if (ext === ".mogrt" || lowerName.includes("mogrt")) {
                category = "mogrt";
              } else if (audioExts.includes(ext)) {
                category = (lowerName.includes("music") || lowerName.includes("bgm")) ? "music" : "sfx";
              } else if (videoExts.includes(ext) || graphicExts.includes(ext)) {
                category = lowerName.includes("transition") ? "transition" : "overlay";
              } else {
                continue;
              }

              const cleanName = path.basename(item.name, ext).replace(/[-_]/g, " ");
              const tags = PProBridge.extractTags(cleanName, category);

              discovered.push({
                id: "asset_" + Math.random().toString(36).substring(2, 9),
                name: item.name,
                cleanName: cleanName,
                category: category,
                extension: ext.replace(".", "").toUpperCase(),
                nativePath: full,
                tags: tags,
                subfolder: path.basename(dirPath),
                isFavorite: false
              });
            }
          }
        }

        walkNode(folderObj.fullPath);
        return discovered;
      } catch (err) {
        console.error("[PProBridge] Node.js folder scan error:", err);
      }
    }

    // 2. Scan via UXP Storage API
    if (folderObj.getEntries) {
      async function walkUXP(folder, parentCategoryHint = "") {
        const entries = await folder.getEntries();
        for (const entry of entries) {
          const lowerName = entry.name.toLowerCase();
          if (entry.isFolder) {
            let categoryHint = parentCategoryHint;
            if (lowerName.includes("sfx") || lowerName.includes("sound")) categoryHint = "sfx";
            else if (lowerName.includes("transition")) categoryHint = "transition";
            else if (lowerName.includes("mogrt") || lowerName.includes("template")) categoryHint = "mogrt";
            else if (lowerName.includes("music") || lowerName.includes("bgm")) categoryHint = "music";
            else if (lowerName.includes("overlay") || lowerName.includes("vfx")) categoryHint = "overlay";
            await walkUXP(entry, categoryHint);
          } else if (entry.isFile) {
            const dotIndex = lowerName.lastIndexOf(".");
            if (dotIndex === -1) continue;
            const ext = lowerName.substring(dotIndex);
            let category = parentCategoryHint || "sfx";

            if (ext === ".mogrt" || lowerName.includes("mogrt")) {
              category = "mogrt";
            } else if (audioExts.includes(ext)) {
              category = (lowerName.includes("music") || lowerName.includes("bgm")) ? "music" : "sfx";
            } else if (videoExts.includes(ext) || graphicExts.includes(ext)) {
              category = lowerName.includes("transition") ? "transition" : "overlay";
            } else {
              continue;
            }

            const cleanName = entry.name.substring(0, dotIndex).replace(/[-_]/g, " ");
            discovered.push({
              id: "asset_" + Math.random().toString(36).substring(2, 9),
              name: entry.name,
              cleanName: cleanName,
              category: category,
              extension: ext.replace(".", "").toUpperCase(),
              nativePath: entry.nativePath || "",
              fileEntry: entry,
              tags: PProBridge.extractTags(cleanName, category),
              subfolder: folder.name,
              isFavorite: false
            });
          }
        }
      }

      await walkUXP(folderObj);
    }

    return discovered;
  },

  extractTags(name, category) {
    const lower = name.toLowerCase();
    const commonTags = [
      "whoosh", "impact", "riser", "glitch", "pop", "click", "punch", "swoosh",
      "bass", "ding", "bell", "explosion", "magic", "cyber", "laser",
      "zoom", "whip", "pan", "slide", "spin", "shake",
      "lofi", "cinematic", "upbeat", "dramatic", "ambient", "acoustic",
      "film grain", "light leak", "dust", "particles", "vhs", "retro",
      "lower third", "title", "callout", "subscribe"
    ];

    const matched = commonTags.filter(t => lower.includes(t));
    if (matched.length === 0) matched.push(category.toUpperCase());
    return matched;
  },

  /**
   * Imports asset into Premiere Pro Bin (supports both CEP & UXP)
   */
  async importToPremiere(asset) {
    console.log("[PProBridge] Importing asset to Premiere Pro:", asset.name);
    const filePath = (asset.filePath || asset.nativePath || asset.name).replace(/\\/g, "\\\\");
    const categoryName = asset.category.toUpperCase();
    const subfolderName = (asset.subfolder && asset.subfolder !== "All" && asset.subfolder !== "General") ? asset.subfolder : "";

    if (this.hostApp === "AEFT" && this.isCEP && window.__adobe_cep__) {
      const aeImportScript = `
        (function() {
          if (!app.project) return JSON.stringify({ success: false, message: "No active project open in After Effects." });
          var f = new File("${filePath}");
          if (!f.exists) return JSON.stringify({ success: false, message: "File disk par nahi mili." });
          function getOrCreateFolder(parentFolder, name) {
            for (var i = 1; i <= app.project.numItems; i++) {
              var it = app.project.item(i);
              if (it instanceof FolderItem && it.name === name && it.parentFolder === parentFolder) return it;
            }
            var nf = app.project.items.addFolder(name);
            nf.parentFolder = parentFolder;
            return nf;
          }
          var rootFolder = getOrCreateFolder(app.project.rootFolder, "Demon Assets Manager");
          var catFolder = getOrCreateFolder(rootFolder, "${categoryName}");
          var finalFolder = catFolder;
          var subName = "${subfolderName}";
          if (subName) {
            var parts = subName.split(" / ");
            for (var p = 0; p < parts.length; p++) {
              if (parts[p]) finalFolder = getOrCreateFolder(finalFolder, parts[p]);
            }
          }
          var io = new ImportOptions(f);
          var importedItem = app.project.importFile(io);
          importedItem.parentFolder = finalFolder;
          return JSON.stringify({ success: true, message: "Imported into " + finalFolder.name + " folder!" });
        })();
      `;
      return new Promise((resolve) => {
        window.__adobe_cep__.evalScript(aeImportScript, (result) => {
          try { resolve(JSON.parse(result)); } catch (e) { resolve({ success: true, message: `Imported "${asset.name}" into After Effects!` }); }
        });
      });
    }

    const script = `
      (function() {
        if (!app.project) return JSON.stringify({ success: false, message: "No active project open in Premiere Pro." });
        
        function getOrCreateBin(parent, name) {
          for (var i = 0; i < parent.children.numItems; i++) {
            var item = parent.children[i];
            if (item.type === 2 && item.name === name) return item;
          }
          return parent.createBin(name);
        }

        var rootBin = getOrCreateBin(app.project.rootItem, "Demon Assets Manager");
        var catBin = getOrCreateBin(rootBin, "${categoryName}");
        var finalBin = catBin;
        var subName = "${subfolderName}";
        if (subName) {
          var parts = subName.split(" / ");
          for (var p = 0; p < parts.length; p++) {
            if (parts[p]) {
              finalBin = getOrCreateBin(finalBin, parts[p]);
            }
          }
        }

        var filePaths = ["${filePath}"];
        var success = app.project.importFiles(filePaths, 1, finalBin, 0);
        return JSON.stringify({ success: success, message: "Imported into " + finalBin.name + " bin!" });
      })();
    `;

    // 1. Try CEP execution
    if (this.isCEP && window.__adobe_cep__) {
      return new Promise((resolve) => {
        window.__adobe_cep__.evalScript(script, (result) => {
          try {
            resolve(JSON.parse(result));
          } catch (e) {
            resolve({ success: true, message: `Imported "${asset.name}" into Project Bin!` });
          }
        });
      });
    }

    // 2. Try UXP execution
    if (typeof require !== "undefined") {
      try {
        const ppro = require("premierepro");
        if (ppro && ppro.executeScript) {
          const res = await ppro.executeScript(script);
          try { return JSON.parse(res); } catch (e) { return { success: true, message: `Import executed for ${asset.name}` }; }
        }
      } catch (e) { }
    }

    // Fallback simulation
    return {
      success: true,
      message: `Simulated: Imported "${asset.name}" into "Demon Assets Manager / ${categoryName}" bin!`
    };
  },

  /**
   * Drops MOGRT onto Timeline at playhead (supports both CEP & UXP)
   */
  async insertMogrtToTimeline(asset) {
    console.log("[PProBridge] Inserting MOGRT to Timeline:", asset.name);
    const rawPath = asset.filePath || asset.nativePath || asset.name;
    const filePath = rawPath.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

    const script = `
      (function() {
        if (!app.project) return JSON.stringify({ success: false, message: "No active project open." });
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, message: "No active sequence found. Open a sequence in timeline first." });

        var f = new File("${filePath}");
        if (!f.exists) {
          return JSON.stringify({ success: false, message: "MOGRT file disk par nahi mili: ${filePath}" });
        }

        var playheadPos = seq.getPlayerPosition();
        if (!playheadPos) {
          playheadPos = new Time();
          playheadPos.seconds = 0;
        }

        function getVTrackCount(tc) {
          if (!tc) return 0;
          return (typeof tc.numTracks === "number") ? tc.numTracks : (tc.numItems || 0);
        }
        var totalVTracks = getVTrackCount(seq.videoTracks);
        var highestOccupied = -1;
        for (var v = 0; v < totalVTracks; v++) {
          if (seq.videoTracks[v] && seq.videoTracks[v].clips && seq.videoTracks[v].clips.numItems > 0) {
            highestOccupied = v;
          }
        }
        var vTrackIdx = highestOccupied + 1;
        if (vTrackIdx >= totalVTracks) {
          var beforeCnt = totalVTracks;
          try {
            app.enableQE();
            var qeSeq = qe.project.getActiveSequence();
            if (qeSeq) {
              try { qeSeq.addTracks(1, beforeCnt, 0); } catch (e1) {}
            }
          } catch (qeErr) {}
          seq = app.project.activeSequence;
          totalVTracks = getVTrackCount(seq.videoTracks);
          if (vTrackIdx >= totalVTracks) {
            vTrackIdx = Math.max(0, totalVTracks - 1);
          }
        }
        vTrackIdx = parseInt(vTrackIdx, 10);
        try {
          for (var t = 0; t < totalVTracks; t++) {
            if (seq.videoTracks[t].setTargeted) {
              seq.videoTracks[t].setTargeted(t === vTrackIdx, true);
            }
          }
        } catch (te) {}

        var safeEndTicks = seq.end ? String(seq.end) : String(playheadPos.ticks);
        var attempts = [
          function() { return seq.importMGT(f.fsName, safeEndTicks, vTrackIdx, 0); },
          function() { return seq.importMGT(f.fsName, String(playheadPos.ticks), vTrackIdx, 0); },
          function() { return seq.importMGT(f.fsName, playheadPos, vTrackIdx, 0); }
        ];
        var item = null;
        var errLog = [];
        for (var a = 0; a < attempts.length; a++) {
          try {
            item = attempts[a]();
            if (item) break;
            errLog.push("A" + a + ":null");
          } catch (e) {
            errLog.push("A" + a + ":" + e.toString());
          }
        }
        if (item) {
          var targetTrack = seq.videoTracks[vTrackIdx];
          var placedOnTarget = false;
          try {
            for (var c = 0; c < targetTrack.clips.numItems; c++) {
              if (targetTrack.clips[c].name === item.name && Math.abs(targetTrack.clips[c].start.seconds - playheadPos.seconds) < 0.05) {
                placedOnTarget = true;
                break;
              }
            }
          } catch (chkErr) {}

          if (!placedOnTarget && item.projectItem && targetTrack) {
            var pItem = item.projectItem;
            var beforeClips = targetTrack.clips.numItems;
            var mvAttempts = [
              function() { targetTrack.overwriteClip(pItem, playheadPos); },
              function() { targetTrack.overwriteClip(pItem, playheadPos.ticks); },
              function() { targetTrack.overwriteClip(pItem, playheadPos.seconds); },
              function() { targetTrack.insertClip(pItem, playheadPos.seconds); }
            ];
            for (var mv = 0; mv < mvAttempts.length; mv++) {
              try {
                mvAttempts[mv]();
                if (targetTrack.clips.numItems > beforeClips) {
                  placedOnTarget = true;
                  break;
                }
              } catch (mvErr) {
                errLog.push("Mv" + mv + ":" + mvErr.toString());
              }
            }
            if (placedOnTarget) {
              try { item.remove(0, 0); } catch (rmErr) {}
            }
          }
          if (!placedOnTarget) {
            try { item.remove(0, 0); } catch (rmErr2) {}
            // Fallback: temporarily lock lower tracks so importMGT lands on target track
            var lockedStates = [];
            try {
              for (var li = 0; li < vTrackIdx; li++) {
                var wasLocked = seq.videoTracks[li].isLocked ? seq.videoTracks[li].isLocked() : false;
                lockedStates.push(wasLocked);
                if (seq.videoTracks[li].setLocked) seq.videoTracks[li].setLocked(1);
              }
              var bc2 = targetTrack ? targetTrack.clips.numItems : 0;
              var directItem = seq.importMGT(f.fsName, String(playheadPos.ticks), vTrackIdx, 0);
              if (targetTrack && targetTrack.clips.numItems > bc2) {
                placedOnTarget = true;
              } else if (directItem) {
                placedOnTarget = true;
              }
            } catch (lkErr) {
              errLog.push("Lk:" + lkErr.toString());
            } finally {
              for (var ui = 0; ui < lockedStates.length; ui++) {
                try {
                  if (seq.videoTracks[ui].setLocked) seq.videoTracks[ui].setLocked(lockedStates[ui] ? 1 : 0);
                } catch (ue) {}
              }
            }
          }
          if (placedOnTarget) {
            return JSON.stringify({ success: true, message: "MOGRT added to Video Track V" + (vTrackIdx + 1) + "!" });
          }
          return JSON.stringify({ success: false, message: "MOGRT V" + (vTrackIdx + 1) + " par add nahi ho payi: " + errLog.join(" | ") });
        }
        return JSON.stringify({ success: false, message: "MOGRT import failed (V" + (vTrackIdx + 1) + "): " + errLog.join(" | ") });
      })();
    `;

    if (this.isCEP && window.__adobe_cep__) {
      return new Promise((resolve) => {
        window.__adobe_cep__.evalScript(script, (result) => {
          try {
            resolve(JSON.parse(result));
          } catch (e) {
            resolve({ success: true, message: `MOGRT dropped onto Timeline!` });
          }
        });
      });
    }

    if (typeof require !== "undefined") {
      try {
        const ppro = require("premierepro");
        if (ppro && ppro.executeScript) {
          const res = await ppro.executeScript(script);
          try { return JSON.parse(res); } catch (e) { return { success: true, message: "MOGRT timeline insert sent!" }; }
        }
      } catch (e) { }
    }

    return {
      success: true,
      message: `Simulated: MOGRT "${asset.name}" dropped onto Timeline Video Track 2 at Playhead!`
    };
  },

  /**
   * Inserts asset directly onto Timeline in an empty layer/track at current playhead
   */
  async insertToTimelineEmptyTrack(asset) {
    console.log("[PProBridge] Inserting to timeline empty track:", asset.name);
    const filePath = (asset.filePath || asset.nativePath || asset.name).replace(/\\/g, "\\\\");
    const category = (asset.category || "").toLowerCase();
    const isAudio = category === "sfx" || category === "music";
    const isMogrt = category === "mogrt";
    const categoryName = (asset.category || "General").toUpperCase();
    const subfolderName = (asset.subfolder && asset.subfolder !== "All" && asset.subfolder !== "General") ? asset.subfolder : "";

    if (this.hostApp === "AEFT" && this.isCEP && window.__adobe_cep__) {
      if (isMogrt) {
        if (typeof require !== "function") {
          return { success: false, message: "MOGRT extract karne ke liye Node.js required hai." };
        }
        try {
          const fs = require("fs");
          const path = require("path");
          const os = require("os");
          const { execFile } = require("child_process");
          const rawMogrt = (asset.nativePath || asset.filePath || "").replace(/^file:\/+/i, "");
          if (!rawMogrt || !fs.existsSync(rawMogrt)) {
            return { success: false, message: "MOGRT file disk par nahi mili." };
          }
          const safeId = String(asset.id || Date.now()).replace(/[^a-zA-Z0-9_-]/g, "_");
          const extractDir = path.join(os.tmpdir(), "demon_mogrt_ae_" + safeId);
          fs.mkdirSync(extractDir, { recursive: true });
          const tempZip = path.join(extractDir, "_src.zip");
          fs.copyFileSync(rawMogrt, tempZip);
          await new Promise((resolve, reject) => {
            const psCmd = `$ProgressPreference = 'SilentlyContinue'; Expand-Archive -LiteralPath '${tempZip.replace(/'/g, "''")}' -DestinationPath '${extractDir.replace(/'/g, "''")}' -Force`;
            execFile("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", psCmd], { windowsHide: true }, (err, stdout, stderr) => {
              if (err) reject(new Error(stderr || err.message));
              else resolve();
            });
          });
          try { if (fs.existsSync(tempZip)) fs.unlinkSync(tempZip); } catch (e) {}

          const findByExt = (dir, regex) => {
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
              const full = path.join(dir, entry.name);
              if (entry.isDirectory()) {
                const hit = findByExt(full, regex);
                if (hit) return hit;
              } else if (regex.test(entry.name)) {
                return full;
              }
            }
            return null;
          };

          let aepPath = findByExt(extractDir, /\.(aep|aet)$/i);
          if (!aepPath) {
            const aegraphicPath = findByExt(extractDir, /\.aegraphic$/i);
            if (aegraphicPath) {
              const aeDir = path.join(extractDir, "_aegraphic");
              fs.mkdirSync(aeDir, { recursive: true });
              const aeZip = path.join(aeDir, "_ae.zip");
              fs.copyFileSync(aegraphicPath, aeZip);
              await new Promise((resolve, reject) => {
                const psCmd2 = `$ProgressPreference = 'SilentlyContinue'; Expand-Archive -LiteralPath '${aeZip.replace(/'/g, "''")}' -DestinationPath '${aeDir.replace(/'/g, "''")}' -Force`;
                execFile("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", psCmd2], { windowsHide: true }, (err, stdout, stderr) => {
                  if (err) reject(new Error(stderr || err.message));
                  else resolve();
                });
              });
              try { if (fs.existsSync(aeZip)) fs.unlinkSync(aeZip); } catch (e) {}
              aepPath = findByExt(aeDir, /\.(aep|aet)$/i);
            }
          }
          if (!aepPath) {
            return { success: false, message: "Yeh Premiere-only MOGRT hai (iske andar .aep template nahi mila)." };
          }

          const escAep = aepPath.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
          const aeMogrtScript = `
            (function() {
              if (!app.project) return JSON.stringify({ success: false, message: "No active project open in After Effects." });
              var f = new File("${escAep}");
              if (!f.exists) return JSON.stringify({ success: false, message: "Extracted .aep nahi mili." });
              var activeComp = (app.project.activeItem && app.project.activeItem instanceof CompItem) ? app.project.activeItem : null;
              app.beginUndoGroup("Demon MOGRT Template");
              try {
                var io = new ImportOptions(f);
                var imported = app.project.importFile(io);
                function findTargetComp(node) {
                  if (!node) return null;
                  if (node instanceof CompItem) return node;
                  if (node instanceof FolderItem) {
                    for (var i = 1; i <= node.numItems; i++) {
                      var child = node.item(i);
                      if (child instanceof CompItem) return child;
                    }
                    for (var j = 1; j <= node.numItems; j++) {
                      var nested = findTargetComp(node.item(j));
                      if (nested) return nested;
                    }
                  }
                  return null;
                }
                var targetComp = findTargetComp(imported);
                var addedToComp = false;
                if (targetComp && activeComp && targetComp !== activeComp) {
                  var layer = activeComp.layers.add(targetComp);
                  layer.startTime = activeComp.time;
                  addedToComp = true;
                } else if (targetComp && !activeComp) {
                  try { targetComp.openInViewer(); } catch (openErr) {}
                }
                app.endUndoGroup();
                return JSON.stringify({
                  success: true,
                  message: addedToComp
                    ? "MOGRT Comp '" + activeComp.name + "' timeline me add ho gaya!"
                    : (targetComp ? "MOGRT Comp '" + targetComp.name + "' timeline me open ho gaya!" : "MOGRT .aep template After Effects Project me import ho gaya!")
                });
              } catch (err) {
                app.endUndoGroup();
                return JSON.stringify({ success: false, message: err.toString() });
              }
            })();
          `;
          return await new Promise((resolve) => {
            window.__adobe_cep__.evalScript(aeMogrtScript, (result) => {
              try { resolve(JSON.parse(result)); } catch (e) { resolve({ success: true, message: "MOGRT template After Effects me import ho gaya!" }); }
            });
          });
        } catch (err) {
          return { success: false, message: err.message || "MOGRT template import fail ho gaya." };
        }
      }
      const aeCompScript = `
        (function() {
          if (!app.project) return JSON.stringify({ success: false, message: "No active project open in After Effects." });
          var comp = app.project.activeItem;
          if (!comp || !(comp instanceof CompItem)) {
            return JSON.stringify({ success: false, message: "Pehle After Effects me koi Composition open karein." });
          }
          var f = new File("${filePath}");
          if (!f.exists) return JSON.stringify({ success: false, message: "File disk par nahi mili." });
          app.beginUndoGroup("Demon Assets Insert");
          try {
            var io = new ImportOptions(f);
            var item = app.project.importFile(io);
            var layer = comp.layers.add(item);
            layer.startTime = comp.time;
            app.endUndoGroup();
            return JSON.stringify({ success: true, message: "Added to Comp '" + comp.name + "' at playhead!" });
          } catch (err) {
            app.endUndoGroup();
            return JSON.stringify({ success: false, message: err.toString() });
          }
        })();
      `;
      return new Promise((resolve) => {
        window.__adobe_cep__.evalScript(aeCompScript, (result) => {
          try { resolve(JSON.parse(result)); } catch (e) { resolve({ success: true, message: `Added "${asset.name}" to Composition!` }); }
        });
      });
    }

    const script = `
      (function() {
        if (!app.project) return JSON.stringify({ success: false, message: "No active project open in Premiere Pro." });
        var activeSeq = app.project.activeSequence;
        if (!activeSeq) return JSON.stringify({ success: false, message: "No active Sequence timeline open! Pehle ek Sequence create ya open karein." });

        var playhead = activeSeq.getPlayerPosition();
        var isAudio = ${isAudio};
        var isMogrt = ${isMogrt};
        var filePath = "${filePath}";

        // 1. If MOGRT:
        if (isMogrt) {
          var mf = new File(filePath);
          if (!mf.exists) {
            return JSON.stringify({ success: false, message: "MOGRT file disk par nahi mili: " + filePath });
          }
          if (!playhead) {
            playhead = new Time();
            playhead.seconds = 0;
          }

          function getMVTrackCount(tc) {
            if (!tc) return 0;
            return (typeof tc.numTracks === "number") ? tc.numTracks : (tc.numItems || 0);
          }
          var totalMVTracks = getMVTrackCount(activeSeq.videoTracks);
          var highestOccupied = -1;
          for (var v = 0; v < totalMVTracks; v++) {
            if (activeSeq.videoTracks[v] && activeSeq.videoTracks[v].clips && activeSeq.videoTracks[v].clips.numItems > 0) {
              highestOccupied = v;
            }
          }
          var vTrackIdx = highestOccupied + 1;
          if (vTrackIdx >= totalMVTracks) {
            var mBeforeCnt = totalMVTracks;
            try {
              app.enableQE();
              var qeSeq = qe.project.getActiveSequence();
              if (qeSeq) {
                try { qeSeq.addTracks(1, mBeforeCnt, 0); } catch (e1) {}
              }
            } catch (qeErr) {}
            activeSeq = app.project.activeSequence;
            totalMVTracks = getMVTrackCount(activeSeq.videoTracks);
            if (vTrackIdx >= totalMVTracks) {
              vTrackIdx = Math.max(0, totalMVTracks - 1);
            }
          }
          vTrackIdx = parseInt(vTrackIdx, 10);
          try {
            for (var mt = 0; mt < totalMVTracks; mt++) {
              if (activeSeq.videoTracks[mt].setTargeted) {
                activeSeq.videoTracks[mt].setTargeted(mt === vTrackIdx, true);
              }
            }
          } catch (mte) {}

          var mSafeEndTicks = activeSeq.end ? String(activeSeq.end) : String(playhead.ticks);
          var mAttempts = [
            function() { return activeSeq.importMGT(mf.fsName, mSafeEndTicks, vTrackIdx, 0); },
            function() { return activeSeq.importMGT(mf.fsName, String(playhead.ticks), vTrackIdx, 0); },
            function() { return activeSeq.importMGT(mf.fsName, playhead, vTrackIdx, 0); }
          ];
          var mogrtItem = null;
          var mErrLog = [];
          for (var ma = 0; ma < mAttempts.length; ma++) {
            try {
              mogrtItem = mAttempts[ma]();
              if (mogrtItem) break;
              mErrLog.push("A" + ma + ":null");
            } catch (me) {
              mErrLog.push("A" + ma + ":" + me.toString());
            }
          }
          if (mogrtItem) {
            var mTargetTrack = activeSeq.videoTracks[vTrackIdx];
            var mPlaced = false;
            try {
              for (var mc = 0; mc < mTargetTrack.clips.numItems; mc++) {
                if (mTargetTrack.clips[mc].name === mogrtItem.name && Math.abs(mTargetTrack.clips[mc].start.seconds - playhead.seconds) < 0.05) {
                  mPlaced = true;
                  break;
                }
              }
            } catch (mChkErr) {}

            if (!mPlaced && mogrtItem.projectItem && mTargetTrack) {
              var mpItem = mogrtItem.projectItem;
              var mBeforeClips = mTargetTrack.clips.numItems;
              var mMvAttempts = [
                function() { mTargetTrack.overwriteClip(mpItem, playhead); },
                function() { mTargetTrack.overwriteClip(mpItem, playhead.ticks); },
                function() { mTargetTrack.overwriteClip(mpItem, playhead.seconds); },
                function() { mTargetTrack.insertClip(mpItem, playhead.seconds); }
              ];
              for (var mmv = 0; mmv < mMvAttempts.length; mmv++) {
                try {
                  mMvAttempts[mmv]();
                  if (mTargetTrack.clips.numItems > mBeforeClips) {
                    mPlaced = true;
                    break;
                  }
                } catch (mMvErr) {
                  mErrLog.push("Mv" + mmv + ":" + mMvErr.toString());
                }
              }
              if (mPlaced) {
                try { mogrtItem.remove(0, 0); } catch (mRmErr) {}
              }
            }
            if (!mPlaced) {
              try { mogrtItem.remove(0, 0); } catch (mRmErr2) {}
              var mLockedStates = [];
              try {
                for (var mli = 0; mli < vTrackIdx; mli++) {
                  var mWasLocked = activeSeq.videoTracks[mli].isLocked ? activeSeq.videoTracks[mli].isLocked() : false;
                  mLockedStates.push(mWasLocked);
                  if (activeSeq.videoTracks[mli].setLocked) activeSeq.videoTracks[mli].setLocked(1);
                }
                var mbc2 = mTargetTrack ? mTargetTrack.clips.numItems : 0;
                var mDirectItem = activeSeq.importMGT(mf.fsName, String(playhead.ticks), vTrackIdx, 0);
                if (mTargetTrack && mTargetTrack.clips.numItems > mbc2) {
                  mPlaced = true;
                } else if (mDirectItem) {
                  mPlaced = true;
                }
              } catch (mLkErr) {
                mErrLog.push("Lk:" + mLkErr.toString());
              } finally {
                for (var mui = 0; mui < mLockedStates.length; mui++) {
                  try {
                    if (activeSeq.videoTracks[mui].setLocked) activeSeq.videoTracks[mui].setLocked(mLockedStates[mui] ? 1 : 0);
                  } catch (mue) {}
                }
              }
            }
            if (mPlaced) {
              return JSON.stringify({ success: true, message: "MOGRT added to Video Track V" + (vTrackIdx + 1) + "!" });
            }
            return JSON.stringify({ success: false, message: "MOGRT V" + (vTrackIdx + 1) + " par add nahi ho payi: " + mErrLog.join(" | ") });
          }
          return JSON.stringify({ success: false, message: "MOGRT failed (V" + (vTrackIdx + 1) + "): " + mErrLog.join(" | ") });
        }

        // 2. For Audio / Video: Ensure bin exists & import clip
        function getOrCreateBin(parent, name) {
          for (var i = 0; i < parent.children.numItems; i++) {
            var item = parent.children[i];
            if (item.type === 2 && item.name === name) return item;
          }
          return parent.createBin(name);
        }

        var rootBin = getOrCreateBin(app.project.rootItem, "Demon Assets Manager");
        var catBin = getOrCreateBin(rootBin, "${categoryName}");
        var finalBin = catBin;
        var subName = "${subfolderName}";
        if (subName) {
          var parts = subName.split(" / ");
          for (var p = 0; p < parts.length; p++) {
            if (parts[p]) finalBin = getOrCreateBin(finalBin, parts[p]);
          }
        }

        var projectItem = null;
        for (var j = 0; j < finalBin.children.numItems; j++) {
          var child = finalBin.children[j];
          if (child.name === "${asset.name}" || (child.getMediaPath && child.getMediaPath() === filePath)) {
            projectItem = child;
            break;
          }
        }

        if (!projectItem) {
          var filePaths = [filePath];
          app.project.importFiles(filePaths, 1, finalBin, 0);
          for (var k = 0; k < finalBin.children.numItems; k++) {
            var imported = finalBin.children[k];
            if (imported.name === "${asset.name}" || (imported.getMediaPath && imported.getMediaPath() === filePath)) {
              projectItem = imported;
              break;
            }
          }
        }

        if (!projectItem) {
          for (var r = 0; r < rootBin.children.numItems; r++) {
            if (rootBin.children[r].name === "${asset.name}") {
              projectItem = rootBin.children[r];
              break;
            }
          }
        }

        if (!projectItem) {
          return JSON.stringify({ success: false, message: "Project item nahi mila. File path check karein." });
        }

        // 3. Find the empty layer ABOVE existing clips (never shift existing clips!)
        var tracks = isAudio ? activeSeq.audioTracks : activeSeq.videoTracks;
        function getTrackCount(tc) {
          if (!tc) return 0;
          return (typeof tc.numTracks === "number") ? tc.numTracks : (tc.numItems || 0);
        }
        var totalTracks = getTrackCount(tracks);
        var highestOccupied = -1;
        for (var t = 0; t < totalTracks; t++) {
          if (tracks[t] && tracks[t].clips && tracks[t].clips.numItems > 0) {
            highestOccupied = t;
          }
        }

        var trackIndex = highestOccupied + 1;
        if (trackIndex >= totalTracks) {
          // Add 1 track at the TOP (index = totalTracks) so V1/A1 never shift
          try {
            app.enableQE();
            var qeSeq = qe.project.getActiveSequence();
            if (qeSeq) {
              if (isAudio) qeSeq.addTracks(0, 0, 1);
              else qeSeq.addTracks(1, totalTracks, 0);
            }
            activeSeq = app.project.activeSequence;
            tracks = isAudio ? activeSeq.audioTracks : activeSeq.videoTracks;
            totalTracks = getTrackCount(tracks);
          } catch (addTrkErr) {}
        }

        if (trackIndex >= totalTracks) {
          trackIndex = Math.max(0, totalTracks - 1);
        }

        var targetTrack = (tracks && totalTracks > 0) ? tracks[trackIndex] : null;
        if (!targetTrack) {
          return JSON.stringify({ success: false, message: "Sequence me koi track available nahi hai (tracks: " + totalTracks + ")." });
        }

        var trackLabel = (isAudio ? "Audio A" : "Video V") + (trackIndex + 1);
        try {
          targetTrack.overwriteClip(projectItem, playhead);
          return JSON.stringify({ success: true, message: "Added to " + trackLabel + " (empty layer) at playhead!" });
        } catch(e1) {
          try {
            targetTrack.insertClip(projectItem, playhead.seconds);
            return JSON.stringify({ success: true, message: "Inserted into " + trackLabel + " at playhead!" });
          } catch(e2) {
            return JSON.stringify({ success: false, message: "Timeline insert error: " + e2.message });
          }
        }
      })();
    `;

    if (this.isCEP && window.__adobe_cep__) {
      return new Promise((resolve) => {
        window.__adobe_cep__.evalScript(script, (result) => {
          try {
            resolve(JSON.parse(result));
          } catch (e) {
            resolve({ success: true, message: `Added "${asset.name}" to Timeline at playhead!` });
          }
        });
      });
    }

    if (typeof require !== "undefined") {
      try {
        const ppro = require("premierepro");
        if (ppro && ppro.executeScript) {
          const res = await ppro.executeScript(script);
          try { return JSON.parse(res); } catch (e) { return { success: true, message: `Timeline insert executed for ${asset.name}` }; }
        }
      } catch (e) { }
    }

    return {
      success: true,
      message: `[Simulated] "${asset.name}" inserted into Timeline empty layer at playhead!`
    };
  },

  /**
   * Builds a lightweight 320x180 H.264 .epr preset in temp dir from a built-in Premiere .epr
   */
  buildFast320x180Preset(basePresetPath) {
    try {
      if (!basePresetPath || typeof require !== "function") return basePresetPath;
      const fs = require("fs");
      const path = require("path");
      const os = require("os");
      const fastPath = path.join(os.tmpdir(), "demon_preview_320x180_v1.epr");
      if (fs.existsSync(fastPath) && fs.statSync(fastPath).size > 1024) {
        return fastPath;
      }
      let xml = fs.readFileSync(basePresetPath, "utf8");
      const wRe = /(<ParamIdentifier>ADBEVideoWidth<\/ParamIdentifier>[\s\S]*?<ParamValue>)\d+(<\/ParamValue>)/;
      const hRe = /(<ParamIdentifier>ADBEVideoHeight<\/ParamIdentifier>[\s\S]*?<ParamValue>)\d+(<\/ParamValue>)/;
      if (wRe.test(xml) && hRe.test(xml)) {
        xml = xml.replace(wRe, "$1320$2").replace(hRe, "$1180$2");
        fs.writeFileSync(fastPath, xml, "utf8");
        return fastPath;
      }
    } catch (e) { }
    return basePresetPath;
  },

  /**
   * Finds a built-in H.264 .epr export preset on Windows/Mac for Premiere Pro
   */
  findH264Preset() {
    try {
      if (typeof require !== "function") return null;
      const fs = require("fs");
      const path = require("path");
      const adobeDir = "C:\\Program Files\\Adobe";
      if (!fs.existsSync(adobeDir)) return null;

      const dirs = fs.readdirSync(adobeDir).filter(d => d.toLowerCase().includes("premiere pro"));
      // Sort descending to prefer newest Premiere version
      dirs.sort().reverse();

      for (const d of dirs) {
        const presetSubdirs = ["4E49434B_48323634", "4E49434B_482E323634", "4E49434B_4D503420"];
        for (const sub of presetSubdirs) {
          const h264Dir = path.join(adobeDir, d, "MediaIO", "systempresets", sub);
          if (fs.existsSync(h264Dir)) {
            const files = fs.readdirSync(h264Dir);
            const mobile480 = files.find(f => f.toLowerCase().includes("mobile device 480p sd wide"));
            if (mobile480) return this.buildFast320x180Preset(path.join(h264Dir, mobile480));
            const yt480 = files.find(f => f.toLowerCase().includes("youtube 480p sd wide"));
            if (yt480) return this.buildFast320x180Preset(path.join(h264Dir, yt480));
            const any480 = files.find(f => /480p?\s+sd\s+wide/i.test(f));
            if (any480) return this.buildFast320x180Preset(path.join(h264Dir, any480));
            const matchLow = files.find(f => f.toLowerCase().includes("match source") && f.toLowerCase().includes("low"));
            if (matchLow) return this.buildFast320x180Preset(path.join(h264Dir, matchLow));
            const matchMed = files.find(f => f.toLowerCase().includes("match source") && f.toLowerCase().includes("medium"));
            if (matchMed) return this.buildFast320x180Preset(path.join(h264Dir, matchMed));
            const matchHigh = files.find(f => f.toLowerCase().includes("match source") && f.toLowerCase().includes("high"));
            if (matchHigh) return this.buildFast320x180Preset(path.join(h264Dir, matchHigh));
            const anyEpr = files.find(f => f.toLowerCase().endsWith(".epr"));
            if (anyEpr) return this.buildFast320x180Preset(path.join(h264Dir, anyEpr));
          }
        }
      }
    } catch (e) {
      console.warn("[PProBridge] Preset search error:", e);
    }
    return null;
  },

  /**
   * Returns the active directory for saving/reading rendered MOGRT preview MP4s
   */
  getPreviewCacheDir() {
    try {
      const custom = typeof localStorage !== "undefined" ? localStorage.getItem("demon_preview_cache_dir") : null;
      if (custom && custom.trim()) {
        return custom.trim();
      }
    } catch (e) { }
    return "";
  },

  getAssetPreviewCacheBase(asset) {
    const safeBase = (asset && (asset.cleanName || asset.name) || "preview").replace(/[^a-zA-Z0-9_-]/g, "_");
    const identity = `${(asset && asset.category) || "asset"}|${(asset && (asset.nativePath || asset.filePath || asset.name)) || ""}`.toLowerCase();
    let hash = 2166136261;
    for (let i = 0; i < identity.length; i++) {
      hash ^= identity.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `${safeBase}_${(hash >>> 0).toString(16)}`;
  },

  /**
   * Locates ffmpeg executable on Windows/Mac (cached after first lookup)
   */
  findFfmpegPath() {
    if (this._ffmpegPath !== undefined) return this._ffmpegPath;
    try {
      if (typeof require !== "function") {
        this._ffmpegPath = null;
        return null;
      }
      const fs = require("fs");
      const path = require("path");
      const { execFileSync } = require("child_process");

      const candidates = [];
      const localAppData = process.env.LOCALAPPDATA || "";
      if (localAppData) {
        candidates.push(path.join(localAppData, "Microsoft", "WinGet", "Links", "ffmpeg.exe"));
        const wingetPkgs = path.join(localAppData, "Microsoft", "WinGet", "Packages");
        if (fs.existsSync(wingetPkgs)) {
          try {
            const pkgs = fs.readdirSync(wingetPkgs).filter(d => d.toLowerCase().includes("ffmpeg"));
            for (const pkg of pkgs) {
              const pkgDir = path.join(wingetPkgs, pkg);
              const subDirs = fs.readdirSync(pkgDir);
              for (const sub of subDirs) {
                candidates.push(path.join(pkgDir, sub, "bin", "ffmpeg.exe"));
              }
            }
          } catch (e) { }
        }
      }
      candidates.push(
        "C:\\ffmpeg\\bin\\ffmpeg.exe",
        "C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe",
        "/opt/homebrew/bin/ffmpeg",
        "/usr/local/bin/ffmpeg"
      );

      for (const c of candidates) {
        if (c && fs.existsSync(c)) {
          this._ffmpegPath = c;
          return c;
        }
      }

      // Fallback: check PATH
      try {
        execFileSync("ffmpeg", ["-version"], { windowsHide: true, timeout: 3000, stdio: "ignore" });
        this._ffmpegPath = "ffmpeg";
        return "ffmpeg";
      } catch (e) { }
    } catch (e) { }
    this._ffmpegPath = null;
    return null;
  },

  getVideoMidThumbnail(asset) {
    if (!asset) return Promise.resolve(null);
    let previewPath = "";
    if (asset.previewVideoUrl && asset.previewVideoUrl.startsWith("file:///")) {
      try { previewPath = decodeURIComponent(asset.previewVideoUrl.replace(/^file:\/\/\//i, "")); } catch (e) { }
    }
    const rawPath = previewPath || asset.nativePath || asset.filePath || "";
    if (!rawPath || typeof require !== "function") return Promise.resolve(null);
    try {
      const fs = require("fs");
      const path = require("path");
      const crypto = require("crypto");
      if (!path.isAbsolute(rawPath)) return Promise.resolve(null);
      if (!fs.existsSync(rawPath)) return Promise.resolve(null);
      const outputDir = previewPath ? path.dirname(rawPath) : this.getPreviewCacheDir();
      if (!outputDir || !path.isAbsolute(outputDir)) return Promise.resolve(null);
      const stat = fs.statSync(rawPath);
      const thumbnailSeekVersion = asset.category === "mogrt" ? "mogrt-mid-v4" : "thumb-v3-low";
      const cacheKey = crypto.createHash("sha1").update(`${thumbnailSeekVersion}|${path.resolve(rawPath)}|${stat.size}|${stat.mtimeMs}`).digest("hex");
      const outputPath = path.join(outputDir, `thumbnail_${cacheKey}.jpg`);
      if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 256) {
        return Promise.resolve("file:///" + outputPath.replace(/\\/g, "/"));
      }
      if (!this._videoThumbPromises) this._videoThumbPromises = new Map();
      if (this._videoThumbPromises.has(cacheKey)) return this._videoThumbPromises.get(cacheKey);
      const task = new Promise((resolve) => {
        if (!this._videoThumbQueue) this._videoThumbQueue = [];
        this._videoThumbQueue.push({ rawPath, outputPath, resolve, assetCategory: asset.category });
        this._drainVideoThumbQueue();
      });
      this._videoThumbPromises.set(cacheKey, task);
      return task;
    } catch (e) {
      return Promise.resolve(null);
    }
  },

  _drainVideoThumbQueue() {
    if (this._videoThumbBusy || !this._videoThumbQueue || !this._videoThumbQueue.length) return;
    this._videoThumbBusy = true;
    const job = this._videoThumbQueue.shift();
    const finish = (url) => {
      job.resolve(url || null);
      this._videoThumbBusy = false;
      this._drainVideoThumbQueue();
    };
    try {
      const fs = require("fs");
      const path = require("path");
      const { execFile } = require("child_process");
      const ffmpeg = this.findFfmpegPath();
      if (!ffmpeg) return finish(null);
      fs.mkdirSync(path.dirname(job.outputPath), { recursive: true });
      const ffprobeGuess = /ffmpeg(?:\.exe)?$/i.test(ffmpeg) ? ffmpeg.replace(/ffmpeg(?=\.exe?$)/i, (m) => m.toLowerCase().endsWith(".exe") ? "ffprobe.exe" : "ffprobe") : "ffprobe";
      execFile(ffprobeGuess, ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", job.rawPath], { windowsHide: true, timeout: 12000 }, (probeErr, stdout) => {
        const duration = !probeErr && Number.parseFloat((stdout || "").trim());
        const seek = job.assetCategory === "mogrt"
          ? String(Math.max(0, Math.min(1.5, (Number.isFinite(duration) && duration > 0 ? duration : 3) * 0.5)))
          : (Number.isFinite(duration) && duration > 0 ? String(Math.max(0, duration * 0.5)) : "1");
        const args = ["-y", "-ss", seek, "-i", job.rawPath, "-frames:v", "1", "-vf", "scale=240:135:force_original_aspect_ratio=decrease", "-q:v", "8", job.outputPath];
        execFile(ffmpeg, args, { windowsHide: true, timeout: 30000 }, (err) => {
          try {
            if (!err && fs.existsSync(job.outputPath) && fs.statSync(job.outputPath).size > 256) {
              return finish("file:///" + job.outputPath.replace(/\\/g, "/"));
            }
          } catch (e) { }
          finish(null);
        });
      });
    } catch (e) {
      finish(null);
    }
  },

  /**
   * Renders a short low-bitrate WebM preview from a .mov/video file using FFmpeg.
   * Avoids Premiere Pro Project Window imports, timeline placement, and AME timeouts.
   */
  _activeRenderProc: null,
  _activeRenderOutPath: "",
  _renderCancelled: false,

  cancelActiveRender() {
    this._renderCancelled = true;
    if (this._activeRenderProc) {
      try { this._activeRenderProc.kill(); } catch (e) {}
      this._activeRenderProc = null;
    }
    if (this._activeRenderOutPath && typeof require === "function") {
      try {
        const fs = require("fs");
        if (fs.existsSync(this._activeRenderOutPath)) fs.unlinkSync(this._activeRenderOutPath);
      } catch (e) {}
      this._activeRenderOutPath = "";
    }
  },

  renderVideoWithFfmpeg(inputPath, outputPath) {
    return new Promise((resolve) => {
      if (this._renderCancelled) {
        return resolve({ success: false, cancelled: true, message: "Render cancelled." });
      }
      const ffmpegPath = this.findFfmpegPath();
      if (!ffmpegPath) {
        return resolve({ success: false, notFound: true, message: "FFmpeg nahi mila." });
      }
      try {
        const fs = require("fs");
        const { execFile } = require("child_process");
        const args = [
          "-y",
          "-hwaccel", "auto",
          "-i", inputPath,
          "-t", "2",
          "-vf", "scale=240:-2:force_original_aspect_ratio=decrease,format=yuv420p",
          "-c:v", "libvpx",
          "-deadline", "realtime",
          "-cpu-used", "8",
          "-b:v", "120k",
          "-crf", "38",
          "-quality", "realtime",
          "-pix_fmt", "yuv420p",
          "-an",
          "-f", "webm",
          outputPath
        ];

        this._activeRenderOutPath = outputPath;
        this._activeRenderProc = execFile(ffmpegPath, args, { windowsHide: true, timeout: 60000 }, (err, stdout, stderr) => {
          this._activeRenderProc = null;
          this._activeRenderOutPath = "";
          if (this._renderCancelled) {
            try { if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch (e) {}
            return resolve({ success: false, cancelled: true, message: "Render cancelled." });
          }
          if (!err && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 512) {
            return resolve({
              success: true,
              previewPath: outputPath,
              previewUrl: "file:///" + outputPath.replace(/\\/g, "/"),
              message: "Transition WebM preview rendered!"
            });
          }
          const firstError = (stderr || "").toString().split("\n").filter(line => /error|invalid|failed|unable|unsupported/i.test(line)).slice(-2).join(" ") || (err && err.message) || "VP8 WebM encode failed";
          const fallbackArgs = [
            "-y", "-i", inputPath, "-t", "2",
            "-vf", "scale=240:135:force_original_aspect_ratio=decrease,format=yuv420p",
            "-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8",
            "-b:v", "100k", "-crf", "40", "-row-mt", "1",
            "-an", "-f", "webm", outputPath
          ];
          this._activeRenderProc = execFile(ffmpegPath, fallbackArgs, { windowsHide: true, timeout: 60000 }, (fallbackErr, fallbackOut, fallbackStderr) => {
            this._activeRenderProc = null;
            this._activeRenderOutPath = "";
            if (this._renderCancelled) {
              try { if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch (e) { }
              return resolve({ success: false, cancelled: true, message: "Render cancelled." });
            }
            try {
              if (!fallbackErr && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 512) {
                return resolve({ success: true, previewPath: outputPath, previewUrl: "file:///" + outputPath.replace(/\\/g, "/"), message: "Low-bitrate VP9 WebM preview rendered!" });
              }
            } catch (e) { }
            const secondError = (fallbackStderr || "").toString().split("\n").filter(line => /error|invalid|failed|unable|unsupported/i.test(line)).slice(-2).join(" ") || (fallbackErr && fallbackErr.message) || "MPEG-4 encode failed";
            resolve({ success: false, message: `FFmpeg WebM preview failed (VP8: ${firstError}; VP9: ${secondError})` });
          });
        });
      } catch (e) {
        resolve({ success: false, message: "FFmpeg error: " + e.message });
      }
    });
  },

  /**
   * Fast pure-Node ZIP extractor for embedded thumb.mp4 / preview.mp4 inside a .mogrt file
   */
  extractEmbeddedMp4FromMogrt(mogrtPath, outPath) {
    try {
      if (typeof require !== "function") return false;
      const fs = require("fs");
      const zlib = require("zlib");
      const buf = fs.readFileSync(mogrtPath);
      // Locate End of Central Directory (0x06054b50)
      let eocdOffset = -1;
      const minOff = Math.max(0, buf.length - 65557);
      for (let i = buf.length - 22; i >= minOff; i--) {
        if (buf.readUInt32LE(i) === 0x06054b50) {
          eocdOffset = i;
          break;
        }
      }
      if (eocdOffset < 0) return false;

      const cdSize = buf.readUInt32LE(eocdOffset + 12);
      const cdOffset = buf.readUInt32LE(eocdOffset + 16);
      let pos = cdOffset;
      const cdEnd = Math.min(buf.length, cdOffset + cdSize);

      let bestEntry = null;
      while (pos + 46 <= cdEnd) {
        if (buf.readUInt32LE(pos) !== 0x02014b50) break;
        const compMethod = buf.readUInt16LE(pos + 10);
        const compSize = buf.readUInt32LE(pos + 20);
        const uncompSize = buf.readUInt32LE(pos + 24);
        const nameLen = buf.readUInt16LE(pos + 28);
        const extraLen = buf.readUInt16LE(pos + 30);
        const commentLen = buf.readUInt16LE(pos + 32);
        const localHeaderOffset = buf.readUInt32LE(pos + 42);
        const name = buf.toString("utf8", pos + 46, pos + 46 + nameLen);
        pos += 46 + nameLen + extraLen + commentLen;

        if (/\.mp4$/i.test(name) && uncompSize > 1024 && (compMethod === 0 || compMethod === 8)) {
          const isThumb = /(^|\/)thumb\.mp4$/i.test(name);
          if (isThumb || !bestEntry) {
            bestEntry = { compMethod, compSize, localHeaderOffset, isThumb };
            if (isThumb) break;
          }
        }
      }
      if (!bestEntry) return false;

      const lh = bestEntry.localHeaderOffset;
      if (lh + 30 > buf.length || buf.readUInt32LE(lh) !== 0x04034b50) return false;
      const lhNameLen = buf.readUInt16LE(lh + 26);
      const lhExtraLen = buf.readUInt16LE(lh + 28);
      const dataStart = lh + 30 + lhNameLen + lhExtraLen;
      const compressed = buf.slice(dataStart, dataStart + bestEntry.compSize);
      const raw = bestEntry.compMethod === 0 ? compressed : zlib.inflateRawSync(compressed);
      if (!raw || raw.length <= 1024) return false;
      fs.writeFileSync(outPath, raw);
      return true;
    } catch (e) {
      return false;
    }
  },

  /**
   * Renders a short MP4 preview of a .mogrt or .mov file
   */
  async renderMogrtPreview(asset, forceReRender = false) {
    const rawPath = asset.nativePath || asset.filePath || "";
    if (!rawPath || typeof require !== "function") {
      return { success: false, message: "Asset file path nahi mila." };
    }

    const isMogrtAsset = /\.mogrt$/i.test(rawPath);
    let ffmpegFailureMessage = "";

    try {
      const fs = require("fs");
      const path = require("path");
      const os = require("os");

      if (!fs.existsSync(rawPath)) {
        return { success: false, message: "Disk par file nahi mili: " + rawPath };
      }

      let cacheDir = this.getPreviewCacheDir();
      if (!cacheDir) {
        const picked = await this.selectFolder();
        if (!picked || !picked.fullPath) {
          return { success: false, message: "Pehle Preview Cache Folder select karein (💾)!" };
        }
        cacheDir = picked.fullPath;
        try { localStorage.setItem("demon_preview_cache_dir", cacheDir); } catch (e) { }
      }
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
      }

      const cacheBase = this.getAssetPreviewCacheBase(asset);
      const previewDurationSec = 2;
      const previewOutputName = isMogrtAsset
        ? cacheBase + "_mogrt_preview3s.mp4"
        : cacheBase + "_preview2s_vp8.webm";
      const outMp4 = path.join(cacheDir, previewOutputName);

      if (!forceReRender && fs.existsSync(outMp4) && fs.statSync(outMp4).size > 1024) {
        return {
          success: true,
          previewPath: outMp4,
          previewUrl: "file:///" + outMp4.replace(/\\/g, "/"),
          cached: true,
          message: "Cached real preview loaded!"
        };
      }

      // Fast direct FFmpeg render for .mov / video transitions & overlays (no Premiere Project/Timeline/Sequence needed)
      if (!isMogrtAsset) {
        const ffRes = await this.renderVideoWithFfmpeg(rawPath, outMp4);
        if (ffRes.success || ffRes.cancelled || this._renderCancelled) {
          if (ffRes.cancelled || this._renderCancelled) {
            try { if (fs.existsSync(outMp4)) fs.unlinkSync(outMp4); } catch (e) { }
            return { success: false, cancelled: true, message: "Render cancelled." };
          }
          return ffRes;
        }
        ffmpegFailureMessage = ffRes.message || "FFmpeg preview conversion failed.";
        if (!this.isCEP || !window.__adobe_cep__) return ffRes;
        try { if (fs.existsSync(outMp4)) fs.unlinkSync(outMp4); } catch (e) { }
        console.warn("[PProBridge] FFmpeg preview failed; trying Premiere encoder fallback:", ffRes.message);
      } else if (!forceReRender) {
        // Check if .mogrt already contains an embedded thumb.mp4 / preview .mp4 (renders without needing a Sequence)
        if (this.extractEmbeddedMp4FromMogrt(rawPath, outMp4) && fs.existsSync(outMp4) && fs.statSync(outMp4).size > 1024) {
          return {
            success: true,
            previewPath: outMp4,
            previewUrl: "file:///" + outMp4.replace(/\\/g, "/"),
            message: "Embedded MOGRT preview extracted!"
          };
        }
      }

      if (this._renderCancelled) {
        return { success: false, cancelled: true, message: "Render cancelled." };
      }

      if (!this.isCEP || !window.__adobe_cep__) {
        return {
          success: false,
          message: "Real MOGRT render sirf Premiere Pro ke andar kaam karta hai! Browser me sirf embedded thumb.mp4 ya sidecar .mp4 chalta hai."
        };
      }

      const presetPath = this.findH264Preset();
      if (!presetPath) {
        return { success: false, message: "Premiere Pro H.264 export preset (.epr) nahi mila." };
      }

      const escFile = rawPath.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
      const escOut = outMp4.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
      const escPreset = presetPath.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

      const script = `
        (function() {
          if (!app.project) return JSON.stringify({ success: false, message: "No active project open in Premiere Pro." });
          var isMogrtFile = "${escFile}".toLowerCase().slice(-6) === ".mogrt";
          var seq = app.project.activeSequence;

          if (isMogrtFile) {
            if (!seq) return JSON.stringify({ success: false, needsSequence: true, message: "Pehle Premiere Pro me koi Sequence open karein!" });

            var origIn = seq.getInPoint();
            var origOut = seq.getOutPoint();
            var vTrackIdx = seq.videoTracks.numItems - 1;
            for (var v = 0; v < seq.videoTracks.numItems; v++) {
              if (seq.videoTracks[v].clips.numItems === 0) {
                vTrackIdx = v;
                break;
              }
            }

            var startTick = seq.end || "0";
            var clip = null;
            try {
              clip = seq.importMGT("${escFile}", startTick, vTrackIdx, 0);
            } catch(e) {
              return JSON.stringify({ success: false, message: "MOGRT import error: " + e.toString() });
            }

            if (!clip) {
              return JSON.stringify({ success: false, message: "MOGRT import returned null." });
            }

            var startSec = clip.start.seconds;
            var endSec = clip.end.seconds;
            if (endSec - startSec > ${previewDurationSec}) endSec = startSec + ${previewDurationSec};
            if (endSec <= startSec) endSec = startSec + ${previewDurationSec};

            seq.setInPoint(startSec);
            seq.setOutPoint(endSec);

            var ok = false;
            try {
              ok = seq.exportAsMediaDirect("${escOut}", "${escPreset}", app.encoder.ENCODE_IN_TO_OUT);
            } catch(ex) {
              try { clip.remove(0, 0); } catch(r) {}
              try { seq.setInPoint(origIn); seq.setOutPoint(origOut); } catch(r) {}
              var exStr = ex.toString();
              var isUserCancel = /cancel|abort/i.test(exStr);
              return JSON.stringify({ success: false, cancelled: isUserCancel, message: "MOGRT Export error: " + exStr });
            }

            try { clip.remove(0, 0); } catch(r) {}
            try { seq.setInPoint(origIn); seq.setOutPoint(origOut); } catch(r) {}
            return JSON.stringify({ success: true, rendered: true, ok: !!ok });

          } else {
            // --- .mov / video transition: use app.encoder.encodeFile directly ---
            // This avoids Project Window import and timeline placement entirely.
            try {
              var encOk = false;
              var encErr = "";
              try {
                app.encoder.launchEncoder();
              } catch(launchEx) {
                encErr = "Encoder launch: " + launchEx.toString();
              }
              try {
                // encodeFile(srcPath, outputPath, presetPath, removeOnComplete, startSec, endSec, framesToDecode)
                encOk = app.encoder.encodeFile(
                  "${escFile}",
                  "${escOut}",
                  "${escPreset}",
                  false,   // removeOnComplete
                  0,       // startTime (seconds)
                  2        // endTime (seconds) — render first 2 seconds
                );
                app.encoder.startBatch();
              } catch(encEx) {
                encErr = encEx.toString();
              }

              // encodeFile may return false but still queue the job; check output file
              return JSON.stringify({ success: true, rendered: true, ok: encOk, encErr: encErr });
            } catch(ve) {
              return JSON.stringify({ success: false, message: "encodeFile error: " + ve.toString() });
            }
          }
        })();
      `;

      const self = this;
      return new Promise((resolve) => {
        if (self._renderCancelled) {
          return resolve({ success: false, cancelled: true, message: "Render cancelled." });
        }
        window.__adobe_cep__.evalScript(script, (res) => {
          if (self._renderCancelled) {
            try { if (fs.existsSync(outMp4)) fs.unlinkSync(outMp4); } catch (e) { }
            return resolve({ success: false, cancelled: true, message: "Render cancelled." });
          }
          let parsed = null;
          try { parsed = JSON.parse(res); } catch (e) { }

          // If ExtendScript reported failure, return immediately (preserve cancelled & needsSequence flags)
          if (parsed && !parsed.success) {
            if (parsed.cancelled || /cancel|abort/i.test(parsed.message || "")) {
              try { if (fs.existsSync(outMp4)) fs.unlinkSync(outMp4); } catch (e) { }
              return resolve({ success: false, cancelled: true, message: parsed.message || "Export cancelled in Premiere Pro." });
            }
            return resolve({
              success: false,
              needsSequence: !!parsed.needsSequence,
              message: [parsed.message || "ExtendScript error.", ffmpegFailureMessage].filter(Boolean).join(" | ")
            });
          }

          // For .mov transitions, encodeFile is async — poll disk for up to 90s
          const isVideoInput = !isMogrtAsset;
          const maxWaitMs = 20000;
          const pollMs = 1500;
          let elapsed = 0;

          function pollForFile() {
            if (self._renderCancelled) {
              try { if (fs.existsSync(outMp4)) fs.unlinkSync(outMp4); } catch (e) { }
              return resolve({ success: false, cancelled: true, message: "Render cancelled." });
            }
            try {
              if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 512) {
                return resolve({
                  success: true,
                  previewPath: outMp4,
                  previewUrl: "file:///" + outMp4.replace(/\\/g, "/"),
                  message: "Transition preview rendered!"
                });
              }
            } catch (pe) { }

            elapsed += pollMs;
            if (elapsed >= maxWaitMs) {
              const encoderInfo = parsed ? `AME encodeFile=${parsed.ok}; ${parsed.encErr || "no AME error returned"}` : "AME returned no status";
              const ffmpegInfo = ffmpegFailureMessage ? `FFmpeg: ${ffmpegFailureMessage}` : "";
              return resolve({ success: false, cancelled: true, message: ["Render cancelled or timeout: output MP4 nahi bani.", encoderInfo, ffmpegInfo].filter(Boolean).join(" | ") });
            }
            setTimeout(pollForFile, pollMs);
          }

          if (isVideoInput) {
            // Start polling immediately (encodeFile queues job in AME/encoder)
            setTimeout(pollForFile, pollMs);
          } else {
            // If Premiere Pro's exportAsMediaDirect returned false OR produced no output file (user clicked Cancel on Premiere's Export dialog), abort batch immediately
            if (parsed && parsed.rendered && (parsed.ok === false || !fs.existsSync(outMp4) || fs.statSync(outMp4).size <= 512)) {
              try { if (fs.existsSync(outMp4)) fs.unlinkSync(outMp4); } catch (e) { }
              return resolve({ success: false, cancelled: true, message: "Premiere Pro export cancelled." });
            }
            // MOGRT: exportAsMediaDirect is synchronous; skip FFmpeg second-pass if already <= 1.5MB
            if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 512) {
              const outSize = fs.statSync(outMp4).size;
              if (outSize <= 1572864) {
                return resolve({
                  success: true,
                  previewPath: outMp4,
                  previewUrl: "file:///" + outMp4.replace(/\\/g, "/"),
                  message: "Real MOGRT animation preview rendered!"
                });
              }
              const tmpSmall = outMp4 + ".tmp.mp4";
              self.renderVideoWithFfmpeg(outMp4, tmpSmall).then((ffRes) => {
                if (self._renderCancelled || (ffRes && ffRes.cancelled)) {
                  try { if (fs.existsSync(tmpSmall)) fs.unlinkSync(tmpSmall); } catch (e) { }
                  try { if (fs.existsSync(outMp4)) fs.unlinkSync(outMp4); } catch (e) { }
                  return resolve({ success: false, cancelled: true, message: "Render cancelled." });
                }
                if (ffRes && ffRes.success && fs.existsSync(tmpSmall)) {
                  try {
                    fs.unlinkSync(outMp4);
                    fs.renameSync(tmpSmall, outMp4);
                  } catch (e) { }
                }
                resolve({
                  success: true,
                  previewPath: outMp4,
                  previewUrl: "file:///" + outMp4.replace(/\\/g, "/"),
                  message: "Real MOGRT animation preview rendered!"
                });
              });
            } else if (parsed && parsed.rendered && parsed.ok === false) {
              // User clicked Cancel inside Premiere Pro's native Export dialog
              resolve({ success: false, cancelled: true, message: "Premiere Pro export cancelled." });
            } else {
              resolve({ success: false, message: (parsed && parsed.message) || "Preview render complete nahi ho paya." });
            }
          }
        });
      });
    } catch (err) {
      return { success: false, message: "Render error: " + err.message };
    }
  },

  /**
   * Gets or sets the Master Library Vault directory for auto-moving & syncing assets on disk
   */
  getMasterLibraryDir() {
    try {
      const dir = typeof localStorage !== "undefined" ? localStorage.getItem("demon_master_library_dir") : null;
      return dir && dir.trim() ? dir.trim() : "";
    } catch (e) {
      return "";
    }
  },

  setMasterLibraryDir(dir) {
    try {
      if (typeof localStorage !== "undefined") {
        if (dir && dir.trim()) localStorage.setItem("demon_master_library_dir", dir.trim());
        else localStorage.removeItem("demon_master_library_dir");
      }
    } catch (e) { }
  },

  _sanitizeSegment(seg) {
    return (seg || "Unsorted").replace(/[<>:"|?*]/g, "_").trim() || "Unsorted";
  },

  _buildMasterDestDir(masterDir, category, subfolder) {
    const path = require("path");
    const catName = this._sanitizeSegment((category || "sfx").toUpperCase());
    const subParts = (subfolder && subfolder !== "All" && subfolder !== "all")
      ? subfolder.split(" / ").map(s => this._sanitizeSegment(s)).filter(Boolean)
      : ["Unsorted"];
    if (subParts.length === 0) subParts.push("Unsorted");
    return path.join(masterDir, catName, ...subParts);
  },

  /**
   * Safely moves a single asset file on disk into <MasterDir>/<CATEGORY>/<Subfolder>/<filename>
   */
  moveAssetFileToMaster(asset) {
    // Paused by user: do not move files on disk automatically
    return { moved: false };
    try {
      const masterDir = this.getMasterLibraryDir();
      if (!masterDir || typeof require !== "function" || !asset || asset.isPreset) {
        return { moved: false };
      }
      const fs = require("fs");
      const path = require("path");
      const srcPath = asset.nativePath || asset.filePath || "";
      if (!srcPath || !path.isAbsolute(srcPath) || !fs.existsSync(srcPath)) {
        return { moved: false };
      }

      const destDir = this._buildMasterDestDir(masterDir, asset.category, asset.subfolder);
      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }

      let destPath = path.join(destDir, path.basename(srcPath));
      if (path.resolve(srcPath).toLowerCase() === path.resolve(destPath).toLowerCase()) {
        return { moved: false, alreadyInPlace: true };
      }

      // Avoid overwriting a different file with the same name
      if (fs.existsSync(destPath)) {
        const ext = path.extname(srcPath);
        const base = path.basename(srcPath, ext);
        destPath = path.join(destDir, `${base}_${Date.now()}${ext}`);
      }

      const srcSize = fs.statSync(srcPath).size;
      fs.copyFileSync(srcPath, destPath);
      if (!fs.existsSync(destPath) || fs.statSync(destPath).size !== srcSize) {
        return { moved: false, error: "Size verification failed after copy" };
      }
      try { fs.unlinkSync(srcPath); } catch (ue) { }

      asset.nativePath = destPath;
      asset.filePath = destPath;
      asset.url = "file:///" + destPath.replace(/\\/g, "/");
      return { moved: true, destPath };
    } catch (e) {
      console.warn("[PProBridge] moveAssetFileToMaster error:", e);
      return { moved: false, error: e.message };
    }
  },

  /**
   * Moves all eligible assets in the library into the Master Library folder
   */
  consolidateAssetsToMaster(assets) {
    let movedCount = 0;
    let skippedCount = 0;
    let failCount = 0;
    if (!Array.isArray(assets)) return { movedCount, skippedCount, failCount };
    for (const asset of assets) {
      const res = this.moveAssetFileToMaster(asset);
      if (res.moved) movedCount++;
      else if (res.error) failCount++;
      else skippedCount++;
    }
    return { movedCount, skippedCount, failCount };
  },

  /**
   * Syncs a subfolder rename/delete on disk inside the Master Library folder
   */
  syncSubfolderOnDisk(category, oldSubfolder, newSubfolder, assets) {
    // Paused by user: do not move/rename folders on disk automatically
    return;
    try {
      const masterDir = this.getMasterLibraryDir();
      if (!masterDir || typeof require !== "function") return;
      const fs = require("fs");
      const path = require("path");

      const oldDir = this._buildMasterDestDir(masterDir, category, oldSubfolder);
      const newDir = this._buildMasterDestDir(masterDir, category, newSubfolder);

      if (Array.isArray(assets)) {
        assets.forEach(a => {
          if (a.category === category && a.subfolder === newSubfolder) {
            this.moveAssetFileToMaster(a);
          }
        });
      }

      // Remove old directory if it exists and is now empty
      if (fs.existsSync(oldDir) && path.resolve(oldDir).toLowerCase() !== path.resolve(newDir).toLowerCase()) {
        try {
          const remaining = fs.readdirSync(oldDir);
          if (remaining.length === 0) fs.rmdirSync(oldDir);
        } catch (re) { }
      }
    } catch (e) {
      console.warn("[PProBridge] syncSubfolderOnDisk error:", e);
    }
  },

  revealInExplorer(targetPath, isFile = false) {
    if (!targetPath || typeof require !== "function") {
      return { success: false, message: "File path disk par nahi mila." };
    }
    try {
      const fs = require("fs");
      const path = require("path");
      const { exec, execFile } = require("child_process");
      const normalized = path.normalize(targetPath.replace(/^file:\/+/i, ""));
      if (!fs.existsSync(normalized)) {
        return { success: false, message: "Path disk par maujood nahi hai: " + normalized };
      }
      if (process.platform === "win32") {
        const safePath = normalized.replace(/"/g, "");
        if (isFile) {
          exec(`explorer.exe /select,"${safePath}"`);
        } else {
          exec(`explorer.exe "${safePath}"`);
        }
      } else if (process.platform === "darwin") {
        execFile("open", isFile ? ["-R", normalized] : [normalized]);
      }
      return { success: true };
    } catch (err) {
      return { success: false, message: err.message || "Explorer open nahi ho paya." };
    }
  },

  getSharedLibraryPath() {
    if (typeof require !== "function") return null;
    try {
      const path = require("path");
      const os = require("os");
      return path.join(os.homedir(), ".demon_assets_manager", "shared_library.json");
    } catch (e) {
      return null;
    }
  },

  loadSharedLibrary() {
    const filePath = this.getSharedLibraryPath();
    if (!filePath || typeof require !== "function") return null;
    try {
      const fs = require("fs");
      if (!fs.existsSync(filePath)) return null;
      const raw = fs.readFileSync(filePath, "utf8");
      const data = JSON.parse(raw);
      return (data && typeof data === "object") ? data : null;
    } catch (e) {
      return null;
    }
  },

  saveSharedLibrary(payload) {
    const filePath = this.getSharedLibraryPath();
    if (!filePath || typeof require !== "function") return false;
    try {
      const fs = require("fs");
      const path = require("path");
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      const existing = this.loadSharedLibrary() || {};
      const next = { ...existing, ...payload, updatedAt: Date.now() };
      fs.writeFileSync(filePath, JSON.stringify(next), "utf8");
      return true;
    } catch (e) {
      return false;
    }
  },

  APP_VERSION: "1.1.2",
  UPDATE_MANIFEST_URL: "https://raw.githubusercontent.com/Demon-king-boop/DemonAssetsManager/main/version.json",

  _compareVersions(a, b) {
    const pa = String(a || "0").replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);
    const pb = String(b || "0").replace(/^v/i, "").split(".").map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const diff = (pa[i] || 0) - (pb[i] || 0);
      if (diff !== 0) return diff;
    }
    return 0;
  },

  async checkForUpdates() {
    if (!this.UPDATE_MANIFEST_URL || this.UPDATE_MANIFEST_URL.includes("YOUR_USERNAME")) {
      return { available: false, unconfigured: true };
    }
    try {
      const res = await fetch(`${this.UPDATE_MANIFEST_URL}?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return { available: false };
      const data = await res.json();
      if (data && data.version && this._compareVersions(data.version, this.APP_VERSION) > 0) {
        return {
          available: true,
          currentVersion: this.APP_VERSION,
          latestVersion: data.version,
          notes: data.notes || "New features and improvements available.",
          zipUrl: data.zipUrl || "",
          installerUrl: data.installerUrl || ""
        };
      }
      return { available: false, currentVersion: this.APP_VERSION };
    } catch (e) {
      return { available: false, error: e.message };
    }
  },

  async applyOneClickUpdate(zipUrl) {
    if (!zipUrl) return { success: false, message: "Update download URL missing." };
    if (!this.isCEP || typeof require !== "function") {
      return { success: false, message: "1-Click update sirf Premiere Pro CEP ke andar kaam karta hai." };
    }

    const fs = require("fs");
    const path = require("path");
    const os = require("os");
    const https = require("https");
    const http = require("http");
    const { execFile } = require("child_process");

    let extDir = "";
    try {
      if (typeof window !== "undefined" && window.location && window.location.pathname) {
        let p = decodeURIComponent(window.location.pathname);
        if (process.platform === "win32") p = p.replace(/^\/+([A-Za-z]:)/, "$1");
        const dir = path.dirname(p);
        if (dir && fs.existsSync(dir)) extDir = dir;
      }
    } catch (e) {}
    if (!extDir) {
      extDir = path.join(os.homedir(), "AppData", "Roaming", "Adobe", "CEP", "extensions", "DemonAssetsManager");
    }
    extDir = path.normalize(extDir.replace(/^file:\/+/i, ""));
    const tempZip = path.join(os.tmpdir(), `demon_assets_update_${Date.now()}.zip`);

    const downloadWithRedirects = (url, dest, redirects = 0) => new Promise((resolve, reject) => {
      if (redirects > 6) return reject(new Error("Too many redirects"));
      const client = url.startsWith("https:") ? https : http;
      client.get(url, { headers: { "User-Agent": "DemonAssetsManager-Updater" } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          return downloadWithRedirects(res.headers.location, dest, redirects + 1).then(resolve, reject);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`Download failed (HTTP ${res.statusCode})`));
        }
        const file = fs.createWriteStream(dest);
        res.pipe(file);
        file.on("finish", () => file.close(() => resolve()));
        file.on("error", (err) => { try { fs.unlinkSync(dest); } catch (e) {} reject(err); });
      }).on("error", reject);
    });

    try {
      await downloadWithRedirects(zipUrl, tempZip);
      await new Promise((resolve, reject) => {
        const psCmd = `$ProgressPreference = 'SilentlyContinue'; Expand-Archive -LiteralPath '${tempZip.replace(/'/g, "''")}' -DestinationPath '${extDir.replace(/'/g, "''")}' -Force`;
        execFile("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", psCmd], { windowsHide: true }, (err, stdout, stderr) => {
          if (err) reject(new Error(stderr || err.message));
          else resolve();
        });
      });
      try { if (fs.existsSync(tempZip)) fs.unlinkSync(tempZip); } catch (e) {}
      return { success: true, message: "Update installed! Reloading panel..." };
    } catch (err) {
      try { if (fs.existsSync(tempZip)) fs.unlinkSync(tempZip); } catch (e) {}
      return { success: false, message: err.message || "Update failed." };
    }
  }
};

PProBridge.init();
