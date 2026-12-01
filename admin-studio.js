// =====================================================================
// VICE CONDO - ADMIN STUDIO LOGIC & VERCEL AUTO-DEPLOYER (ENGLISH ONLY)
// Token is stored locally in browser storage and never hardcoded in source files.
// =====================================================================

const STORAGE_KEY = "vice_condo_admin_config_v3";
const VERCEL_CREDS_KEY = "vice_condo_vercel_project_v2";
const VERCEL_TOKEN_KEY = "vice_condo_vercel_token_v1";

const DEFAULT_WEB_SHARE = {
    title: "VICE CONDO - ROBLOX (18+ MATURE EDITION)",
    description: "First GTA VI-themed open-world adaptation on Roblox with realistic 18+ standards. Select a server and enter the city now.",
    shareImage: "",
    videoUrl: ""
};

const DEFAULT_MAPS = [
    {
        id: "MAP-01",
        code: "MEET A NEKO",
        title: "MEET A NEKO: CONDO",
        players: "128 / 150 ONLINE",
        image: "https://images.unsplash.com/photo-1514565131-fce0801e5785?w=800&q=80",
        url: "https://www.roblox.com.gt/games/14153443454/Meet-a-neko?privateServerLinkCode=691673603852211826834501743297"
    },
    {
        id: "MAP-02",
        code: "TALK TO AI MIMI",
        title: "TALK WITH MIMI: BEST GAMES",
        players: "94 / 100 ONLINE",
        image: "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&q=80",
        url: "https://www.roblox.com.gt/games/135402310967020/Talk-to-AI-Mimi?privateServerLinkCode=691673603852211826834501743297"
    },
    {
        id: "MAP-03",
        code: "NIGHT STREET RACING // 18+",
        title: "OCEAN STRIP: MIDNIGHT CLUB",
        players: "62 / 80 ONLINE",
        image: "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=800&q=80",
        url: "https://www.roblox.com.gt/games/95051309591921/Talk-to-AI-Yumiko?privateServerLinkCode=691673603852211826834501743297"
    }
];

const state = {
    webShare: { ...DEFAULT_WEB_SHARE },
    maps: JSON.parse(JSON.stringify(DEFAULT_MAPS)),
    vercel: {
        token: "",
        projectName: "vice-condo-roblox",
        lastDeployedUrl: "",
        existingProjects: []
    }
};

// Safely renders Lucide icons whenever DOM content is updated
function safeCreateIcons() {
    try {
        if (typeof window.lucide !== "undefined" && typeof window.lucide.createIcons === "function") {
            window.lucide.createIcons();
        }
    } catch (err) {
        console.warn("Icon rendering warning:", err);
    }
}

// Displays a temporary notification toast at the bottom-right of the screen
function showToast(message) {
    const toast = document.getElementById("toastNotification");
    const toastText = document.getElementById("toastText");
    if (!toast || !toastText) return;
    toastText.textContent = message;
    toast.classList.remove("translate-y-24", "opacity-0");
    clearTimeout(window.__viceToastTimer);
    window.__viceToastTimer = setTimeout(() => {
        toast.classList.add("translate-y-24", "opacity-0");
    }, 3200);
}

// Escapes HTML special characters to prevent XSS and broken markup
function escapeHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// Normalizes user input into a valid lowercase URL-safe Vercel project slug
function sanitizeProjectSlug(name) {
    return String(name || "vice-condo-roblox")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9-]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "") || "vice-condo-roblox";
}

// Loads saved configuration and Vercel project metadata from localStorage
function loadSavedState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.webShare) {
                state.webShare = {
                    ...DEFAULT_WEB_SHARE,
                    ...parsed.webShare,
                    shareImage: typeof parsed.webShare.shareImage === "string" ? parsed.webShare.shareImage : "",
                    videoUrl: typeof parsed.webShare.videoUrl === "string" ? parsed.webShare.videoUrl : ""
                };
            }
            if (Array.isArray(parsed.maps)) {
                state.maps = parsed.maps;
            }
        }
        const rawVercel = localStorage.getItem(VERCEL_CREDS_KEY);
        if (rawVercel) {
            const parsedVercel = JSON.parse(rawVercel);
            if (parsedVercel.projectName) state.vercel.projectName = parsedVercel.projectName;
            if (parsedVercel.lastDeployedUrl) state.vercel.lastDeployedUrl = parsedVercel.lastDeployedUrl;
        }
        const savedToken = localStorage.getItem(VERCEL_TOKEN_KEY);
        if (savedToken) {
            state.vercel.token = savedToken;
        }
    } catch (err) {
        console.warn("Failed to load saved configuration:", err);
    }
}

// Persists current state to localStorage and updates project name availability banner
function persistState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            webShare: state.webShare,
            maps: state.maps
        }));
        localStorage.setItem(VERCEL_CREDS_KEY, JSON.stringify({
            projectName: state.vercel.projectName,
            lastDeployedUrl: state.vercel.lastDeployedUrl
        }));
        if (state.vercel.token) {
            localStorage.setItem(VERCEL_TOKEN_KEY, state.vercel.token);
        } else {
            localStorage.removeItem(VERCEL_TOKEN_KEY);
        }
    } catch (err) {
        console.warn("Failed to persist configuration:", err);
    }
    checkVercelProjectNameStatus();
}

