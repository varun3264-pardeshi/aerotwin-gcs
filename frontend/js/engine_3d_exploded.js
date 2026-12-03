/**
 * TWIN GCS — 3D AERO-PISTON DIGITAL TWIN & HOLOGRAPHIC X-RAY ENGINE
 * =================================================================
 * Combines:
 * 1. Photorealistic 3D Cutaway Engine with live 60 FPS laminar airflow particles,
 *    exhaust jet plume, reciprocating combustion pulses, and thermal fault heatmaps.
 * 2. Interactive Holographic X-Ray Scanner (0% Metallic <-> 100% X-Ray Wireframe).
 * 3. 10-Subsystem X-Ray Highlighter (Pistons, Crankshaft, Turbo, Exhaust, etc.).
 * 4. Interactive 360° Rotax 914 F 3D Engine Hologram Projection with 0-100% Exploded View.
 */

let heroEngineMode = "photorealistic"; // 'photorealistic' | 'xray' | 'hologram' | 'exact-holo'
let xrayBlendRatio = 0.0;
let currentRPM = 2450;
let currentEGT = 685;
let currentCHT = 182;
let currentChts = [178, 182, 179, 181];
let activeFaultCode = "NOMINAL";

// Active checked subsystems in Right 3D Digital Twin View
const activeSubsystems = {
    block: false,
    pistons: true,
    crankshaft: true,
    camshaft: false,
    turbo: true,
    intake: false,
    exhaust: true,
    lubrication: false,
    fuel: false,
    sensors: false,
};

let rightTwinViewMode = "internal"; // 'internal' | 'external'

// Particle pools for Center Hero Engine
const inletParticles = [];
const exhaustParticles = [];

// Interactive 360° 3D Engine Hologram state
let targetExplode = 0.0;
let currentExplode = 0.0;
let holoInitialized = false;
const DashboardHoloState = {
    theme: "cyber", // 'cyber' (Dual Cyan/Amber) | 'thermal'
    autoOrbit: true,
    showLabels: true,
    focusPart: "all", // 'all' | 'compressor' | 'intercooler' | 'core' | 'exhaust'
    isFullscreen: false,
    yaw: -0.22,
    pitch: 0.15,
    zoom: 1.0,
    targetYaw: -0.22,
    targetPitch: 0.15,
    targetZoom: 1.0,
    isDragging: false,
    lastX: 0,
    lastY: 0,
    crankAngle: 0,
    scanPhase: 0,
};

function initHeroAndXrayEngine() {
    // Initialize inlet particles (left side flowing into compressor)
    for (let i = 0; i < 42; i++) {
        inletParticles.push({
            x: Math.random() * 175,
            y: 95 + (Math.random() - 0.5) * 65,
            vx: 2.8 + Math.random() * 2.2,
            size: 1.5 + Math.random() * 2.2,
            alpha: 0.3 + Math.random() * 0.65,
        });
    }

    // Initialize exhaust plume particles (right side exiting turbine)
    for (let i = 0; i < 48; i++) {
        exhaustParticles.push({
            x: 565 + Math.random() * 185,
            y: 120 + (Math.random() - 0.5) * 44,
            vx: 3.6 + Math.random() * 3.0,
            vy: (Math.random() - 0.5) * 0.7,
            size: 2.0 + Math.random() * 3.5,
            alpha: 0.35 + Math.random() * 0.6,
        });
    }

    initEngineHologram3D();
    setHeroEngineMode("hologram");
    requestAnimationFrame(animateHeroAndXrayLoop);
}

/**
 * Switch Center Hero Engine Mode ('photorealistic' | 'xray' | 'hologram' | 'exact-holo')
 */
function setHeroEngineMode(mode) {
    const normalizedMode = mode === "webgl" ? "hologram" : mode;
    heroEngineMode = normalizedMode;
    const btnPhoto = document.getElementById("btnModePhoto");
    const btnXray = document.getElementById("btnModeXrayBlend");
    const btnHolo = document.getElementById("btnModeHologram");
    const btnExactHolo = document.getElementById("btnModeExactHolo");
    const photoStack = document.getElementById("photoEngineStack");
    const holoStage = document.getElementById("holoEngineStage");
    const exactStage = document.getElementById("exactHoloStage");
    const callouts = document.getElementById("engineCalloutsLayer");
    const xrayImg = document.getElementById("heroXrayOverlayImg");
    const slider = document.getElementById("explodeSlider");
    const pctLabel = document.getElementById("explodePctLabel");

    [btnPhoto, btnXray, btnHolo, btnExactHolo].forEach(b => b && b.classList.remove("active"));
    if (exactStage && normalizedMode !== "exact-holo") {
        exactStage.classList.add("hidden");
    }

    if (normalizedMode === "photorealistic") {
        if (btnPhoto) btnPhoto.classList.add("active");
        if (photoStack) photoStack.style.display = "flex";
        if (holoStage) holoStage.classList.add("hidden");
        if (callouts) callouts.style.display = "block";
        xrayBlendRatio = 0.0;
        if (xrayImg) xrayImg.style.opacity = "0";
        if (slider) slider.value = 0;
        if (pctLabel) pctLabel.innerText = "0% (METALLIC)";
    } else if (normalizedMode === "xray") {
        if (btnXray) btnXray.classList.add("active");
        if (photoStack) photoStack.style.display = "flex";
        if (holoStage) holoStage.classList.add("hidden");
        if (callouts) callouts.style.display = "block";
        xrayBlendRatio = 0.88;
        if (xrayImg) xrayImg.style.opacity = "0.88";
        if (slider) slider.value = 88;
        if (pctLabel) pctLabel.innerText = "88% (X-RAY SCAN)";
    } else if (normalizedMode === "exact-holo") {
        if (btnExactHolo) btnExactHolo.classList.add("active");
        if (photoStack) photoStack.style.display = "none";
        if (holoStage) holoStage.classList.add("hidden");
        if (exactStage) exactStage.classList.remove("hidden");
        if (callouts) callouts.style.display = "none";
        if (typeof initExactHolo3D === "function") initExactHolo3D();
        const curVal = slider ? parseFloat(slider.value || "0") : 0;
        if (window.ExactHoloState) ExactHoloState.targetExplode = curVal / 100.0;
        if (pctLabel) pctLabel.innerText = `${Math.round(curVal)}% (EXACT 3D HOLO)`;
        if (typeof renderExactHolo3D === "function") renderExactHolo3D();
    } else if (normalizedMode === "hologram") {
        if (btnHolo) btnHolo.classList.add("active");
        if (photoStack) photoStack.style.display = "none";
        if (holoStage) holoStage.classList.remove("hidden");
        if (callouts) callouts.style.display = "none";
        if (!holoInitialized) {
            initEngineHologram3D();
        }
        const curVal = slider ? parseFloat(slider.value || "0") : 0;
        targetExplode = curVal / 100.0;
        if (pctLabel) pctLabel.innerText = `${Math.round(curVal)}% (3D HOLOGRAM)`;
        renderEngineHologram3D();
    }
}

/**
 * Slider handler: controls X-Ray Scanner Blend in Photo/X-Ray mode AND 3D Explode in Hologram modes
 */
function onExplodeSlider(val) {
    const num = parseFloat(val) || 0;
    const ratio = num / 100.0;
    targetExplode = ratio;
    xrayBlendRatio = ratio;
    if (window.ExactHoloState) ExactHoloState.targetExplode = ratio;

    const xrayImg = document.getElementById("heroXrayOverlayImg");
    const pctLabel = document.getElementById("explodePctLabel");

    if (heroEngineMode === "exact-holo") {
        if (pctLabel) {
            pctLabel.innerText = num === 0 ? "0% (EXACT 3D HOLO)" : num === 100 ? "100% (EXACT EXPLODE)" : `${num}% (EXACT EXPLODE)`;
        }
    } else if (heroEngineMode !== "hologram") {
        if (xrayImg) xrayImg.style.opacity = ratio.toFixed(2);
        if (pctLabel) {
            pctLabel.innerText = num === 0 ? "0% (METALLIC)" : num === 100 ? "100% (FULL X-RAY)" : `${num}% (X-RAY SCAN)`;
        }
    } else {
        if (pctLabel) {
            pctLabel.innerText = num === 0 ? "0% (HOLOGRAM)" : num === 100 ? "100% (EXPLODED HOLO)" : `${num}% (HOLO EXPLODE)`;
        }
    }
}

