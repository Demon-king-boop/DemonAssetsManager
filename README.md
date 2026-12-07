# 😈 Demon Assets Manager (Premiere Pro UXP Plugin)

Adobe Premiere Pro (2023, 2024, 2025+) ke liye ek ultra-fast aur powerful **Asset & MOGRT Manager Panel**. 
Isse aap apne computer ke saare **SFX, Transitions, MOGRTs, Background Music aur Overlays** ko ek hi jagah preview, sub-folder sorting, aur 1-click timeline drop ke sath manage kar sakte hain!

---

## 🌟 Key Features

1. **Category Navigation:**
   - 🔊 **SFX:** Whoosh, Impacts, Risers, Pops, Cyber Glitches, Success Dings.
   - 🎬 **Transitions:** Smooth Zooms, Whip Pans, Glitch Cuts, Light Leaks.
   - 🎨 **MOGRTs:** Animated Titles, Lower Thirds, YouTube Subscribe Callouts, HUD Graphics.
   - 🎵 **BG Music:** Lofi Chill, Cinematic Orchestral, Upbeat Vlog Beats.
   - 🎞️ **Overlays:** 16mm Film Grain, Golden Bokeh, VHS Glitch, Dust Particles.
   - ⭐ **Favorites:** Apne most-used assets ko star karke alag tab mein rakhein.

2. **Instant Preview System & Side Inspector:**
   - **Side Preview Pane:** Dedicated live inspector jisme audio waveform aur video screen toggle hote hain.
   - **Audio Playback:** Real-time audio waveform animation with bottom scrubber aur volume control.
   - **Video Preview:** Transitions, Overlays aur MOGRTs ke liye responsive video screen.

3. **1-Click Import & Direct Timeline Drop:**
   - ➕ **Import into Project Bin:** Premiere Pro ke Project Bin mein auto-created categorized folders (`Asset Manager Pro / MOGRTs`, etc.) mein bhejta hai.
   - ⚡ **Drop to Timeline at Playhead:** MOGRT templates ko ek click mein active sequence ke playhead par video track V2 par direct drop kar deta hai (`seq.importMGT`).

4. **Connect Local Folders:**
   - **📁 Link Folder** button par click karke aap apne hard drive ka koi bhi folder (`D:\MyAssets` ya `SFX Library`) choose kar sakte hain. Plugin subfolders aur files ko auto-scan kar leta hai.

5. **Fast Tag & Search Filtering:**
   - Type karte hi real-time search.
   - Dynamic tag pills (Whoosh, Glitch, Lofi, etc.).

---

## 📁 Project Structure

```text
Premire pro UXP Plugin & Extension/
├── manifest.json       <-- UXP Plugin Manifest (Premiere Pro v23+)
├── index.html          <-- Plugin UI markup
├── style.css           <-- Adobe Premiere dark theme styling
├── main.js             <-- UI state, audio player, search, favorites logic
├── ppro-bridge.js      <-- Adobe Premiere Pro DOM & FileSystem bridge
└── README.md           <-- Documentation & setup guide
```

---

## 🚀 Premiere Pro Mein Plugin Kaise Chalayein?

### Tarika 1: Adobe UXP Developer Tool (Recommended & Free)
1. Adobe Creative Cloud desktop app open karein.
2. Search karein: **UXP Developer Tool** aur install karein (Adobe ka official free developer tool hai).
3. **UXP Developer Tool** ko open karein.
4. Top-right me **"Add Plugin"** button click karein.
5. Is folder ke andar ka `manifest.json` file select karein.
6. Adobe Premiere Pro open karein.
7. UXP Developer Tool mein aapke plugin ke aage **"Actions" (•••) -> "Load"** par click karein.
8. Premiere Pro ke andar **Window -> Extensions / Plugins -> Asset Manager Pro** open ho jayega!

### Tarika 2: Browser Mein Instant Test Karna
- Agar aapko turant UI, Audio Preview, Search, aur Animations check karna hai:
- Seedha `index.html` par double click karke apne browser (Chrome/Edge) mein open kijiye!

### Tarika 3: 1-Click Install (.ccx file banana)
- Jab aapko ye plugin kisi doosre computer par bina developer tool ke install karna ho:
- UXP Developer Tool mein **"Package"** par click karein.
- Ye ek `.ccx` file bana dega.
- Us `.ccx` par double-click karne se Premiere Pro mein automatic install ho jata hai!