// Synchronizes form inputs and conditional link share preview card
function syncWebShareUI() {
    const titleEl = document.getElementById("webTitleInput");
    const descEl = document.getElementById("webDescInput");
    const photoEl = document.getElementById("webPhotoInput");
    const videoEl = document.getElementById("webVideoInput");
    const vercelProjectEl = document.getElementById("vercelProjectInput");
    const vercelTokenEl = document.getElementById("vercelTokenInput");

    if (titleEl) titleEl.value = state.webShare.title || "";
    if (descEl) descEl.value = state.webShare.description || "";
    if (photoEl) photoEl.value = state.webShare.shareImage || "";
    if (videoEl) videoEl.value = state.webShare.videoUrl || "";
    if (vercelProjectEl) vercelProjectEl.value = state.vercel.projectName || "vice-condo-roblox";
    if (vercelTokenEl) vercelTokenEl.value = state.vercel.token || "";

    const previewCard = document.getElementById("linkPreviewSimulationCard");
    const previewTitle = document.getElementById("waPreviewTitle");
    const previewDesc = document.getElementById("waPreviewDesc");
    const previewImg = document.getElementById("waPreviewImg");
    const domainLabel = document.getElementById("webShareDomainLabel");

    const cleanImgUrl = (state.webShare.shareImage || "").trim();
    const hasValidUrl = /^https?:\/\/.+/i.test(cleanImgUrl);

    if (previewCard) {
        if (hasValidUrl) {
            previewCard.classList.remove("hidden");
            previewCard.classList.add("lg:col-span-5");
        } else {
            previewCard.classList.add("hidden");
            previewCard.classList.remove("lg:col-span-5");
        }
    }

    if (previewTitle) previewTitle.textContent = state.webShare.title || "VICE CONDO - ROBLOX";
    if (previewDesc) previewDesc.textContent = state.webShare.description || "";

    if (previewImg) {
        if (hasValidUrl) {
            previewImg.src = cleanImgUrl;
        } else {
            previewImg.removeAttribute("src");
        }
    }

    if (domainLabel) {
        domainLabel.textContent = `${sanitizeProjectSlug(state.vercel.projectName)}.vercel.app`;
    }

    if (state.vercel.lastDeployedUrl) {
        setVercelStatusUI(
            "READY",
            "LATEST VERCEL DEPLOYMENT ACTIVE",
            `Website is live at ${state.vercel.lastDeployedUrl}`,
            state.vercel.lastDeployedUrl
        );
    }
}

// Updates a field inside state.webShare and refreshes UI/storage
function updateWebShareField(field, value) {
    state.webShare[field] = value;
    syncWebShareUI();
    persistState();
}