/**
 * Switch Right Card between 'external' (UAV Airframe X-Ray) and 'internal' (Engine X-Ray)
 */
function setViewMode(mode) {
    rightTwinViewMode = mode;
    const btnExt = document.getElementById("btnExtView");
    const btnInt = document.getElementById("btnIntView");
    const img = document.getElementById("rightTwinStageImg");

    if (mode === "external") {
        if (btnExt) btnExt.classList.add("active");
        if (btnInt) btnInt.classList.remove("active");
        if (img) img.src = "assets/uav_xray_external.jpg";
    } else {
        if (btnInt) btnInt.classList.add("active");
        if (btnExt) btnExt.classList.remove("active");
        if (img) img.src = "assets/engine_xray_internal.jpg";
    }
}

/**
 * Toggle Subsystem Highlighting on Right X-Ray Twin
 */
function toggleSubsystemHighlight(subsystemKey, isChecked) {
    activeSubsystems[subsystemKey] = isChecked;
}

/**
 * Update Engine Thermal State from Live WebSocket Telemetry
 */
function updateEngineThermals(cht1, cht2, cht3, cht4, rpm = 2450, egt = 685, fault = "NOMINAL") {
    currentChts = [cht1 || 178, cht2 || 182, cht3 || 179, cht4 || 181];
    currentCHT = Math.max(...currentChts);
    currentRPM = rpm || 2450;
    currentEGT = egt || 685;
    activeFaultCode = fault || "NOMINAL";
}

/**
 * 60 FPS Animation Loop for Center Engine Particles & Right X-Ray Overlays
 */
function animateHeroAndXrayLoop() {
    const heroCanvas = document.getElementById("engineHeroParticleCanvas");
    const xrayCanvas = document.getElementById("engineXrayOverlayCanvas");
    const holoCanvas = document.getElementById("engineHologram3DCanvas");
    const exactCanvas = document.getElementById("exactHoloCanvas");
    const isHeroVisible = heroCanvas && heroCanvas.offsetParent !== null;
    const isXrayVisible = xrayCanvas && xrayCanvas.offsetParent !== null;
    const isHoloVisible = holoCanvas && holoCanvas.offsetParent !== null && heroEngineMode === "hologram";
    const isExactHoloVisible = exactCanvas && exactCanvas.offsetParent !== null && heroEngineMode === "exact-holo";

    if (!isHeroVisible && !isXrayVisible && !isHoloVisible && !isExactHoloVisible) {
        setTimeout(() => requestAnimationFrame(animateHeroAndXrayLoop), 1000);
        return;
    }

    if (isHeroVisible) renderCenterEngineParticles();
    renderRightXrayHighlights();
    if (isHoloVisible) {
        renderEngineHologram3D();
    }
    if (isExactHoloVisible && typeof renderExactHolo3D === "function") {
        renderExactHolo3D();
    }
    requestAnimationFrame(animateHeroAndXrayLoop);
}

function renderCenterEngineParticles() {
    const canvas = document.getElementById("engineHeroParticleCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const speedFactor = Math.max(0.5, currentRPM / 2450.0);
    const now = performance.now() * 0.001;

    // 1. Animate Left Cyan Air Inlet Laminar Stream Particles
    ctx.save();
    inletParticles.forEach(p => {
        p.x += p.vx * speedFactor;
        if (p.x > 178) {
            p.x = 5;
            p.y = 118 + (Math.random() - 0.5) * 60;
        }
        // Converge slightly toward compressor inlet center (x=175, y=124)
        p.y += (124 - p.y) * 0.025;

        const grad = ctx.createLinearGradient(p.x - 18, p.y, p.x + 4, p.y);
        grad.addColorStop(0, "rgba(0, 212, 255, 0)");
        grad.addColorStop(1, `rgba(0, 240, 255, ${p.alpha})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = p.size;
        ctx.beginPath();
        ctx.moveTo(p.x - 18, p.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
    });
    ctx.restore();

    // 2. Animate Right Fiery Orange-Red Exhaust Plume Particles
    ctx.save();
    const isHot = currentEGT > 715 || activeFaultCode !== "NOMINAL";
    exhaustParticles.forEach(p => {
        p.x += p.vx * speedFactor * (isHot ? 1.35 : 1.0);
        p.y += p.vy;
        if (p.x > w - 10) {
            p.x = 575;
            p.y = 122 + (Math.random() - 0.5) * 32;
        }
        const progress = (p.x - 575) / 180.0;
        const alpha = Math.max(0, (1 - progress) * p.alpha);
        ctx.fillStyle = isHot
            ? `rgba(255, ${Math.floor(60 + (1 - progress) * 120)}, 20, ${alpha})`
            : `rgba(255, ${Math.floor(110 + (1 - progress) * 90)}, 30, ${alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + progress * 1.2), 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.restore();

    // 3. Internal Cutaway Cylinder Firing Pulse & Reciprocating Glow
    const pulse = (Math.sin(now * 28.0 * speedFactor) + 1) * 0.5;
    const cylPositions = [
        { x: 356, y: 142, cht: currentChts[0], label: "CYL-1" },
        { x: 418, y: 126, cht: currentChts[1], label: "CYL-2" },
        { x: 472, y: 128, cht: currentChts[2], label: "CYL-3" },
        { x: 520, y: 132, cht: currentChts[3], label: "CYL-4" },
    ];

    cylPositions.forEach((c, idx) => {
        const isFaultCyl = c.cht > 195 || (activeFaultCode !== "NOMINAL" && idx === 1);
        const radius = isFaultCyl ? 34 + pulse * 8 : 18 + pulse * 4;
        const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, radius);
        if (isFaultCyl) {
            g.addColorStop(0, `rgba(255, 25, 65, ${0.55 + pulse * 0.3})`);
            g.addColorStop(0.5, "rgba(255, 110, 0, 0.35)");
            g.addColorStop(1, "rgba(255, 0, 0, 0)");
        } else {
            g.addColorStop(0, `rgba(0, 225, 255, ${0.15 + pulse * 0.12})`);
            g.addColorStop(1, "rgba(0, 212, 255, 0)");
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(c.x, c.y, radius, 0, Math.PI * 2);
        ctx.fill();

        if (isFaultCyl) {
            ctx.strokeStyle = "rgba(255, 23, 68, 0.9)";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(c.x, c.y, 22 + (now * 18) % 16, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 10px 'Share Tech Mono', monospace";
            ctx.fillText(`⚠ ${c.label}: ${c.cht.toFixed(0)}°C`, c.x - 32, c.y - 26);
        }
    });

    // 4. If X-Ray Scanner is partially active (1% - 99%), draw vertical laser scanline
    if (xrayBlendRatio > 0.01 && xrayBlendRatio < 0.99) {
        const scanX = (w * 0.15) + ((now * 140) % (w * 0.7));
        const scanGrad = ctx.createLinearGradient(scanX - 15, 0, scanX + 15, 0);
        scanGrad.addColorStop(0, "rgba(0, 240, 255, 0)");
        scanGrad.addColorStop(0.5, "rgba(0, 240, 255, 0.65)");
        scanGrad.addColorStop(1, "rgba(0, 240, 255, 0)");
        ctx.fillStyle = scanGrad;
        ctx.fillRect(scanX - 15, 10, 30, h - 20);
    }
}

/**
 * Render Interactive Subsystem Target Highlights on Right X-Ray View
 */
function renderRightXrayHighlights() {
    const canvas = document.getElementById("xraySubsystemCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const now = performance.now() * 0.003;
    const pulse = (Math.sin(now) + 1) * 0.5;

    // Coordinates cleanly framed inside enlarged w=360, h=212 above bottom telemetry bar (y=36..148)
    const markers = rightTwinViewMode === "internal"
        ? {
            block:       { x: 180, y: 92,  r: 36, color: "#00d4ff", label: "BLOCK" },
            pistons:     { x: 168, y: 96,  r: 20, color: "#ff9100", label: "PISTONS" },
            crankshaft:  { x: 144, y: 128, r: 16, color: "#ffab00", label: "CRANK" },
            camshaft:    { x: 204, y: 78,  r: 15, color: "#00e5ff", label: "CAM" },
            turbo:       { x: 262, y: 92,  r: 22, color: "#ff3d00", label: "TURBO" },
            intake:      { x: 188, y: 46,  r: 18, color: "#00e676", label: "INTERCOOLER" },
            exhaust:     { x: 222, y: 136, r: 21, color: "#ff5252", label: "EXHAUST" },
            lubrication: { x: 118, y: 134, r: 16, color: "#ffd600", label: "OIL SUMP" },
            fuel:        { x: 196, y: 68,  r: 15, color: "#00b0ff", label: "EFI RAIL" },
            sensors:     { x: 92,  y: 90,  r: 16, color: "#e040fb", label: "FADEC SENS" },
        }
        : {
            block:       { x: 220, y: 92,  r: 24, color: "#00d4ff", label: "ENGINE BAY" },
            pistons:     { x: 216, y: 96,  r: 17, color: "#ff9100", label: "CORE" },
            crankshaft:  { x: 238, y: 92,  r: 15, color: "#ffab00", label: "DRIVETRAIN" },
            camshaft:    { x: 206, y: 82,  r: 14, color: "#00e5ff", label: "VALVETRAIN" },
            turbo:       { x: 252, y: 88,  r: 17, color: "#ff3d00", label: "TURBO" },
            intake:      { x: 226, y: 70,  r: 15, color: "#00e676", label: "NACA INLET" },
            exhaust:     { x: 274, y: 86,  r: 17, color: "#ff5252", label: "PROP & EXH" },
            lubrication: { x: 200, y: 104, r: 14, color: "#ffd600", label: "OIL COOLER" },
            fuel:        { x: 166, y: 96,  r: 20, color: "#00b0ff", label: "FUEL TANK" },
            sensors:     { x: 76,  y: 124, r: 17, color: "#e040fb", label: "EO/IR & INS" },
        };

    Object.keys(activeSubsystems).forEach(key => {
        if (!activeSubsystems[key] || !markers[key]) return;
        const m = markers[key];

        // Outer subtle reticle ring
        ctx.save();
        ctx.strokeStyle = m.color;
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.58 + pulse * 0.34;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r + pulse * 3, 0, Math.PI * 2);
        ctx.stroke();

        // Inner glow fill
        const g = ctx.createRadialGradient(m.x, m.y, 1, m.x, m.y, m.r);
        g.addColorStop(0, m.color + "44");
        g.addColorStop(1, m.color + "00");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();

        // High-contrast label tag framed inside canvas bounds
        ctx.font = "bold 9.5px 'Share Tech Mono', monospace";
        const labelX = Math.max(8, Math.min(w - 72, m.x - m.r * 0.65));
        const labelY = Math.max(14, m.y - m.r - 4);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(4, 7, 15, 0.92)";
        ctx.strokeText(m.label, labelX, labelY);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(m.label, labelX, labelY);
        ctx.restore();
    });
}

/**
 * Interactive 360° Rotax 914 F 3D Engine Hologram Projection (Zero WebGL dependency)
 */
function syncDashboardHoloCanvasSize() {
    const stage = document.getElementById("holoEngineStage");
    const canvas = document.getElementById("engineHologram3DCanvas");
    if (!stage || !canvas) return null;
    const cssW = stage.clientWidth || 720;
    const cssH = stage.clientHeight || 268;
    const dpr = Math.max(cssW, cssH) > 850 ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
    }
    return { canvas, dpr, cssW, cssH };
}

function initEngineHologram3D() {
    const canvas = document.getElementById("engineHologram3DCanvas");
    if (!canvas) return;
    if (!holoInitialized) {
        holoInitialized = true;

        canvas.addEventListener("pointerdown", (e) => {
            DashboardHoloState.isDragging = true;
            DashboardHoloState.lastX = e.clientX;
            DashboardHoloState.lastY = e.clientY;
            try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        });

        canvas.addEventListener("pointermove", (e) => {
            if (!DashboardHoloState.isDragging) return;
            const dx = e.clientX - DashboardHoloState.lastX;
            const dy = e.clientY - DashboardHoloState.lastY;
            DashboardHoloState.lastX = e.clientX;
            DashboardHoloState.lastY = e.clientY;
            DashboardHoloState.targetYaw += dx * 0.011;
            DashboardHoloState.targetPitch = Math.max(-0.55, Math.min(1.15, DashboardHoloState.targetPitch + dy * 0.008));
        });

        const stopDrag = (e) => {
            DashboardHoloState.isDragging = false;
            try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
        };
        canvas.addEventListener("pointerup", stopDrag);
        canvas.addEventListener("pointercancel", stopDrag);

        canvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            const nextZoom = DashboardHoloState.targetZoom - Math.sign(e.deltaY) * 0.09;
            DashboardHoloState.targetZoom = Math.max(0.68, Math.min(1.85, nextZoom));
        }, { passive: false });

        window.addEventListener("resize", () => {
            if (heroEngineMode === "hologram") {
                syncDashboardHoloCanvasSize();
            }
        });
    }
    syncDashboardHoloCanvasSize();
}

function setDashboardHoloTheme(theme) {
    DashboardHoloState.theme = theme === "thermal" ? "thermal" : "cyber";
    const btnC = document.getElementById("btnHoloCyberView");
    const btnT = document.getElementById("btnHoloThermalView");
    if (btnC) btnC.classList.toggle("active", DashboardHoloState.theme === "cyber");
    if (btnT) btnT.classList.toggle("active", DashboardHoloState.theme === "thermal");

    const badgeTxt = document.getElementById("holoStageBadgeText");
    if (badgeTxt) {
        badgeTxt.textContent = DashboardHoloState.theme === "thermal"
            ? "ROTAX 914 F // THERMAL IR 3D"
            : "ROTAX 914 F // LIVE 3D";
    }
}

function toggleDashboardHoloOrbit() {
    DashboardHoloState.autoOrbit = !DashboardHoloState.autoOrbit;
    const btn = document.getElementById("btnHoloAutoOrbit");
    if (btn) {
        btn.classList.toggle("active", DashboardHoloState.autoOrbit);
        btn.textContent = DashboardHoloState.autoOrbit ? "🔄 Orbit" : "⏸ Paused";
    }
}

function toggleDashboardHoloLabels() {
    DashboardHoloState.showLabels = !DashboardHoloState.showLabels;
    const btn = document.getElementById("btnHoloLabelsToggle");
    if (btn) btn.classList.toggle("active", DashboardHoloState.showLabels);
}

function setDashboardHoloFocus(partKey) {
    DashboardHoloState.focusPart = partKey || "all";
    document.querySelectorAll(".holo-focus-pill").forEach(el => {
        el.classList.toggle("active", el.getAttribute("data-holo-focus") === DashboardHoloState.focusPart);
    });
    const chipEl = document.getElementById("holoActivePartText");
    if (chipEl) {
        const focusTextMap = {
            all: "Full Assembly · Click any Focus pill or drag to orbit",
            compressor: "Garrett T25 Compressor · 1,185 hPa MAP · Click Spec ↗",
            intercooler: "Cross-Flow Intercooler · 42°C Charge Out · Click Spec ↗",
            core: "4-Cyl Boxer Core & Crank · Click for Full CAD Spec ↗",
            exhaust: "Inconel 625 Exhaust & Turbine · 18,200 RPM · Click Spec ↗",
        };
        chipEl.textContent = focusTextMap[DashboardHoloState.focusPart] || focusTextMap.all;
    }
}
window.DashboardHoloState = DashboardHoloState;

function toggleDashboardHoloFullscreen() {
    const stage = document.getElementById("holoEngineStage");
    const btn = document.getElementById("btnHoloFullscreen");
    if (!stage) return;
    DashboardHoloState.isFullscreen = !DashboardHoloState.isFullscreen;
    stage.classList.toggle("holo-fullscreen", DashboardHoloState.isFullscreen);
    if (btn) {
        btn.classList.toggle("active", DashboardHoloState.isFullscreen);
        btn.textContent = DashboardHoloState.isFullscreen ? "✕ Close Full" : "⛶ Expand";
    }
    setTimeout(syncDashboardHoloCanvasSize, 40);
}

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && DashboardHoloState.isFullscreen) {
        toggleDashboardHoloFullscreen();
    }
});