// Renders all map editor cards inside #mapsEditorContainer
function renderMapsEditor() {
    const container = document.getElementById("mapsEditorContainer");
    const countBadge = document.getElementById("mapCountBadge");
    if (countBadge) countBadge.textContent = `${state.maps.length} ACTIVE MAPS`;
    if (!container) return;

    if (state.maps.length === 0) {
        container.innerHTML = `
            <div class="bg-white border border-dashed border-ultra-ash rounded-2xl p-10 text-center">
                <p class="font-mono text-xs text-ultra-slate mb-3">No maps in the configuration yet.</p>
                <button type="button" onclick="addNewMap()" class="px-4 py-2 rounded-xl bg-ultra-void text-white font-mono text-xs uppercase cursor-pointer">
                    + ADD FIRST MAP
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = state.maps.map((m, idx) => `
        <div class="bg-white border border-ultra-ash rounded-2xl p-5 sm:p-6 shadow-sm transition-all hover:border-ultra-slate">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-ultra-ash">
                <div class="flex items-center gap-2.5">
                    <span class="px-2.5 py-1 rounded-md bg-ultra-void text-white font-mono text-[11px] font-bold">#0${idx + 1}</span>
                    <span class="font-mono text-xs font-bold uppercase text-ultra-void">${escapeHtml(m.title || "NEW MAP")}</span>
                </div>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="moveMap(${idx}, -1)" ${idx === 0 ? "disabled" : ""} title="Move Up"
                        class="p-1.5 rounded-lg border border-ultra-ash bg-ultra-paper hover:bg-ultra-ash disabled:opacity-30 cursor-pointer">
                        <i data-lucide="arrow-up" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" onclick="moveMap(${idx}, 1)" ${idx === state.maps.length - 1 ? "disabled" : ""} title="Move Down"
                        class="p-1.5 rounded-lg border border-ultra-ash bg-ultra-paper hover:bg-ultra-ash disabled:opacity-30 cursor-pointer">
                        <i data-lucide="arrow-down" class="w-3.5 h-3.5"></i>
                    </button>
                    <button type="button" onclick="deleteMap(${idx})" title="Delete Map"
                        class="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white transition-colors cursor-pointer">
                        <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    </button>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                <div class="md:col-span-4 space-y-2.5">
                    <div class="aspect-video w-full rounded-xl overflow-hidden border border-ultra-ash bg-ultra-paper relative">
                        <img id="mapThumb_${idx}" src="${escapeHtml(m.image)}"
                            onerror="this.onerror=null;this.src='https://placehold.co/800x450/E4E4E7/18181B?text=MAP+IMAGE+URL'"
                            alt="Map Preview" class="w-full h-full object-cover grayscale contrast-110">
                        <span class="absolute top-2 left-2 bg-white/90 px-2 py-0.5 rounded font-mono text-[10px] font-bold border border-ultra-ash">
                            ${escapeHtml(m.id)}
                        </span>
                    </div>
                    <div>
                        <label class="block font-mono text-[10px] uppercase text-ultra-slate mb-1">Map Image URL (https://...)</label>
                        <input type="url" value="${escapeHtml(m.image)}" oninput="updateMapField(${idx}, 'image', this.value)"
                            placeholder="https://images.unsplash.com/..."
                            class="w-full px-3 py-2 rounded-lg border border-ultra-ash bg-ultra-paper/60 focus:bg-white focus:border-ultra-void focus:outline-none font-mono text-xs">
                    </div>
                </div>

                <div class="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                        <label class="block font-mono text-[10px] uppercase text-ultra-slate mb-1">Map Label ID</label>
                        <input type="text" value="${escapeHtml(m.id)}" oninput="updateMapField(${idx}, 'id', this.value)"
                            placeholder="MAP-01"
                            class="w-full px-3 py-2 rounded-lg border border-ultra-ash bg-ultra-paper/60 focus:bg-white focus:border-ultra-void focus:outline-none font-mono text-xs">
                    </div>

                    <div>
                        <label class="block font-mono text-[10px] uppercase text-ultra-slate mb-1">Map Code (Subtitle)</label>
                        <input type="text" value="${escapeHtml(m.code)}" oninput="updateMapField(${idx}, 'code', this.value)"
                            placeholder="MEET A NEKO"
                            class="w-full px-3 py-2 rounded-lg border border-ultra-ash bg-ultra-paper/60 focus:bg-white focus:border-ultra-void focus:outline-none font-mono text-xs">
                    </div>

                    <div>
                        <label class="block font-mono text-[10px] uppercase text-ultra-slate mb-1">Map Title (Main Name)</label>
                        <input type="text" value="${escapeHtml(m.title)}" oninput="updateMapField(${idx}, 'title', this.value)"
                            placeholder="MEET A NEKO: CONDO"
                            class="w-full px-3 py-2 rounded-lg border border-ultra-ash bg-ultra-paper/60 focus:bg-white focus:border-ultra-void focus:outline-none text-xs font-bold">
                    </div>

                    <div>
                        <label class="block font-mono text-[10px] uppercase text-ultra-slate mb-1">Online Player Status</label>
                        <input type="text" value="${escapeHtml(m.players)}" oninput="updateMapField(${idx}, 'players', this.value)"
                            placeholder="128 / 150 ONLINE"
                            class="w-full px-3 py-2 rounded-lg border border-ultra-ash bg-ultra-paper/60 focus:bg-white focus:border-ultra-void focus:outline-none font-mono text-xs">
                    </div>

                    <div class="sm:col-span-2">
                        <label class="block font-mono text-[10px] uppercase text-ultra-slate mb-1">Map URL / Private Server Link</label>
                        <input type="url" value="${escapeHtml(m.url)}" oninput="updateMapField(${idx}, 'url', this.value)"
                            placeholder="https://www.roblox.com/games/..."
                            class="w-full px-3 py-2 rounded-lg border border-ultra-ash bg-ultra-paper/60 focus:bg-white focus:border-ultra-void focus:outline-none font-mono text-xs">
                    </div>
                </div>
            </div>
        </div>
    `).join("");

    safeCreateIcons();
}

// Updates a single field of a map entry and syncs thumbnail preview
function updateMapField(index, field, value) {
    if (!state.maps[index]) return;
    state.maps[index][field] = value;
    if (field === "image") {
        const thumb = document.getElementById(`mapThumb_${index}`);
        if (thumb) {
            thumb.src = value || "https://placehold.co/800x450/E4E4E7/18181B?text=MAP+IMAGE+URL";
        }
    }
    persistState();
}

// Appends a new map entry to state.maps
function addNewMap() {
    const nextNum = state.maps.length + 1;
    const padded = nextNum < 10 ? `0${nextNum}` : `${nextNum}`;
    state.maps.push({
        id: `MAP-${padded}`,
        code: "NEW DISTRICT // 18+",
        title: `VICE CONDO: SERVER ${padded}`,
        players: "45 / 100 ONLINE",
        image: "https://images.unsplash.com/photo-1514565131-fce0801e5785?w=800&q=80",
        url: "https://www.roblox.com/games/ENTER_NEW_MAP_ID"
    });
    renderMapsEditor();
    persistState();
    showToast(`New map (#${padded}) added!`);
}

// Removes a map entry by index
function deleteMap(index) {
    state.maps.splice(index, 1);
    renderMapsEditor();
    persistState();
    showToast("Map removed from list.");
}

// Reorders a map entry up or down in the list
function moveMap(index, direction) {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= state.maps.length) return;
    const temp = state.maps[index];
    state.maps[index] = state.maps[targetIdx];
    state.maps[targetIdx] = temp;
    renderMapsEditor();
    persistState();
}

// Resets web share settings and maps back to default values
function resetToDefaultConfig() {
    state.webShare = { ...DEFAULT_WEB_SHARE };
    state.maps = JSON.parse(JSON.stringify(DEFAULT_MAPS));
    localStorage.removeItem(STORAGE_KEY);
    syncWebShareUI();
    renderMapsEditor();
    persistState();
    showToast("Configuration restored to defaults.");
}

// Checks whether the current project slug already exists on the user's Vercel account
function checkVercelProjectNameStatus() {
    const banner = document.getElementById("vercelNameCheckBanner");
    if (!banner) return;
    const currentSlug = sanitizeProjectSlug(state.vercel.projectName);
    const exists = (state.vercel.existingProjects || []).some(p => p.name === currentSlug);

    if (exists) {
        banner.className = "px-3 py-2 rounded-lg bg-amber-950/70 border border-amber-600/60 font-mono text-[10px] text-amber-200 flex items-center justify-between gap-2";
        banner.innerHTML = `<span>Name "<strong>${escapeHtml(currentSlug)}</strong>" already exists on Vercel (Deploy will overwrite this site).</span>`;
    } else {
        banner.className = "px-3 py-2 rounded-lg bg-emerald-950/60 border border-emerald-700/60 font-mono text-[10px] text-emerald-300 flex items-center justify-between gap-2";
        banner.innerHTML = `<span>Name "<strong>${escapeHtml(currentSlug)}</strong>" is available (Not used in your account).</span>`;
    }
}

// Renders existing Vercel projects with SELECT and DELETE actions
function renderVercelProjectsList() {
    const container = document.getElementById("vercelProjectsListContainer");
    if (!container) return;
    const projects = state.vercel.existingProjects || [];
    const currentSlug = sanitizeProjectSlug(state.vercel.projectName);

    if (projects.length === 0) {
        container.innerHTML = `<div class="text-center py-5 font-mono text-[11px] text-ultra-silver">No projects found in your Vercel account.</div>`;
        checkVercelProjectNameStatus();
        return;
    }

    container.innerHTML = projects.map(proj => {
        const isSelected = proj.name === currentSlug;
        const liveDomain = proj.domain || `${proj.name}.vercel.app`;
        return `
            <div class="p-2.5 rounded-lg border ${isSelected ? "border-white bg-ultra-charcoal/90" : "border-ultra-charcoal bg-black/50"} flex items-center justify-between gap-2">
                <div class="min-w-0">
                    <div class="font-mono text-xs font-bold text-white truncate flex items-center gap-1.5">
                        <span>${escapeHtml(proj.name)}</span>
                        ${isSelected ? '<span class="text-[9px] px-1.5 py-0.5 rounded bg-white text-ultra-void">ACTIVE</span>' : ""}
                    </div>
                    <a href="https://${escapeHtml(liveDomain)}" target="_blank" rel="noopener noreferrer"
                        class="font-mono text-[10px] text-ultra-silver hover:text-white underline truncate block">
                        ${escapeHtml(liveDomain)}
                    </a>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="selectVercelProjectName('${escapeHtml(proj.name)}')"
                        class="px-2.5 py-1.5 rounded bg-ultra-charcoal hover:bg-white hover:text-ultra-void text-white font-mono text-[10px] uppercase transition-colors cursor-pointer">
                        SELECT
                    </button>
                    <button type="button" onclick="deleteVercelProject('${escapeHtml(proj.name)}')" title="Delete Project from Vercel"
                        class="px-2.5 py-1.5 rounded bg-red-950/80 hover:bg-red-600 text-red-200 hover:text-white border border-red-800/60 font-mono text-[10px] uppercase transition-colors cursor-pointer">
                        DELETE
                    </button>
                </div>
            </div>
        `;
    }).join("");

    checkVercelProjectNameStatus();
}

// Deletes a project directly from Vercel using the REST API
async function deleteVercelProject(projectName) {
    const token = (state.vercel.token || "").trim();
    if (!token || !projectName) {
        showToast("Please enter your Vercel token first.");
        return;
    }

    showToast(`Deleting project "${projectName}" from Vercel...`);
    try {
        const res = await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectName)}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData?.error?.message || `Failed to delete (${res.status})`);
        }
        if (sanitizeProjectSlug(state.vercel.projectName) === projectName) {
            state.vercel.lastDeployedUrl = "";
            persistState();
        }
        showToast(`Project "${projectName}" deleted from Vercel!`);
        await fetchVercelProjectsList(false);
    } catch (err) {
        showToast(`Delete failed: ${err.message}`);
    }
}