function resetDashboardHoloView() {
    DashboardHoloState.targetYaw = -0.22;
    DashboardHoloState.targetPitch = 0.15;
    DashboardHoloState.targetZoom = 1.0;
    DashboardHoloState.autoOrbit = true;
    const btn = document.getElementById("btnHoloAutoOrbit");
    if (btn) {
        btn.classList.add("active");
        btn.textContent = "🔄 Orbit";
    }
    setDashboardHoloFocus("all");
}

function setExplodedViewDistance(ratio) {
    const pct = Math.max(0, Math.min(100, Math.round((Number(ratio) || 0) * 100)));
    const slider = document.getElementById("explodeSlider");
    if (slider) slider.value = pct;
    onExplodeSlider(pct);
}

function renderEngineHologram3D() {
    const sized = syncDashboardHoloCanvasSize();
    if (!sized) return;
    const { canvas, dpr, cssW, cssH } = sized;
    const ctx = canvas.getContext("2d");

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // Smooth camera & explode interpolation
    if (DashboardHoloState.autoOrbit && !DashboardHoloState.isDragging) {
        DashboardHoloState.targetYaw += 0.0042;
    }
    DashboardHoloState.yaw += (DashboardHoloState.targetYaw - DashboardHoloState.yaw) * 0.14;
    DashboardHoloState.pitch += (DashboardHoloState.targetPitch - DashboardHoloState.pitch) * 0.14;
    DashboardHoloState.zoom += (DashboardHoloState.targetZoom - DashboardHoloState.zoom) * 0.14;
    currentExplode += (targetExplode - currentExplode) * 0.10;

    const speedFactor = Math.max(0.45, currentRPM / 2450.0);
    DashboardHoloState.crankAngle += 0.135 * speedFactor;
    DashboardHoloState.scanPhase += 0.03;

    const now = performance.now() * 0.001;
    const exp = currentExplode;
    const cosY = Math.cos(DashboardHoloState.yaw);
    const sinY = Math.sin(DashboardHoloState.yaw);
    const cosX = Math.cos(DashboardHoloState.pitch);
    const sinX = Math.sin(DashboardHoloState.pitch);

    // Auto-fit full turbo-boxer engine strictly within unobstructed stage region between HUD bars
    const topHud = document.querySelector("#holoEngineStage .holo-hud-topbar");
    const botHud = document.querySelector("#holoEngineStage .holo-hud-bottombar");
    const topPad = (topHud ? topHud.offsetHeight : 32) + (DashboardHoloState.showLabels ? 22 : 8);
    const botPad = (botHud ? botHud.offsetHeight : 32) + (DashboardHoloState.showLabels ? 22 : 8);
    const availW = Math.max(180, cssW - 24);
    const availH = Math.max(110, cssH - topPad - botPad);

    const fitW = 420 + exp * 125;
    const fitH = 220 + exp * 88;
    const baseScale = Math.min(availW / fitW, availH / fitH) * 0.96 * DashboardHoloState.zoom;
    const camDist = 520;
    const originX = cssW * 0.50;
    const originY = topPad + availH * 0.50;

    const focus = DashboardHoloState.focusPart;
    const partAlpha = (partKey) => (focus === "all" || focus === partKey ? 1.0 : 0.22);

    function project(x, y, z) {
        const x1 = x * cosY - z * sinY;
        const z1 = x * sinY + z * cosY;
        const y2 = y * cosX - z1 * sinX;
        const z2 = y * sinX + z1 * cosX;
        const persp = camDist / Math.max(130, camDist + z2);
        return [
            originX + x1 * persp * baseScale,
            originY + y2 * persp * baseScale,
            z2,
            persp * baseScale,
        ];
    }

    function evalCubicBezier(p0, p1, p2, p3, t) {
        const u = 1 - t;
        const tt = t * t;
        const uu = u * u;
        const uuu = uu * u;
        const ttt = tt * t;
        return [
            uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
            uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
            uuu * p0[2] + 3 * uu * t * p1[2] + 3 * u * tt * p2[2] + ttt * p3[2],
        ];
    }

    function evalCubicTangent(p0, p1, p2, p3, t) {
        const u = 1 - t;
        const dx = 3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]);
        const dy = 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]);
        const dz = 3 * u * u * (p1[2] - p0[2]) + 6 * u * t * (p2[2] - p1[2]) + 3 * t * t * (p3[2] - p2[2]);
        const len = Math.hypot(dx, dy, dz) || 1;
        return [dx / len, dy / len, dz / len];
    }

    function cross3(a, b) {
        return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    }

    function norm3(v) {
        const l = Math.hypot(v[0], v[1], v[2]) || 1;
        return [v[0] / l, v[1] / l, v[2] / l];
    }

    function strokePts(pts, closed = false) {
        if (!pts.length) return;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        if (closed) ctx.closePath();
        ctx.stroke();
    }

    // Builds and renders a quad-grid 3D swept mesh tube along an arbitrary point array + radius function
    function drawQuadMeshPath(centerPts, radiusFn, radialSegs, wireColor, glowColor, fillColor, matTag = "comp") {
        if (centerPts.length < 2) return;
        const rings = [];
        let prevN = null;

        for (let i = 0; i < centerPts.length; i++) {
            const p = centerPts[i];
            const pNext = centerPts[Math.min(centerPts.length - 1, i + 1)];
            const pPrev = centerPts[Math.max(0, i - 1)];
            const T = norm3([pNext[0] - pPrev[0], pNext[1] - pPrev[1], pNext[2] - pPrev[2]]);

            let N;
            if (!prevN) {
                const up = Math.abs(T[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0];
                N = norm3(cross3(T, up));
            } else {
                const dotTN = prevN[0] * T[0] + prevN[1] * T[1] + prevN[2] * T[2];
                N = norm3([prevN[0] - dotTN * T[0], prevN[1] - dotTN * T[1], prevN[2] - dotTN * T[2]]);
            }
            prevN = N;
            const B = norm3(cross3(T, N));
            const r = radiusFn(i / (centerPts.length - 1), i);

            const ring2D = [];
            for (let k = 0; k < radialSegs; k++) {
                const a = (k / radialSegs) * Math.PI * 2;
                const ca = Math.cos(a) * r;
                const sa = Math.sin(a) * r;
                ring2D.push(project(
                    p[0] + N[0] * ca + B[0] * sa,
                    p[1] + N[1] * ca + B[1] * sa,
                    p[2] + N[2] * ca + B[2] * sa
                ));
            }
            rings.push(ring2D);
        }

        ctx.save();
        // Batched translucent volumetric shell fill (1 path call)
        if (fillColor) {
            ctx.fillStyle = fillColor;
            ctx.beginPath();
            for (let i = 0; i < rings.length - 1; i++) {
                const r0 = rings[i];
                const r1 = rings[i + 1];
                for (let k = 0; k < radialSegs; k++) {
                    const kn = (k + 1) % radialSegs;
                    ctx.moveTo(r0[k][0], r0[k][1]);
                    ctx.lineTo(r0[kn][0], r0[kn][1]);
                    ctx.lineTo(r1[kn][0], r1[kn][1]);
                    ctx.lineTo(r1[k][0], r1[k][1]);
                }
            }
            ctx.fill();
        }

        // Batched wireframe rings + longitudinal stringers (zero slow shadowBlur Gaussian passes)
        ctx.shadowBlur = 0;
        ctx.beginPath();
        for (let i = 0; i < rings.length; i++) {
            const ring = rings[i];
            ctx.moveTo(ring[0][0], ring[0][1]);
            for (let k = 1; k < ring.length; k++) ctx.lineTo(ring[k][0], ring[k][1]);
            ctx.closePath();
        }
        for (let k = 0; k < radialSegs; k++) {
            ctx.moveTo(rings[0][k][0], rings[0][k][1]);
            for (let i = 1; i < rings.length; i++) ctx.lineTo(rings[i][k][0], rings[i][k][1]);
        }

        // Soft outer glow pass + sharp crisp neon wireframe core pass
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = 2.1;
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * 0.24;
        ctx.stroke();

        ctx.globalAlpha = prevA;
        ctx.strokeStyle = wireColor;
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.restore();
    }

    function drawBezierTube(p0, p1, p2, p3, steps, rStart, rEnd, radialSegs, wireColor, glowColor, fillColor, matTag = "comp") {
        const pts = [];
        for (let i = 0; i <= steps; i++) {
            pts.push(evalCubicBezier(p0, p1, p2, p3, i / steps));
        }
        drawQuadMeshPath(pts, (t) => rStart + (rEnd - rStart) * t, radialSegs, wireColor, glowColor, fillColor, matTag);
    }

    function drawWireBox(cx, cy, cz, hx, hy, hz, wireColor, glowColor, fillColor, matTag = "block") {
        const corners = [
            project(cx - hx, cy - hy, cz - hz),
            project(cx + hx, cy - hy, cz - hz),
            project(cx + hx, cy + hy, cz - hz),
            project(cx - hx, cy + hy, cz - hz),
            project(cx - hx, cy - hy, cz + hz),
            project(cx + hx, cy - hy, cz + hz),
            project(cx + hx, cy + hy, cz + hz),
            project(cx - hx, cy + hy, cz + hz),
        ];
        ctx.save();
        if (fillColor) {
            ctx.fillStyle = fillColor;
            ctx.beginPath();
            [[0, 1, 2, 3], [4, 5, 6, 7], [0, 4, 5, 1]].forEach(([a, b, c, d]) => {
                ctx.moveTo(corners[a][0], corners[a][1]);
                ctx.lineTo(corners[b][0], corners[b][1]);
                ctx.lineTo(corners[c][0], corners[c][1]);
                ctx.lineTo(corners[d][0], corners[d][1]);
                ctx.closePath();
            });
            ctx.fill();
        }
        ctx.shadowBlur = 0;
        ctx.beginPath();
        [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([a, b]) => {
            ctx.moveTo(corners[a][0], corners[a][1]);
            ctx.lineTo(corners[b][0], corners[b][1]);
        });
        const prevA = ctx.globalAlpha;
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = prevA * 0.24;
        ctx.stroke();

        ctx.globalAlpha = prevA;
        ctx.strokeStyle = wireColor;
        ctx.lineWidth = 1.0;
        ctx.stroke();
        ctx.restore();
    }

    const isThermalOnly = DashboardHoloState.theme === "thermal";
    // Signature AeroTwin Holo Blue-Gold Palette: Electric Cyan-Blue Cold Intake -> Golden-Amber & Copper Turbine
    const coldWire = isThermalOnly ? "rgba(255, 175, 65, 0.72)" : "rgba(40, 212, 255, 0.88)";
    const coldGlow = isThermalOnly ? "#ff9100" : "#00f0ff";
    const coldFill = isThermalOnly ? "rgba(255, 120, 20, 0.06)" : "rgba(0, 212, 255, 0.068)";
    const hotWire = currentEGT > 720 || activeFaultCode !== "NOMINAL"
        ? "rgba(255, 72, 40, 0.94)"
        : "rgba(255, 175, 45, 0.92)";
    const hotGlow = "#ff6a00";
    const hotFill = "rgba(255, 145, 35, 0.09)";

    // Concentric Hologram Radar Reticle behind 3D Engine (Cyan Outer + Subtle Gold Inner)
    ctx.save();
    ctx.strokeStyle = isThermalOnly ? "rgba(255, 145, 0, 0.14)" : "rgba(0, 212, 255, 0.14)";
    ctx.lineWidth = 1;
    const reticleR = Math.min(availW, availH) * 0.44;
    ctx.beginPath();
    ctx.arc(originX, originY, reticleR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(245, 183, 66, 0.10)";
    ctx.beginPath();
    ctx.arc(originX, originY, reticleR * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const hoverY = Math.sin(now * 1.9) * 2.2;

    // 3D Toothed Meshing Gear Helper
    function drawGear3D(gx, gy, gz, radius, teeth, rotAngle, wireCol, glowCol) {
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = wireCol;
        ctx.lineWidth = 1.15;
        const innerPts = [];
        const outerPts = [];
        const total = teeth * 2;
        for (let i = 0; i < total; i++) {
            const a = rotAngle + (i / total) * Math.PI * 2;
            const r = i % 2 === 0 ? radius : radius * 0.78;
            outerPts.push(project(gx + Math.cos(a) * r, gy + Math.sin(a) * r, gz));
            innerPts.push(project(gx + Math.cos(a) * (radius * 0.44), gy + Math.sin(a) * (radius * 0.44), gz));
        }
        strokePts(outerPts, true);
        strokePts(innerPts, true);
        const hubPt = project(gx, gy, gz);
        ctx.fillStyle = glowCol;
        ctx.beginPath();
        ctx.arc(hubPt[0], hubPt[1], 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    ctx.globalCompositeOperation = "lighter";

    // =========================================================================
    // 1. LEFT VOLUMETRIC COLD AIR INTAKE PLUME + GARRETT COMPRESSOR ASSEMBLY
    // =========================================================================
    const compAlpha = partAlpha("compressor");
    const compX = -114 - exp * 46;
    const compY = hoverY + 4;
    const compZ = 4;

    ctx.save();
    ctx.globalAlpha = compAlpha;
    ctx.shadowBlur = 0;
    for (let s = 0; s < 14; s++) {
        const ang = (s / 14) * Math.PI * 2 + now * 0.75;
        const spreadR = 28 + (s % 3) * 12;
        const startY = compY + Math.sin(ang) * spreadR * 1.1;
        const startZ = compZ + Math.cos(ang) * spreadR * 1.1;
        const endY = compY + Math.sin(ang + 0.45) * 10;
        const endZ = compZ + Math.cos(ang + 0.45) * 10;

        const streamPts = [];
        for (let k = 0; k <= 14; k++) {
            const p = evalCubicBezier(
                [compX - 96, startY, startZ],
                [compX - 54, startY * 0.8 + endY * 0.2, startZ * 0.8],
                [compX - 28, endY, endZ],
                [compX - 10, endY, endZ],
                k / 14
            );
            streamPts.push(project(p[0], p[1], p[2]));
        }
        ctx.strokeStyle = isThermalOnly
            ? `rgba(255, 180, 70, ${0.15 + (s % 2) * 0.14})`
            : `rgba(56, 224, 255, ${0.24 + (s % 3) * 0.14})`;
        ctx.lineWidth = s % 3 === 0 ? 1.8 : 1.0;
        strokePts(streamPts, false);

        const ptPhase = (now * 1.45 * speedFactor + s * 0.19) % 1;
        const dot3 = evalCubicBezier(
            [compX - 96, startY, startZ],
            [compX - 54, startY * 0.8 + endY * 0.2, startZ * 0.8],
            [compX - 28, endY, endZ],
            [compX - 10, endY, endZ],
            ptPhase
        );
        const dot2 = project(dot3[0], dot3[1], dot3[2]);
        ctx.fillStyle = isThermalOnly ? "rgba(254, 243, 199, 0.90)" : "rgba(186, 245, 255, 0.94)";
        ctx.beginPath();
        ctx.arc(dot2[0], dot2[1], 1.8, 0, Math.PI * 2);
        ctx.fill();
    }

    const compScrollPts = [];
    for (let i = 0; i <= 20; i++) {
        const a = -0.3 + (i / 20) * Math.PI * 1.65;
        compScrollPts.push([
            compX + 10,
            compY + Math.sin(a) * 26,
            compZ + Math.cos(a) * 26,
        ]);
    }
    drawQuadMeshPath(compScrollPts, (t) => 7 + t * 8.5, 10, coldWire, coldGlow, coldFill, "comp");
    drawQuadMeshPath(
        [[compX - 24, compY, compZ], [compX - 10, compY, compZ], [compX + 6, compY, compZ]],
        (t) => 22 - t * 6,
        12,
        coldWire,
        coldGlow,
        coldFill,
        "comp"
    );

    ctx.strokeStyle = "#c8f8ff";
    ctx.lineWidth = 1.6;
    const impHub = project(compX - 12, compY, compZ);
    for (let b = 0; b < 10; b++) {
        const ang = DashboardHoloState.crankAngle * 2.1 + (b / 10) * Math.PI * 2;
        const mid = project(compX - 16, compY + Math.sin(ang) * 9, compZ + Math.cos(ang) * 9);
        const tip = project(compX - 8, compY + Math.sin(ang + 0.35) * 16, compZ + Math.cos(ang + 0.35) * 16);
        ctx.beginPath();
        ctx.moveTo(impHub[0], impHub[1]);
        ctx.lineTo(mid[0], mid[1]);
        ctx.lineTo(tip[0], tip[1]);
        ctx.stroke();
    }
    ctx.restore();

    // =========================================================================
    // 2. TOP INTERCOOLER, COOLING FINS & LIVE CHARGE PIPE AIRFLOW PULSES
    // =========================================================================
    const icAlpha = partAlpha("intercooler");
    const icY = hoverY - 70 - exp * 42;
    const icHalfW = 54;

    ctx.save();
    ctx.globalAlpha = icAlpha;
    drawWireBox(0, icY, 0, icHalfW, 14, 22, coldWire, coldGlow, coldFill, "intercooler");
    drawWireBox(-icHalfW - 8, icY + 2, 0, 8, 12, 18, coldWire, coldGlow, coldFill, "intercooler");
    drawWireBox(icHalfW + 8, icY + 2, 0, 8, 12, 18, coldWire, coldGlow, coldFill, "intercooler");

    ctx.strokeStyle = coldWire;
    ctx.lineWidth = 0.75;
    for (let yOff = -10; yOff <= 10; yOff += 4) {
        const pL = project(-icHalfW, icY + yOff, 22);
        const pR = project(icHalfW, icY + yOff, 22);
        const pLB = project(-icHalfW, icY + yOff, -22);
        const pRB = project(icHalfW, icY + yOff, -22);
        ctx.beginPath();
        ctx.moveTo(pL[0], pL[1]);
        ctx.lineTo(pR[0], pR[1]);
        ctx.moveTo(pLB[0], pLB[1]);
        ctx.lineTo(pRB[0], pRB[1]);
        ctx.stroke();

        // Live cooled charge packets gliding through intercooler horizontal fin channels
        const finPulseX = -icHalfW + (((now * 68 * speedFactor + (yOff + 10) * 6) % (icHalfW * 2)));
        const finPt = project(finPulseX, icY + yOff, 14);
        ctx.fillStyle = "rgba(125, 249, 255, 0.85)";
        ctx.beginPath();
        ctx.arc(finPt[0], finPt[1], 1.5, 0, Math.PI * 2);
        ctx.fill();
    }
    for (let xOff = -44; xOff <= 44; xOff += 11) {
        const pT = project(xOff, icY - 14, 22);
        const pB = project(xOff, icY + 14, 22);
        ctx.beginPath();
        ctx.moveTo(pT[0], pT[1]);
        ctx.lineTo(pB[0], pB[1]);
        ctx.stroke();
    }

    const leftPipePts = [
        [compX + 12, compY - 22, compZ],
        [compX + 10, compY - 62, compZ],
        [-84 - exp * 20, icY - 8, 0],
        [-icHalfW - 14, icY + 2, 0],
    ];
    drawBezierTube(...leftPipePts, 18, 10.5, 11.0, 10, coldWire, coldGlow, coldFill, "hose");

    const rightPipePts = [
        [icHalfW + 14, icY + 2, 0],
        [82 + exp * 16, icY - 4, 4],
        [78 + exp * 14, hoverY - 40, 12],
        [52, hoverY - 20, 14],
    ];
    drawBezierTube(...rightPipePts, 18, 10.5, 9.5, 10, coldWire, coldGlow, coldFill, "hose");

    // Animated compressed air pulses moving UP left pipe and DOWN right pipe into intake plenum
    for (let k = 0; k < 4; k++) {
        const tL = (now * 1.15 * speedFactor + k * 0.25) % 1;
        const pL3 = evalCubicBezier(...leftPipePts, tL);
        const pL2 = project(pL3[0], pL3[1], pL3[2]);
        ctx.shadowBlur = 0;
        ctx.fillStyle = isThermalOnly ? "#f5b742" : "#7dd3fc";
        ctx.beginPath();
        ctx.arc(pL2[0], pL2[1], 2.4, 0, Math.PI * 2);
        ctx.fill();

        const tR = (now * 1.15 * speedFactor + k * 0.25 + 0.12) % 1;
        const pR3 = evalCubicBezier(...rightPipePts, tR);
        const pR2 = project(pR3[0], pR3[1], pR3[2]);
        ctx.fillStyle = "#f5b742";
        ctx.beginPath();
        ctx.arc(pR2[0], pR2[1], 2.2, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // =========================================================================
    // 3. CENTRAL ENGINE CORE (TIMING GEARS, VALVETRAIN, SPARK COMBUSTION, PISTONS & CRANK)
    // =========================================================================
    const coreAlpha = partAlpha("core");
    const blockExpY = hoverY;
    const crankY = blockExpY + 24 + exp * 22;
    const camY = blockExpY - 24 - exp * 12;

    ctx.save();
    ctx.globalAlpha = coreAlpha;

    // Outer translucent engine block shell + top fuel/oil braided hoses
    drawWireBox(-2, blockExpY + 8, 0, 56, 28, 28, coldWire, coldGlow, coldFill, "block");
    drawBezierTube(
        [compX + 32, blockExpY - 4, 24],
        [-32, blockExpY - 26, 30],
        [16, blockExpY - 24, 30],
        [58, blockExpY - 8, 22],
        16,
        3.0,
        3.0,
        7,
        coldWire,
        coldGlow,
        null,
        "hose"
    );

    // Meshed Synchronized Timing Gears (Lower Left Crank Flywheel Cog + Cam Idler Cog)
    drawGear3D(-50 - exp * 12, crankY, 12, 16, 14, DashboardHoloState.crankAngle, hotWire, hotGlow);
    drawGear3D(-36 - exp * 10, crankY - 20, 12, 10, 9, -DashboardHoloState.crankAngle * 1.55 + 0.2, "#ffd166", hotGlow);

    // Overhead Spinning Camshaft Rail
    const camL = project(-52, camY, 12);
    const camR = project(52, camY, 12);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(camL[0], camL[1]);
    ctx.lineTo(camR[0], camR[1]);
    ctx.stroke();

    // Multi-Throw Stepped Crankshaft + Rotating Crank-Webs
    const cMainL = project(-52, crankY, 0);
    const cMainR = project(52, crankY, 0);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffb703";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cMainL[0], cMainL[1]);
    ctx.lineTo(cMainR[0], cMainR[1]);
    ctx.stroke();

    const cylXOffsets = [-34, -11, 12, 35];
    const firingOrderOffsets = [0, Math.PI * 1.5, Math.PI * 0.5, Math.PI]; // 1-3-4-2 four-stroke cycle
    const cylCalloutPts = [];
    const exhaustPulses = [];

    cylXOffsets.forEach((cx, idx) => {
        const chtVal = currentChts[idx] || 180;
        const isFaultCyl = chtVal > 195 || (activeFaultCode !== "NOMINAL" && idx === 1);
        const cylHotWire = isFaultCyl ? "#ff2a4b" : hotWire;
        const cylHotGlow = isFaultCyl ? "#ff1744" : hotGlow;

        const cY = blockExpY - 8 - exp * (10 + (idx % 2) * 8);
        const cZ = (idx % 2 === 0 ? 12 : -10);

        drawWireBox(cx, cY, cZ, 10, 14, 13, coldWire, coldGlow, coldFill, "cyl");

        // Four-stroke cycle angle (0..4*PI) driving ignition flash + valve motion
        const cycle4 = (DashboardHoloState.crankAngle + firingOrderOffsets[idx]) % (Math.PI * 4);
        const crankTheta = DashboardHoloState.crankAngle + [0, Math.PI, Math.PI, 0][idx];
        const crankPinY = crankY + Math.sin(crankTheta) * 8.5;
        const crankPinZ = Math.cos(crankTheta) * 8.5;
        const pistonY = cY + 2 + Math.sin(crankTheta) * 8.5;

        // Power-stroke Combustion Flash + Electric Spark Plug Arc near TDC (cycle4 near 0 / 4*PI)
        const sparkWindow = cycle4 < 0.85 || cycle4 > Math.PI * 4 - 0.3;
        const exhaustWindow = cycle4 > Math.PI * 2.1 && cycle4 < Math.PI * 3.2;

        // Overhead Cam Lobe + Poppet Valve Stem actuation
        const camAngle = DashboardHoloState.crankAngle * 0.5 + firingOrderOffsets[idx];
        const lobeLift = Math.max(0, Math.sin(camAngle)) * 4.5;
        const pCam = project(cx, camY, cZ);
        const pValveTip = project(cx, cY - 12 + lobeLift, cZ);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pCam[0], pCam[1]);
        ctx.lineTo(pValveTip[0], pValveTip[1]);
        ctx.stroke();

        // Spark Plug Tower + Ignition Spark Flash
        const spBase = project(cx, cY - 14, cZ);
        const spTop = project(cx - 5, cY - 33 - exp * 14, cZ + 4);
        ctx.strokeStyle = isFaultCyl ? "#ff5252" : (sparkWindow ? "#ffffff" : "#ebd083");
        ctx.lineWidth = sparkWindow ? 2.8 : 2.1;
        ctx.beginPath();
        ctx.moveTo(spBase[0], spBase[1]);
        ctx.lineTo(spTop[0], spTop[1]);
        ctx.stroke();

        if (sparkWindow) {
            // Combustion Flame Burst right on piston crown!
            const pFlash = project(cx, pistonY - 8, cZ);
            const grad = ctx.createRadialGradient(pFlash[0], pFlash[1], 1, pFlash[0], pFlash[1], 15);
            grad.addColorStop(0, "rgba(255, 255, 220, 0.95)");
            grad.addColorStop(0.45, "rgba(255, 145, 20, 0.65)");
            grad.addColorStop(1, "rgba(255, 60, 0, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(pFlash[0], pFlash[1], 15, 0, Math.PI * 2);
            ctx.fill();
        }

        // Piston Skirt + Compression Rings + Connecting Rod -> Crank Pin
        drawQuadMeshPath(
            [[cx, pistonY - 7, cZ], [cx, pistonY + 7, cZ]],
            () => 8.4,
            10,
            cylHotWire,
            cylHotGlow,
            hotFill,
            isFaultCyl ? "fault" : "piston"
        );
        const pRingA = project(cx - 7, pistonY - 4, cZ);
        const pRingB = project(cx + 7, pistonY - 4, cZ);
        ctx.strokeStyle = "#fff3b0";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(pRingA[0], pRingA[1]);
        ctx.lineTo(pRingB[0], pRingB[1]);
        ctx.stroke();

        const pWrist = project(cx, pistonY + 4, cZ);
        const pCrankPin = project(cx, crankPinY, crankPinZ);
        const pCrankAxis = project(cx, crankY, 0);
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(pCrankAxis[0], pCrankAxis[1]);
        ctx.lineTo(pCrankPin[0], pCrankPin[1]);
        ctx.lineTo(pWrist[0], pWrist[1]);
        ctx.stroke();

        cylCalloutPts.push({ label: `CYL-${idx + 1}`, cht: chtVal, pt: spTop, hot: isFaultCyl });
        exhaustPulses.push(exhaustWindow ? (cycle4 - Math.PI * 2.1) / (Math.PI * 1.1) : ((now * 0.8 + idx * 0.25) % 1));
    });
    ctx.restore();

    // =========================================================================
    // 4. 4-TO-1 SWEEPING EXHAUST HEADERS + HOT TURBINE ROTOR + EXHAUST FLAME
    // =========================================================================
    const exhAlpha = partAlpha("exhaust");
    const turbX = 112 + exp * 46;
    const turbY = hoverY + 4;
    const turbZ = 4;

    ctx.save();
    ctx.globalAlpha = exhAlpha;

    cylXOffsets.forEach((cx, idx) => {
        const dropOffset = idx * 4.5 + exp * 15;
        const cZ = (idx % 2 === 0 ? 15 : -8);
        const hdrPts = [
            [cx, blockExpY + 8, cZ + 6],
            [cx + 2, blockExpY + 44 + dropOffset, cZ + 22],
            [42 + idx * 8, blockExpY + 58 + dropOffset, 20],
            [turbX - 18, turbY + 18, turbZ + 6],
        ];
        drawBezierTube(...hdrPts, 18, 4.8, 5.2, 8, hotWire, hotGlow, hotFill, "hot");

        // Glowing hot exhaust pulse firing down each header tube into the turbine!
        const tExh = exhaustPulses[idx] % 1;
        const pEx3 = evalCubicBezier(...hdrPts, tExh);
        const pEx2 = project(pEx3[0], pEx3[1], pEx3[2]);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffe082";
        ctx.beginPath();
        ctx.arc(pEx2[0], pEx2[1], 2.6, 0, Math.PI * 2);
        ctx.fill();
    });

    const turbScrollPts = [];
    for (let i = 0; i <= 20; i++) {
        const a = Math.PI - 0.3 + (i / 20) * Math.PI * 1.65;
        turbScrollPts.push([turbX - 10, turbY + Math.sin(a) * 25, turbZ + Math.cos(a) * 25]);
    }
    drawQuadMeshPath(turbScrollPts, (t) => 7 + t * 8, 10, hotWire, hotGlow, hotFill, "hot");
    drawQuadMeshPath(
        [[turbX - 6, turbY, turbZ], [turbX + 10, turbY, turbZ], [turbX + 24, turbY, turbZ]],
        (t) => 15 + t * 5,
        12,
        hotWire,
        hotGlow,
        hotFill,
        "hot"
    );

    ctx.strokeStyle = "#ffd166";
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.6;
    const tHub = project(turbX + 12, turbY, turbZ);
    for (let b = 0; b < 11; b++) {
        const ang = -DashboardHoloState.crankAngle * 2.3 + (b / 11) * Math.PI * 2;
        const mid = project(turbX + 10, turbY + Math.sin(ang) * 8, turbZ + Math.cos(ang) * 8);
        const tip = project(turbX + 16, turbY + Math.sin(ang - 0.35) * 15, turbZ + Math.cos(ang - 0.35) * 15);
        ctx.beginPath();
        ctx.moveTo(tHub[0], tHub[1]);
        ctx.lineTo(mid[0], mid[1]);
        ctx.lineTo(tip[0], tip[1]);
        ctx.stroke();
    }

    const isHotEgt = currentEGT > 715 || activeFaultCode !== "NOMINAL";
    const jetLen = isHotEgt ? 105 : 88;
    for (let s = 0; s < 16; s++) {
        const ang = (s / 16) * Math.PI * 2 + now * 1.4;
        const exitY = turbY + Math.sin(ang) * 11;
        const exitZ = turbZ + Math.cos(ang) * 11;
        const farSpread = 15 + Math.sin(now * 4 + s) * 7;
        const endY = turbY + Math.sin(ang * 1.2) * farSpread;
        const endZ = turbZ + Math.cos(ang * 1.2) * farSpread;

        const flamePts = [];
        for (let k = 0; k <= 12; k++) {
            const p = evalCubicBezier(
                [turbX + 18, exitY, exitZ],
                [turbX + 42, exitY, exitZ],
                [turbX + 68, endY * 0.7 + turbY * 0.3, endZ * 0.7],
                [turbX + jetLen, endY, endZ],
                k / 12
            );
            flamePts.push(project(p[0], p[1], p[2]));
        }
        ctx.strokeStyle = s % 2 === 0 ? "rgba(255, 130, 25, 0.42)" : "rgba(255, 68, 18, 0.30)";
        ctx.lineWidth = s % 3 === 0 ? 2.4 : 1.1;
        strokePts(flamePts, false);

        const emberPhase = (now * 1.95 * speedFactor + s * 0.17) % 1;
        const em3 = evalCubicBezier(
            [turbX + 18, exitY, exitZ],
            [turbX + 42, exitY, exitZ],
            [turbX + 68, endY * 0.7 + turbY * 0.3, endZ * 0.7],
            [turbX + jetLen, endY, endZ],
            emberPhase
        );
        const em2 = project(em3[0], em3[1], em3[2]);
        ctx.fillStyle = "rgba(255, 224, 130, 0.85)";
        ctx.beginPath();
        ctx.arc(em2[0], em2[1], 1.7, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    ctx.globalCompositeOperation = "source-over";

    // =========================================================================
    // 5. NON-OVERLAPPING OUTER MARGIN LEADER-LINE COMPONENT CALLOUTS
    // =========================================================================
    if (DashboardHoloState.showLabels && cssW >= 360) {
        const topLabelY = (topHud ? topHud.offsetHeight : 28) + 9;
        const botLabelY = cssH - ((botHud ? botHud.offsetHeight : 28) + 21);
        const anchors = [
            { text: "COMPRESSOR", ax: 12, ay: topLabelY, align: "left", pt3: [compX - 6, compY - 12, compZ], col: "#00f0ff" },
            { text: "INTERCOOLER", ax: cssW * 0.50, ay: topLabelY, align: "center", pt3: [0, icY - 12, 0], col: "#38bdf8" },
            { text: "VALVES & COILS", ax: cssW - 12, ay: topLabelY, align: "right", pt3: [35, blockExpY - 30, 12], col: "#00e676" },
            { text: "TIMING GEARS & CRANK", ax: 12, ay: botLabelY, align: "left", pt3: [-50 - exp * 12, crankY, 12], col: "#ffd166" },
            { text: "4-TO-1 EXHAUST", ax: cssW * 0.50, ay: botLabelY, align: "center", pt3: [26, blockExpY + 52 + exp * 12, 18], col: "#ff9100" },
            { text: "HOT TURBINE", ax: cssW - 12, ay: botLabelY, align: "right", pt3: [turbX + 8, turbY, turbZ], col: "#ff5500" },
        ];

        ctx.save();
        ctx.font = "bold 8.5px 'Share Tech Mono', Consolas, monospace";
        anchors.forEach((lbl) => {
            const pTarget = project(lbl.pt3[0], lbl.pt3[1], lbl.pt3[2]);
            const tw = Math.ceil(ctx.measureText(lbl.text).width) + 10;
            const bx = lbl.align === "left" ? lbl.ax : (lbl.align === "right" ? lbl.ax - tw : lbl.ax - tw * 0.5);
            const by = lbl.ay;
            const lx = bx + tw * 0.5;
            const ly = by < cssH * 0.5 ? by + 12 : by;

            ctx.setLineDash([2, 3]);
            ctx.strokeStyle = lbl.col;
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(pTarget[0], pTarget[1]);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.globalAlpha = 0.95;
            ctx.fillStyle = "rgba(2, 10, 22, 0.86)";
            ctx.fillRect(bx, by, tw, 12);
            ctx.strokeRect(bx, by, tw, 12);

            ctx.fillStyle = lbl.col;
            ctx.beginPath();
            ctx.arc(pTarget[0], pTarget[1], 2.2, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#e2e8f0";
            ctx.fillText(lbl.text, bx + 5, by + 9);
        });
        ctx.restore();
    }

    // Pulsing Fault Target Ring if any Cylinder Overheats
    ctx.save();
    cylCalloutPts.forEach((c) => {
        if (c.hot) {
            ctx.strokeStyle = "#ff2a4b";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(c.pt[0], c.pt[1], 7 + Math.sin(now * 8) * 2.5, 0, Math.PI * 2);
            ctx.stroke();
        }
    });
    ctx.restore();

    ctx.restore();

    const readout = document.getElementById("holoTelemetryReadout");
    if (readout) {
        const cylSummary = currentChts.map((v, i) => `C${i + 1}:${Math.round(v || 180)}°`).join(" ");
        readout.textContent = `${Math.round(currentRPM).toLocaleString()} RPM | ${cylSummary} | EGT ${Math.round(currentEGT)}°C`;
    }
}

function toggleSubsystemDrawer() {
    const body = document.getElementById("xrayInspectorBody");
    const btn = document.getElementById("btnToggleLayersDrawer");
    if (!body) return;
    const isClosed = body.classList.toggle("drawer-closed");
    if (btn) {
        btn.classList.toggle("open", !isClosed);
        btn.setAttribute("aria-expanded", String(!isClosed));
    }
}

// Export 3D engine hologram & X-ray functions globally
window.setHeroEngineMode = setHeroEngineMode;
window.onExplodeSlider = onExplodeSlider;
window.setViewMode = setViewMode;
window.toggleSubsystemHighlight = toggleSubsystemHighlight;
window.toggleSubsystemDrawer = toggleSubsystemDrawer;
window.updateEngineThermals = updateEngineThermals;
window.setDashboardHoloTheme = setDashboardHoloTheme;
window.toggleDashboardHoloOrbit = toggleDashboardHoloOrbit;
window.toggleDashboardHoloLabels = toggleDashboardHoloLabels;
window.setDashboardHoloFocus = setDashboardHoloFocus;
window.toggleDashboardHoloFullscreen = toggleDashboardHoloFullscreen;
window.resetDashboardHoloView = resetDashboardHoloView;
window.setExplodedViewDistance = setExplodedViewDistance;

window.addEventListener("DOMContentLoaded", initHeroAndXrayEngine);