// Selects an existing Vercel project name into the input field
function selectVercelProjectName(name) {
    state.vercel.projectName = name;
    const input = document.getElementById("vercelProjectInput");
    if (input) input.value = name;
    const domainLabel = document.getElementById("webShareDomainLabel");
    if (domainLabel) domainLabel.textContent = `${sanitizeProjectSlug(name)}.vercel.app`;
    persistState();
    renderVercelProjectsList();
    showToast(`Selected project "${name}"`);
}

// Fetches existing Vercel projects from the account
async function fetchVercelProjectsList(notify = false) {
    const token = (state.vercel.token || "").trim();
    const container = document.getElementById("vercelProjectsListContainer");
    if (!token) {
        if (container) {
            container.innerHTML = `<div class="text-center py-5 font-mono text-[11px] text-ultra-silver">Enter your Vercel token to load account projects.</div>`;
        }
        return;
    }

    if (container && notify) {
        container.innerHTML = `<div class="text-center py-5 font-mono text-[11px] text-ultra-silver">Refreshing project list from Vercel...</div>`;
    }

    try {
        const res = await fetch("https://api.vercel.com/v9/projects?limit=50", {
            headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error?.message || "Failed to load project list");

        state.vercel.existingProjects = (data.projects || []).map(p => ({
            name: p.name,
            domain: (p.targets?.production?.alias && p.targets.production.alias[0]) || `${p.name}.vercel.app`
        }));
        renderVercelProjectsList();
        if (notify) showToast(`Found ${state.vercel.existingProjects.length} websites on Vercel.`);
    } catch (e) {
        if (container) {
            container.innerHTML = `<div class="text-center py-4 font-mono text-[10px] text-red-400">Failed to load list: ${escapeHtml(e.message)}</div>`;
        }
    }
}

// Updates Vercel deployment settings
function updateVercelSetting(field, value) {
    state.vercel[field] = value;
    if (field === "projectName") {
        const domainLabel = document.getElementById("webShareDomainLabel");
        if (domainLabel) domainLabel.textContent = `${sanitizeProjectSlug(value)}.vercel.app`;
        renderVercelProjectsList();
    }
    persistState();
    if (field === "token" && value.trim().length > 10) {
        fetchVercelProjectsList(false);
    }
}

// Builds maps-config.js content from current state
function buildConfigScriptContent() {
    return `const WEB_SHARE_CONFIG = ${JSON.stringify(state.webShare, null, 4)};\n\nconst ROBLOX_MAPS = ${JSON.stringify(state.maps, null, 4)};\n`;
}

// Builds complete standalone index.html for deployment/ZIP export
function buildUpdatedIndexHtmlContent(liveUrl = "") {
    const safeTitle = escapeHtml(state.webShare.title || "VICE CONDO - ROBLOX");
    const safeDesc = escapeHtml(state.webShare.description || "");
    const safeImg = escapeHtml(state.webShare.shareImage || "");
    const safeVideo = escapeHtml((state.webShare.videoUrl || "").trim());
    const ogUrlMeta = liveUrl ? `\n    <meta property="og:url" content="${escapeHtml(liveUrl)}">` : "";
    // Gunakan JSON mentah (bukan escapeHtml) untuk blok <script> agar sintaks JS/JSON valid
    const mapsJson = JSON.stringify(state.maps, null, 4).replace(/<\//g, "<\\/");
    const videoTag = safeVideo
        ? `<video class="w-full h-full object-cover grayscale contrast-125 brightness-95" autoplay loop muted playsinline><source src="${safeVideo}" type="video/mp4"></video>`
        : `<canvas id="liveVisualCanvas" class="w-full h-full block"></canvas>`;
    const scriptClose = "</" + "script>";

    return `<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${safeTitle}</title>
    <meta property="og:type" content="website">${ogUrlMeta}
    <meta property="og:title" content="${safeTitle}">
    <meta property="og:description" content="${safeDesc}">
    <meta property="og:image" content="${safeImg}">
    <meta property="og:image:secure_url" content="${safeImg}">
    <script src="https://cdn.tailwindcss.com">${scriptClose}
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700;900&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet">
    <script src="https://unpkg.com/lucide@0.468.0/dist/umd/lucide.min.js">${scriptClose}
    <script>
        tailwind.config = {
            theme: {
                extend: {
                    fontFamily: { sans: ["Inter", "sans-serif"], mono: ["Space Mono", "monospace"] },
                    colors: {
                        ultra: {
                            white: "#FAFAFA", paper: "#F2F2F2", ash: "#E4E4E7",
                            silver: "#A1A1AA", slate: "#52525B", charcoal: "#27272A", void: "#121214"
                        }
                    }
                }
            }
        }
    ${scriptClose}
    <style>
        .ultra-card { transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.35s ease, box-shadow 0.35s ease; }
        .ultra-card:hover { transform: translateY(-4px); border-color: #121214; box-shadow: 0 20px 40px -20px rgba(0, 0, 0, 0.12); }
        @keyframes ultraMarquee { 0% { transform: translateX(0%); } 100% { transform: translateX(-50%); } }
        .marquee-track { display: flex; width: max-content; animation: ultraMarquee 26s linear infinite; }
    </style>
</head>
<body class="bg-ultra-white text-ultra-void font-sans antialiased overflow-x-hidden">
    <div id="toastNotification" class="fixed bottom-6 right-6 z-40 transform translate-y-24 opacity-0 transition-all duration-300 pointer-events-none">
        <div class="bg-ultra-void text-white px-5 py-3.5 rounded-xl shadow-xl border border-ultra-charcoal flex items-center gap-3">
            <span class="w-2 h-2 rounded-full bg-white animate-ping"></span>
            <span id="toastText" class="font-mono text-xs tracking-wide">System message</span>
        </div>
    </div>

    <header class="sticky top-0 z-30 bg-ultra-white/90 backdrop-blur-xl border-b border-ultra-ash">
        <div class="max-w-7xl mx-auto px-4 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-2">
            <a href="#" class="flex items-center gap-2.5 sm:gap-3 shrink-0">
                <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-ultra-void text-white flex items-center justify-center font-black text-xs sm:text-sm">VI</div>
                <div>
                    <span class="font-black tracking-tight text-sm sm:text-lg block leading-none">${safeTitle}</span>
                    <span class="font-mono text-[9px] sm:text-[10px] tracking-widest text-ultra-slate uppercase">ROBLOX CONDO EDITION</span>
                </div>
            </a>
            <div class="flex items-center gap-2">
                <a href="#play-now" class="px-4 py-2.5 rounded-lg bg-ultra-void text-white font-mono text-xs uppercase font-bold">JOIN MAP</a>
            </div>
        </div>
    </header>

    <section id="showcase" class="pt-8 pb-14 sm:pt-14 sm:pb-20 px-4 sm:px-8 max-w-7xl mx-auto">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-6 font-mono text-[10px] sm:text-xs text-ultra-slate">
            <div class="flex items-center gap-2 bg-ultra-paper px-3 py-1.5 rounded-full border border-ultra-ash">
                <span class="w-2 h-2 rounded-full bg-ultra-void animate-pulse"></span>
                <span>SERVER STATUS: ONLINE (248/330 PLAYERS)</span>
            </div>
            <div class="flex items-center gap-2 sm:gap-4">
                <span>RATING: 18+ MATURE</span>
                <span>•</span>
                <span>GENRE: SEX AND HARDCORE</span>
            </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-end mb-8 sm:mb-10">
            <div class="lg:col-span-8">
                <h1 class="text-[2.35rem] sm:text-6xl lg:text-7xl font-black tracking-tighter uppercase leading-[0.94] text-ultra-void">
                    <span>WELCOME TO</span> <br>
                    <span class="text-ultra-silver">${safeTitle}</span>
                </h1>
            </div>
            <div class="lg:col-span-4">
                <p class="text-xs sm:text-base text-ultra-slate leading-relaxed mb-4">${safeDesc}</p>
                <div class="flex flex-wrap items-center gap-2 font-mono text-[10px] sm:text-xs">
                    <span class="px-2.5 py-1 bg-ultra-paper border border-ultra-ash rounded-md">60 FPS LOCKED</span>
                    <span class="px-2.5 py-1 bg-ultra-paper border border-ultra-ash rounded-md">VOICE CHAT 3D</span>
                </div>
            </div>
        </div>

        <div id="videoStage" class="relative w-full aspect-[4/3] sm:aspect-video max-h-[640px] rounded-2xl overflow-hidden border border-ultra-ash bg-ultra-paper shadow-xl select-none">
            ${videoTag}
            <div class="absolute inset-0 pointer-events-none p-3 sm:p-8 flex flex-col justify-between bg-gradient-to-t from-white/80 via-transparent to-white/35">
                <div class="flex items-center justify-between font-mono text-[10px] sm:text-xs text-ultra-void gap-2">
                    <div class="flex items-center gap-2 bg-white/90 px-3 py-1.5 rounded-lg border border-ultra-ash">
                        <span class="w-2 h-2 rounded-full bg-ultra-void animate-ping"></span>
                        <span>LIVE FEED // CAM_01.MP4</span>
                    </div>
                    <div class="hidden sm:flex items-center gap-3 bg-white/85 px-3 py-1.5 rounded-lg border border-ultra-ash">
                        <span id="liveClock">21:10:00 UTC</span>
                        <span>|</span>
                        <span>3840x2160 RAW</span>
                    </div>
                </div>
                <div class="pointer-events-auto flex items-center justify-end self-end">
                    <button id="fullscreenBtn" class="p-2.5 sm:p-3 rounded-xl border border-ultra-ash bg-white/95 hover:bg-ultra-paper text-ultra-void cursor-pointer" title="Fullscreen">
                        <i data-lucide="maximize-2" class="w-4 h-4"></i>
                    </button>
                </div>
            </div>
        </div>
    </section>

    <div class="border-y border-ultra-ash bg-white py-3.5 overflow-hidden select-none">
        <div class="marquee-track flex whitespace-nowrap font-mono text-[11px] sm:text-xs tracking-[0.22em] uppercase text-ultra-slate">
            <span class="mx-6">${safeTitle} | ROBLOX CONDO EDITION</span>
            <span class="mx-6 text-ultra-void font-bold">• DIRECT SERVER GATEWAY •</span>
            <span class="mx-6">ROBLOX CONDO OPEN WORLD</span>
            <span class="mx-6 text-ultra-void font-bold">• NO WHITELIST REQUIRED •</span>
            <span class="mx-6">${safeTitle} | ROBLOX CONDO EDITION</span>
            <span class="mx-6 text-ultra-void font-bold">• DIRECT SERVER GATEWAY •</span>
            <span class="mx-6">ROBLOX CONDO OPEN WORLD</span>
            <span class="mx-6 text-ultra-void font-bold">• NO WHITELIST REQUIRED •</span>
        </div>
    </div>

    <section id="play-now" class="py-14 sm:py-24 px-4 sm:px-8 max-w-7xl mx-auto">
        <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
                <span class="font-mono text-[11px] uppercase tracking-widest px-3 py-1 bg-ultra-paper border border-ultra-ash rounded-full inline-block mb-3">02 // DIRECT SERVER ACCESS</span>
                <h2 class="text-2xl sm:text-5xl font-black tracking-tight uppercase">SELECT SERVER & ENTER CITY</h2>
            </div>
            <p class="text-xs sm:text-base text-ultra-slate max-w-md">Choose your Roblox operation zone below. Direct server links are masked automatically—simply click play to launch into the game.</p>
        </div>
        <div id="multiMapGrid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6"></div>
    </section>

    <footer class="border-t border-ultra-ash bg-white py-10 px-4 sm:px-8">
        <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-xs text-ultra-slate">
            <div><span class="font-bold text-ultra-void">${safeTitle}</span> — INDEPENDENT ROBLOX ROLEPLAY PROJECT (18+).</div>
            <div>NOT AFFILIATED WITH ROCKSTAR GAMES OR TAKE-TWO INTERACTIVE.</div>
        </div>
    </footer>

    <script src="maps-config.js">${scriptClose}
    <script>
        const ACTIVE_MAPS = (typeof ROBLOX_MAPS !== "undefined" && Array.isArray(ROBLOX_MAPS)) ? ROBLOX_MAPS : ${mapsJson};

        function showToast(msg) {
            const t = document.getElementById("toastNotification");
            const tx = document.getElementById("toastText");
            if (!t || !tx) return;
            tx.textContent = msg;
            t.classList.remove("translate-y-24", "opacity-0");
            setTimeout(() => t.classList.add("translate-y-24", "opacity-0"), 3000);
        }

        function renderMaps() {
            const grid = document.getElementById("multiMapGrid");
            grid.innerHTML = ACTIVE_MAPS.map((m, idx) => \`
                <div class="ultra-card bg-white border border-ultra-ash rounded-2xl overflow-hidden flex flex-col">
                    <div class="relative aspect-video bg-ultra-paper overflow-hidden border-b border-ultra-ash">
                        <img src="\${m.image}" onerror="this.onerror=null;this.src='https://placehold.co/800x450/E4E4E7/18181B?text=MAP'" alt="\${m.title}" class="w-full h-full object-cover grayscale contrast-110">
                        <div class="absolute top-3 left-3 bg-white/90 px-2.5 py-1 rounded-md border border-ultra-ash font-mono text-[10px] font-bold">\${m.id}</div>
                        <div class="absolute top-3 right-3 bg-ultra-void/90 text-white px-2.5 py-1 rounded-md font-mono text-[10px]">\${m.players}</div>
                    </div>
                    <div class="p-5 sm:p-6 flex-1 flex flex-col justify-between">
                        <div>
                            <div class="font-mono text-[10px] text-ultra-slate uppercase mb-1">\${m.code}</div>
                            <h3 class="text-lg sm:text-xl font-black uppercase tracking-tight mb-3">\${m.title}</h3>
                            <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-ultra-paper border border-ultra-ash font-mono text-[10px] text-ultra-slate mb-5">
                                <i data-lucide="lock" class="w-3 h-3 text-ultra-void"></i>
                                <span>ENCRYPTED LINK // HIDDEN</span>
                            </div>
                        </div>
                        <div class="flex items-center gap-2.5 pt-4 border-t border-ultra-ash">
                            <button type="button" onclick="showToast('Launching Roblox server gateway...');window.open(ACTIVE_MAPS[\${idx}].url,'_blank','noopener,noreferrer')" class="flex-1 py-3 px-4 rounded-xl bg-ultra-void text-white font-mono text-xs uppercase font-bold flex items-center justify-center gap-2 cursor-pointer">
                                <span>PLAY NOW</span>
                                <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
                            </button>
                            <button type="button" onclick="const inp=document.createElement('input');inp.value=ACTIVE_MAPS[\${idx}].url;document.body.appendChild(inp);inp.select();document.execCommand('copy');document.body.removeChild(inp);showToast('Server access link copied!')" class="p-3 rounded-xl border border-ultra-ash bg-ultra-paper cursor-pointer">
                                <i data-lucide="copy" class="w-4 h-4"></i>
                            </button>
                        </div>
                    </div>
                </div>
            \`).join("");
            if (window.lucide) window.lucide.createIcons();
        }

        setInterval(() => {
            const el = document.getElementById("liveClock");
            if (el) el.textContent = new Date().toLocaleTimeString("en-US") + " UTC";
        }, 1000);

        const cv = document.getElementById("liveVisualCanvas");
        const cx = cv ? cv.getContext("2d") : null;
        function drawCity() {
            if (cv && cx) {
                const r = cv.parentElement.getBoundingClientRect();
                cv.width = r.width; cv.height = r.height;
                const g = cx.createLinearGradient(0, 0, 0, cv.height);
                g.addColorStop(0, "#F4F4F5"); g.addColorStop(0.6, "#E4E4E7"); g.addColorStop(1, "#D4D4D8");
                cx.fillStyle = g; cx.fillRect(0, 0, cv.width, cv.height);
                const hy = cv.height * 0.5;
                for (let i = 0; i < 16; i++) {
                    const bw = (cv.width / 16) * 0.75;
                    const bh = (Math.sin(i * 1.7) * 0.5 + 0.6) * (cv.height * 0.34);
                    cx.fillStyle = "rgba(39, 39, 42, 0.14)";
                    cx.fillRect(i * (cv.width / 16), hy - bh, bw, bh);
                    cx.strokeStyle = "rgba(24, 24, 27, 0.22)";
                    cx.strokeRect(i * (cv.width / 16), hy - bh, bw, bh);
                }
            }
            requestAnimationFrame(drawCity);
        }
        drawCity();

        document.getElementById("fullscreenBtn").addEventListener("click", () => {
            const st = document.getElementById("videoStage");
            if (!document.fullscreenElement && st) st.requestFullscreen().catch(() => {});
            else document.exitFullscreen().catch(() => {});
        });

        renderMaps();
    ${scriptClose}
</body>
</html>`;
}

// Updates the Vercel deployment status UI box
function setVercelStatusUI(statusType, title, message, liveUrl = "") {
    const box = document.getElementById("vercelDeployStatusBox");
    const titleEl = document.getElementById("vercelStatusTitle");
    const badgeEl = document.getElementById("vercelStatusBadge");
    const msgEl = document.getElementById("vercelStatusMessage");
    const urlBox = document.getElementById("vercelLiveUrlContainer");
    const urlInput = document.getElementById("vercelLiveUrlOutput");
    const visitBtn = document.getElementById("vercelVisitLiveBtn");

    if (!box) return;
    box.classList.remove("hidden");

    if (titleEl) {
        const dotClass = statusType === "LOADING"
            ? "bg-white animate-ping"
            : (statusType === "READY" ? "bg-emerald-400" : "bg-red-500");
        titleEl.innerHTML = `<span class="w-2 h-2 rounded-full ${dotClass}"></span><span>${escapeHtml(title)}</span>`;
    }
    if (badgeEl) badgeEl.textContent = statusType;
    if (msgEl) msgEl.textContent = message;

    if (liveUrl && urlBox && urlInput && visitBtn) {
        urlBox.classList.remove("hidden");
        urlInput.value = liveUrl;
        visitBtn.href = liveUrl;
    } else if (urlBox) {
        urlBox.classList.add("hidden");
    }
}

// Deploys index.html, maps-config.js, and vercel.json directly to Vercel
async function deployDirectToVercel() {
    const token = (state.vercel.token || "").trim();
    const projectSlug = sanitizeProjectSlug(state.vercel.projectName);
    const deployBtn = document.getElementById("deployVercelBtn");
    const deployBtnLabel = document.getElementById("deployBtnLabel");

    if (!token) {
        setVercelStatusUI(
            "ERROR",
            "VERCEL TOKEN REQUIRED",
            "Please enter your Vercel Personal Access Token in the Vercel settings field first."
        );
        showToast("Vercel token is required before deploying!");
        return;
    }

    const expectedProdUrl = `https://${projectSlug}.vercel.app`;

    try {
        if (deployBtn) deployBtn.disabled = true;
        if (deployBtnLabel) deployBtnLabel.textContent = "UPLOADING TO VERCEL...";

        setVercelStatusUI(
            "LOADING",
            "SENDING FILES TO VERCEL CLOUD...",
            `Preparing index.html & maps-config.js for project "${projectSlug}"...`
        );

        const response = await fetch("https://api.vercel.com/v13/deployments?skipAutoDetectionConfirmation=1", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name: projectSlug,
                target: "production",
                files: [
                    { file: "index.html", data: buildUpdatedIndexHtmlContent(expectedProdUrl) },
                    { file: "maps-config.js", data: buildConfigScriptContent() },
                    {
                        file: "vercel.json",
                        data: JSON.stringify({
                            rewrites: [
                                { source: "/(.*)", destination: "/index.html" }
                            ]
                        }, null, 2)
                    }
                ],
                projectSettings: {
                    framework: null,
                    buildCommand: null,
                    outputDirectory: "."
                }
            })
        });

        const result = await response.json();
        if (!response.ok) {
            throw new Error(result?.error?.message || `HTTP Error ${response.status}`);
        }

        let liveProductionUrl = expectedProdUrl;
        if (Array.isArray(result.alias) && result.alias.length > 0) {
            liveProductionUrl = `https://${result.alias[0]}`;
        } else if (result.url) {
            liveProductionUrl = `https://${result.url}`;
        }

        if (result.id && result.readyState !== "READY") {
            setVercelStatusUI(
                "LOADING",
                "VERCEL IS BUILDING & ASSIGNING ROUTE...",
                `Waiting for deployment ready state for ${liveProductionUrl}...`
            );
            for (let attempt = 0; attempt < 20; attempt++) {
                await new Promise(r => setTimeout(r, 1500));
                const checkRes = await fetch(`https://api.vercel.com/v13/deployments/${result.id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (checkRes.ok) {
                    const checkData = await checkRes.json();
                    if (Array.isArray(checkData.alias) && checkData.alias.length > 0) {
                        liveProductionUrl = `https://${checkData.alias[0]}`;
                    }
                    if (checkData.readyState === "READY") break;
                    if (checkData.readyState === "ERROR" || checkData.readyState === "CANCELED") {
                        throw new Error(`Deployment failed: ${checkData.readyState}`);
                    }
                }
            }
        }

        state.vercel.lastDeployedUrl = liveProductionUrl;
        persistState();
        fetchVercelProjectsList(false);

        setVercelStatusUI(
            "READY",
            "VERCEL DEPLOYMENT COMPLETE & LIVE!",
            `Website is live at ${liveProductionUrl}`,
            liveProductionUrl
        );
        showToast("Successfully deployed & live on Vercel!");
    } catch (err) {
        setVercelStatusUI(
            "ERROR",
            "VERCEL DEPLOYMENT FAILED",
            err.message || "An error occurred while contacting the Vercel API."
        );
        showToast("Failed to deploy to Vercel.");
    } finally {
        if (deployBtn) deployBtn.disabled = false;
        if (deployBtnLabel) deployBtnLabel.textContent = "DEPLOY DIRECTLY TO VERCEL NOW";
    }
}

// Copies the deployed Vercel URL to clipboard
function copyDeployedUrl() {
    const input = document.getElementById("vercelLiveUrlOutput");
    if (!input || !input.value) return;
    input.select();
    document.execCommand("copy");
    showToast("Vercel link copied!");
}

// Opens the .ZIP export modal
function openSaveZipModal() {
    const modal = document.getElementById("zipPromptModal");
    if (modal) {
        modal.classList.remove("hidden");
        modal.classList.add("flex");
        safeCreateIcons();
    }
}

// Closes the .ZIP export modal
function closeZipModal() {
    const modal = document.getElementById("zipPromptModal");
    if (modal) {
        modal.classList.add("hidden");
        modal.classList.remove("flex");
    }
}

// Generates and downloads vice-condo-updated.zip using JSZip
async function downloadUpdatedZipPackage() {
    if (typeof JSZip === "undefined") {
        showToast("ZIP library failed to load.");
        return;
    }

    const slug = sanitizeProjectSlug(state.vercel.projectName);
    const zip = new JSZip();
    zip.file("index.html", buildUpdatedIndexHtmlContent(`https://${slug}.vercel.app`));
    zip.file("maps-config.js", buildConfigScriptContent());
    zip.file("vercel.json", JSON.stringify({
        rewrites: [
            { source: "/(.*)", destination: "/index.html" }
        ]
    }, null, 2));

    const blob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "vice-condo-updated.zip";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    closeZipModal();
    showToast("Downloaded vice-condo-updated.zip!");
}

// Expose handlers on window for inline event attributes
window.updateWebShareField = updateWebShareField;
window.updateMapField = updateMapField;
window.addNewMap = addNewMap;
window.deleteMap = deleteMap;
window.moveMap = moveMap;
window.resetToDefaultConfig = resetToDefaultConfig;
window.updateVercelSetting = updateVercelSetting;
window.selectVercelProjectName = selectVercelProjectName;
window.deleteVercelProject = deleteVercelProject;
window.fetchVercelProjectsList = fetchVercelProjectsList;
window.deployDirectToVercel = deployDirectToVercel;
window.copyDeployedUrl = copyDeployedUrl;
window.openSaveZipModal = openSaveZipModal;
window.closeZipModal = closeZipModal;
window.downloadUpdatedZipPackage = downloadUpdatedZipPackage;

// Initialize studio state and UI
loadSavedState();
syncWebShareUI();
renderMapsEditor();
fetchVercelProjectsList(false);
safeCreateIcons();
