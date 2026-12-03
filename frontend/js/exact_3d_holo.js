/**
 * TWIN GCS — EXACT 3D ROTAX 914 F TURBO BOXER HOLOGRAM ENGINE (5TH OPTION)
 * =========================================================================
 * High-precision Z-sorted 3D CAD mesh modeled directly after the Studio 3D Twin
 * Rotax 914 F assembly:
 *  - Left angled Garrett compressor volute + vertical discharge boss + 12-blade impeller
 *  - Dual mandrel boost pipes with T-bolt hose clamp rings
 *  - Top 7-louver finned bar-and-plate intercooler with black chamfered end tanks
 *  - Front crankcase with recessed bronze bearing port & meshing timing gear cutaway
 *  - Open cutaway piston/conrod cylinder bore + twin tilted OHV valve-spring windows
 *  - 4 angled ceramic spark plugs, overhead fuel rail & twin braided stainless hoses
 *  - Parallel S-bend 4-into-1 exhaust headers + conical collector + molten-orange turbine
 * Supports true 360° orbit, zoom, 0–100% 3D explode, and Hologram Glass <-> Alloy 3D toggle.
 */

const ExactHoloState = {
    initialized: false,
    materialMode: "holo", // 'holo' (Volumetric Cyan/Gold Hologram Glass) | 'alloy' (Studio 3D Metal Cutaway)
    autoOrbit: true,
    showLabels: true,
    isFullscreen: false,
    yaw: -0.24,
    pitch: 0.14,
    zoom: 1.0,
    targetYaw: -0.24,
    targetPitch: 0.14,
    targetZoom: 1.0,
    explode: 0.0,
    targetExplode: 0.0,
    crankAngle: 0.0,
    isDragging: false,
    lastX: 0,
    lastY: 0,
};

function syncExactHoloCanvasSize() {
    const stage = document.getElementById("exactHoloStage");
    const canvas = document.getElementById("exactHoloCanvas");
    if (!stage || !canvas) return null;
    const cssW = stage.clientWidth || 720;
    const cssH = stage.clientHeight || 360;
    const dpr = Math.max(cssW, cssH) > 900 ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
    }
    return { canvas, dpr, cssW, cssH };
}

function initExactHolo3D() {
    const canvas = document.getElementById("exactHoloCanvas");
    if (!canvas || ExactHoloState.initialized) return;
    ExactHoloState.initialized = true;

    canvas.addEventListener("pointerdown", (e) => {
        ExactHoloState.isDragging = true;
        ExactHoloState.lastX = e.clientX;
        ExactHoloState.lastY = e.clientY;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });

    canvas.addEventListener("pointermove", (e) => {
        if (!ExactHoloState.isDragging) return;
        const dx = e.clientX - ExactHoloState.lastX;
        const dy = e.clientY - ExactHoloState.lastY;
        ExactHoloState.lastX = e.clientX;
        ExactHoloState.lastY = e.clientY;
        ExactHoloState.targetYaw += dx * 0.011;
        ExactHoloState.targetPitch = Math.max(-0.55, Math.min(1.05, ExactHoloState.targetPitch + dy * 0.008));
    });

    const endDrag = (e) => {
        ExactHoloState.isDragging = false;
        try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
    };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);

    canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        const nextZoom = ExactHoloState.targetZoom - Math.sign(e.deltaY) * 0.09;
        ExactHoloState.targetZoom = Math.max(0.68, Math.min(1.85, nextZoom));
    }, { passive: false });

    canvas.addEventListener("dblclick", resetExactHoloView);
    window.addEventListener("resize", () => {
        if (typeof heroEngineMode !== "undefined" && heroEngineMode === "exact-holo") {
            syncExactHoloCanvasSize();
        }
    });
    syncExactHoloCanvasSize();
}

function setExactHoloMaterial(matMode) {
    ExactHoloState.materialMode = matMode === "alloy" ? "alloy" : "holo";
    const btnH = document.getElementById("btnExactMatHolo");
    const btnA = document.getElementById("btnExactMatAlloy");
    const badge = document.getElementById("exactHoloBadgeText");
    if (btnH) btnH.classList.toggle("active", ExactHoloState.materialMode === "holo");
    if (btnA) btnA.classList.toggle("active", ExactHoloState.materialMode === "alloy");
    if (badge) {
        badge.textContent = ExactHoloState.materialMode === "holo"
            ? "EXACT ROTAX 914 F // 360° 3D HOLOGRAM"
            : "EXACT ROTAX 914 F // 360° STUDIO ALLOY";
    }
}

function toggleExactHoloOrbit() {
    ExactHoloState.autoOrbit = !ExactHoloState.autoOrbit;
    const btn = document.getElementById("btnExactAutoOrbit");
    if (btn) {
        btn.classList.toggle("active", ExactHoloState.autoOrbit);
        btn.textContent = ExactHoloState.autoOrbit ? "🔄 Orbit" : "⏸ Paused";
    }
}

function toggleExactHoloLabels() {
    ExactHoloState.showLabels = !ExactHoloState.showLabels;
    const btn = document.getElementById("btnExactLabelsToggle");
    if (btn) btn.classList.toggle("active", ExactHoloState.showLabels);
}

function resetExactHoloView() {
    ExactHoloState.targetYaw = -0.24;
    ExactHoloState.targetPitch = 0.14;
    ExactHoloState.targetZoom = 1.0;
    ExactHoloState.autoOrbit = true;
    const btn = document.getElementById("btnExactAutoOrbit");
    if (btn) {
        btn.classList.add("active");
        btn.textContent = "🔄 Orbit";
    }
}

function toggleExactHoloFullscreen() {
    const stage = document.getElementById("exactHoloStage");
    const btn = document.getElementById("btnExactFullscreen");
    if (!stage) return;
    ExactHoloState.isFullscreen = !ExactHoloState.isFullscreen;
    stage.classList.toggle("holo-fullscreen", ExactHoloState.isFullscreen);
    if (btn) {
        btn.classList.toggle("active", ExactHoloState.isFullscreen);
        btn.textContent = ExactHoloState.isFullscreen ? "✕ Close Full" : "⛶ Expand";
    }
    setTimeout(syncExactHoloCanvasSize, 40);
}

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && ExactHoloState.isFullscreen) {
        toggleExactHoloFullscreen();
    }
});

function renderExactHolo3D() {
    const sized = syncExactHoloCanvasSize();
    if (!sized) return;
    const { canvas, dpr, cssW, cssH } = sized;
    const ctx = canvas.getContext("2d");

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const rpm = typeof currentRPM === "number" ? currentRPM : 2450;
    const egt = typeof currentEGT === "number" ? currentEGT : 685;
    const chts = Array.isArray(currentChts) ? currentChts : [178, 182, 179, 181];
    const faultCode = typeof activeFaultCode === "string" ? activeFaultCode : "NOMINAL";

    if (ExactHoloState.autoOrbit && !ExactHoloState.isDragging) {
        ExactHoloState.targetYaw += 0.0042;
    }
    ExactHoloState.yaw += (ExactHoloState.targetYaw - ExactHoloState.yaw) * 0.14;
    ExactHoloState.pitch += (ExactHoloState.targetPitch - ExactHoloState.pitch) * 0.14;
    ExactHoloState.zoom += (ExactHoloState.targetZoom - ExactHoloState.zoom) * 0.14;
    ExactHoloState.explode += (ExactHoloState.targetExplode - ExactHoloState.explode) * 0.10;

    const speedFactor = Math.max(0.45, rpm / 2450.0);
    ExactHoloState.crankAngle += 0.14 * speedFactor;

    const now = performance.now() * 0.001;
    const exp = ExactHoloState.explode;
    const isHolo = ExactHoloState.materialMode === "holo";

    const cosY = Math.cos(ExactHoloState.yaw);
    const sinY = Math.sin(ExactHoloState.yaw);
    const cosX = Math.cos(ExactHoloState.pitch);
    const sinX = Math.sin(ExactHoloState.pitch);

    const topHud = document.querySelector("#exactHoloStage .holo-hud-topbar");
    const botHud = document.querySelector("#exactHoloStage .holo-hud-bottombar");
    const topPad = (topHud ? topHud.offsetHeight : 32) + (ExactHoloState.showLabels ? 20 : 8);
    const botPad = (botHud ? botHud.offsetHeight : 30) + (ExactHoloState.showLabels ? 20 : 8);
    const availW = Math.max(180, cssW - 20);
    const availH = Math.max(120, cssH - topPad - botPad);

    const fitW = 390 + exp * 120;
    const fitH = 225 + exp * 85;
    const baseScale = Math.min(availW / fitW, availH / fitH) * 0.96 * ExactHoloState.zoom;
    const camDist = 540;
    const originX = cssW * 0.50;
    const originY = topPad + availH * 0.50;

    function cross3(a, b) {
        return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    }
    function norm3(v) {
        const l = Math.hypot(v[0], v[1], v[2]) || 1;
        return [v[0] / l, v[1] / l, v[2] / l];
    }
    function evalBezier(p0, p1, p2, p3, t) {
        const u = 1 - t;
        const tt = t * t;
        const uu = u * u;
        return [
            uu * u * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + tt * t * p3[0],
            uu * u * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + tt * t * p3[1],
            uu * u * p0[2] + 3 * uu * t * p1[2] + 3 * u * tt * p2[2] + tt * t * p3[2],
        ];
    }

    function project(x, y, z) {
        const x1 = x * cosY - z * sinY;
        const z1 = x * sinY + z * cosY;
        const y2 = y * cosX - z1 * sinX;
        const z2 = y * sinX + z1 * cosX;
        const persp = camDist / Math.max(140, camDist + z2);
        return [
            originX + x1 * persp * baseScale,
            originY + y2 * persp * baseScale,
            z2,
            persp * baseScale,
            x1,
            y2,
        ];
    }

    const quads = [];
    const lightDir = norm3([-0.46, -0.68, -0.57]);
    const halfDir = norm3([-0.24, -0.35, -0.90]);

    // Materials carefully tuned to match uploaded image in Alloy mode OR translucent cyan/gold CAD Glass in Holo mode
    const MAT_HOLO = {
        alu:       { base: [12, 54, 92],   hi: [72, 224, 255],  edge: "82, 232, 255",  a: 0.72 },
        dark:      { base: [6, 20, 38],    hi: [36, 148, 210],  edge: "64, 216, 255",  a: 0.56 },
        block:     { base: [8, 28, 52],    hi: [46, 174, 232],  edge: "74, 228, 255",  a: 0.36 },
        cavity:    { base: [3, 12, 26],    hi: [18, 92, 152],   edge: "56, 208, 255",  a: 0.78 },
        bronze:    { base: [82, 58, 16],   hi: [248, 210, 96],  edge: "255, 226, 130", a: 0.88 },
        steel:     { base: [26, 68, 108],  hi: [130, 236, 255], edge: "120, 238, 255", a: 0.84 },
        ceramic:   { base: [120, 190, 220],hi: [236, 252, 255], edge: "200, 248, 255", a: 0.90 },
        header:    { base: [22, 74, 114],  hi: [148, 238, 255], edge: "160, 238, 255", a: 0.80 },
        turbine:   { base: [108, 56, 14],  hi: [255, 210, 95],  edge: "255, 198, 72",  a: 0.86 },
        rubber:    { base: [10, 32, 56],   hi: [48, 172, 228],  edge: "88, 224, 255",  a: 0.84 },
        fault:     { base: [125, 16, 36],  hi: [255, 96, 118],  edge: "255, 74, 96",   a: 0.92 },
    };

    const MAT_ALLOY = {
        alu:       { base: [78, 86, 98],   hi: [226, 235, 246], edge: "180, 224, 255", a: 0.96 },
        dark:      { base: [18, 22, 30],   hi: [72, 82, 98],    edge: "56, 189, 248",  a: 0.96 },
        block:     { base: [62, 70, 82],   hi: [176, 190, 206], edge: "86, 205, 248",  a: 0.56 },
        cavity:    { base: [14, 16, 22],   hi: [42, 48, 60],    edge: "245, 183, 66",  a: 0.95 },
        bronze:    { base: [92, 62, 22],   hi: [228, 178, 88],  edge: "255, 216, 128", a: 0.98 },
        steel:     { base: [104, 114, 128],hi: [242, 248, 255], edge: "215, 235, 255", a: 0.97 },
        ceramic:   { base: [182, 190, 202],hi: [255, 255, 255], edge: "225, 240, 255", a: 0.98 },
        header:    { base: [92, 98, 108],  hi: [236, 232, 224], edge: "255, 210, 150", a: 0.96 },
        turbine:   { base: [182, 54, 10],  hi: [255, 162, 38],  edge: "255, 198, 84",  a: 0.96 },
        rubber:    { base: [14, 17, 24],   hi: [58, 66, 78],    edge: "94, 160, 210",  a: 0.96 },
        fault:     { base: [132, 18, 36],  hi: [255, 84, 102],  edge: "255, 100, 118", a: 0.98 },
    };

    const pal = isHolo ? MAT_HOLO : MAT_ALLOY;

    function emitQuad(p0, p1, p2, p3, matKey = "alu", alphaScale = 1.0) {
        const e1 = [p1[4] - p0[4], p1[5] - p0[5], p1[2] - p0[2]];
        const e2 = [p3[4] - p0[4], p3[5] - p0[5], p3[2] - p0[2]];
        const n = norm3(cross3(e1, e2));
        const diff = Math.abs(n[0] * lightDir[0] + n[1] * lightDir[1] + n[2] * lightDir[2]);
        const specDot = Math.abs(n[0] * halfDir[0] + n[1] * halfDir[1] + n[2] * halfDir[2]);
        const spec = Math.pow(specDot, 16);
        const rim = Math.pow(Math.max(0, 1.0 - Math.abs(n[2])), 1.5);

        const m = pal[matKey] || pal.alu;
        const shade = 0.25 + diff * 0.75;
        const rimBoost = isHolo ? rim * 0.48 : rim * 0.22;
        const rC = Math.min(255, Math.round(m.base[0] * shade + m.hi[0] * (diff * 0.45 + spec * 0.78 + rimBoost)));
        const gC = Math.min(255, Math.round(m.base[1] * shade + m.hi[1] * (diff * 0.45 + spec * 0.78 + rimBoost)));
        const bC = Math.min(255, Math.round(m.base[2] * shade + m.hi[2] * (diff * 0.45 + spec * 0.78 + rimBoost)));
        const aVal = m.a * alphaScale;
        const edgeA = Math.min(0.95, (isHolo ? 0.34 + rim * 0.56 : 0.14 + rim * 0.34) * alphaScale);

        quads.push({
            pts: [p0, p1, p2, p3],
            z: (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25,
            fill: `rgba(${rC}, ${gC}, ${bC}, ${aVal.toFixed(3)})`,
            stroke: `rgba(${m.edge}, ${edgeA.toFixed(3)})`,
            lw: isHolo ? (rim > 0.42 ? 1.05 : 0.55) : (rim > 0.55 ? 0.85 : 0.35),
        });
    }

    function addBox(cx, cy, cz, hx, hy, hz, matKey = "alu", alphaScale = 1.0, tiltZ = 0) {
        const ct = tiltZ ? Math.cos(tiltZ) : 1;
        const st = tiltZ ? Math.sin(tiltZ) : 0;
        const rot = (dx, dy, dz) => project(cx + dx * ct - dy * st, cy + dx * st + dy * ct, cz + dz);
        const c = [
            rot(-hx, -hy, -hz), rot(hx, -hy, -hz), rot(hx, hy, -hz), rot(-hx, hy, -hz),
            rot(-hx, -hy, hz),  rot(hx, -hy, hz),  rot(hx, hy, hz),  rot(-hx, hy, hz),
        ];
        [[0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7], [1, 5, 6, 2], [4, 5, 1, 0], [3, 2, 6, 7]].forEach(([a, b, d, e]) => {
            emitQuad(c[a], c[b], c[d], c[e], matKey, alphaScale);
        });
    }

    function addTube(pts3, radiusFn, segs, matKey = "steel", capEnds = false) {
        if (pts3.length < 2) return;
        const rings = [];
        let prevN = null;
        for (let i = 0; i < pts3.length; i++) {
            const p = pts3[i];
            const pN = pts3[Math.min(pts3.length - 1, i + 1)];
            const pP = pts3[Math.max(0, i - 1)];
            const T = norm3([pN[0] - pP[0], pN[1] - pP[1], pN[2] - pP[2]]);
            let N;
            if (!prevN) {
                const up = Math.abs(T[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0];
                N = norm3(cross3(T, up));
            } else {
                const dot = prevN[0] * T[0] + prevN[1] * T[1] + prevN[2] * T[2];
                N = norm3([prevN[0] - dot * T[0], prevN[1] - dot * T[1], prevN[2] - dot * T[2]]);
            }
            prevN = N;
            const B = norm3(cross3(T, N));
            const r = typeof radiusFn === "function" ? radiusFn(i / (pts3.length - 1), i) : radiusFn;
            const ring = [];
            for (let k = 0; k < segs; k++) {
                const a = (k / segs) * Math.PI * 2;
                const ca = Math.cos(a) * r;
                const sa = Math.sin(a) * r;
                ring.push(project(p[0] + N[0] * ca + B[0] * sa, p[1] + N[1] * ca + B[1] * sa, p[2] + N[2] * ca + B[2] * sa));
            }
            rings.push(ring);
        }
        for (let i = 0; i < rings.length - 1; i++) {
            const r0 = rings[i];
            const r1 = rings[i + 1];
            for (let k = 0; k < segs; k++) {
                const kn = (k + 1) % segs;
                emitQuad(r0[k], r0[kn], r1[kn], r1[k], matKey);
            }
        }
        if (capEnds && rings.length > 1) {
            [rings[0], rings[rings.length - 1]].forEach((ring, endIdx) => {
                const ctr = project(...pts3[endIdx === 0 ? 0 : pts3.length - 1]);
                for (let k = 0; k < segs; k++) {
                    const kn = (k + 1) % segs;
                    emitQuad(ctr, ring[k], ring[kn], ctr, matKey);
                }
            });
        }
    }

    function addBezierTube(p0, p1, p2, p3, steps, rStart, rEnd, segs, matKey) {
        const pts = [];
        for (let i = 0; i <= steps; i++) pts.push(evalBezier(p0, p1, p2, p3, i / steps));
        addTube(pts, (t) => rStart + (rEnd - rStart) * t, segs, matKey);
    }

    const hoverY = isHolo ? Math.sin(now * 1.9) * 2.0 : 0;

    // -------------------------------------------------------------------------
    // 1. TOP FINNED INTERCOOLER (7 horizontal silver louvers + black end tanks)
    // -------------------------------------------------------------------------
    const icY = hoverY - 76 - exp * 38;
    const icHalfW = 50;
    addBox(0, icY - 12, 0, icHalfW, 2.2, 22, "steel"); // top rail
    addBox(0, icY + 12, 0, icHalfW, 2.2, 22, "steel"); // bottom rail
    addBox(0, icY, 0, icHalfW - 2, 10, 19, "dark");    // recessed black louver core backing
    for (let f = -9; f <= 9; f += 3.0) {
        addBox(0, icY + f, 0, icHalfW, 0.85, 22.8, "steel"); // 7 crisp horizontal aluminum louvers!
    }
    // Left & right dark chamfered end tanks + coupler necks
    addBox(-icHalfW - 7, icY + 1, 0, 7, 13.5, 20, "dark");
    addBox(icHalfW + 7, icY + 1, 0, 7, 13.5, 20, "dark");

    // -------------------------------------------------------------------------
    // 2. LEFT COMPRESSOR SNAIL VOLUTE + LOWER DISCHARGE BOSS + UP-PIPE + CLAMPS
    // -------------------------------------------------------------------------
    const compX = -108 - exp * 42;
    const compY = hoverY + 4;
    const compZ = 10;

    // Archimedean snail scroll curving ~295 degrees
    const compScroll = [];
    for (let i = 0; i <= 22; i++) {
        const t = i / 22;
        const a = -0.35 + t * Math.PI * 1.65;
        const rad = 22 + t * 5.5;
        compScroll.push([compX + 10 + t * 4, compY + Math.sin(a) * rad, compZ + Math.cos(a) * rad]);
    }
    addTube(compScroll, (t) => 8.0 + t * 8.2, 12, "alu", true);
    // Flared bellmouth compressor inlet facing left-forward
    addTube(
        [[compX - 24, compY + 1, compZ + 6], [compX - 11, compY, compZ + 3], [compX + 5, compY, compZ]],
        (t) => 22 - t * 6.5,
        14,
        "alu"
    );
    // Iconic downward vertical compressor discharge boss (lower left of snail)
    addTube(
        [[compX - 8, compY + 20, compZ + 14], [compX - 8, compY + 42, compZ + 14]],
        10.5,
        12,
        "alu",
        true
    );

    // Mandrel aluminum boost pipe UP from compressor rear to left intercooler tank + rubber clamps
    const leftUpPts = [
        [compX + 20, compY - 12, compZ - 6],
        [compX + 22, compY - 58, 0],
        [-78 - exp * 16, icY - 2, 0],
        [-icHalfW - 12, icY + 1, 0],
    ];
    addBezierTube(...leftUpPts, 16, 11.5, 11.2, 12, "steel");
    addTube([[compX + 21, compY - 26, 2], [compX + 21, compY - 34, 2]], 12.6, 12, "rubber");
    addTube([[-68 - exp * 8, icY + 1, 0], [-61 - exp * 6, icY + 1, 0]], 12.4, 12, "rubber");

    // Right return charge pipe down from right intercooler tank behind cylinders
    const rightDownPts = [
        [icHalfW + 12, icY + 1, 0],
        [78 + exp * 14, icY + 2, -4],
        [78 + exp * 12, hoverY - 40, -10],
        [52, hoverY - 24, -10],
    ];
    addBezierTube(...rightDownPts, 16, 10.5, 9.8, 12, "steel");
    addTube([[61 + exp * 4, icY + 1, 0], [68 + exp * 6, icY + 1, 0]], 11.8, 12, "rubber");

    // -------------------------------------------------------------------------
    // 3. CENTRAL CRANKCASE, LOWER-LEFT TIMING GEAR CAVITY, CUTAWAY PISTON & TWIN OHV HEADS
    // -------------------------------------------------------------------------
    const blockY = hoverY + 10;
    const crankY = blockY + 26 + exp * 18;

    // Translucent frosted aluminum crankcase frame (cutaway exposes lower gears + pistons!)
    addBox(-12, blockY + 8, -4, 56, 27, 22, "block", 1.0);
    // Lower-left circular bronze bearing hub + cutaway gear chamber
    addTube([[-64 - exp * 10, blockY + 24, 16], [-64 - exp * 10, blockY + 24, 22]], 11.5, 14, "bronze", true);
    addTube([[-64 - exp * 10, blockY + 24, 21], [-64 - exp * 10, blockY + 24, 24]], 6.8, 12, "cavity", true);

    // Cutaway Cylinder #1 (Front-Left dramatic cutaway showing piston, rings & conrod!)
    const c1X = -28;
    const c1Y = blockY - 12 - exp * 10;
    const c1Z = 16;
    const cylTilt = -0.22; // matches forward-tilted boxer cutaway angle!
    addBox(c1X, c1Y, c1Z - 4, 14, 15, 10, "alu", 0.72, cylTilt); // rear half sleeve
    for (let fy = -10; fy <= 8; fy += 4.5) {
        addBox(c1X + fy * 0.2, c1Y + fy, c1Z - 2, 16, 0.9, 13.5, "steel", 0.85, cylTilt); // cooling fins
    }
    const pistonTheta1 = ExactHoloState.crankAngle;
    const pistonOff1 = Math.sin(pistonTheta1) * 7.5;
    // Reciprocating Piston crown + compression rings + connecting rod down to crankpin
    addTube(
        [[c1X - 2, c1Y - 4 + pistonOff1, c1Z + 4], [c1X + 1, c1Y + 8 + pistonOff1, c1Z + 4]],
        9.4,
        12,
        "steel",
        true
    );
    addTube(
        [[c1X - 1.5, c1Y - 1 + pistonOff1, c1Z + 4], [c1X - 1.0, c1Y + 1.5 + pistonOff1, c1Z + 4]],
        9.9,
        12,
        "bronze"
    );
    addTube(
        [[c1X + 1, c1Y + 8 + pistonOff1, c1Z + 4], [c1X + 12, crankY, c1Z - 4]],
        2.6,
        8,
        "steel"
    );

    // Twin Tilted OHV Cylinder Heads (Middle & Front-Right showing Valve Springs inside windows!)
    const headConfigs = [
        { cx: 8,  cy: c1Y - 2 - exp * 10, cz: 19, idx: 1 },
        { cx: 42, cy: c1Y - 3 - exp * 12, cz: 17, idx: 2 },
    ];
    headConfigs.forEach((hc) => {
        const isFault = chts[hc.idx] > 195 || (faultCode !== "NOMINAL" && hc.idx === 1);
        const headMat = isFault ? "fault" : "alu";
        addBox(hc.cx, hc.cy, hc.cz - 3, 16, 15, 11, headMat, 0.92, -0.18);
        addBox(hc.cx, hc.cy + 1, hc.cz + 6, 11.5, 9.5, 4, "cavity", 0.96, -0.18); // cutaway window
        // Dual animated helical valve springs + stems inside the window
        const camLift = Math.max(0, Math.sin(ExactHoloState.crankAngle * 0.5 + hc.idx * 1.4)) * 2.5;
        [-4.5, 4.5].forEach((vx) => {
            addTube(
                [[hc.cx + vx, hc.cy - 6, hc.cz + 9], [hc.cx + vx + 1, hc.cy + 7 + camLift, hc.cz + 9]],
                2.8,
                8,
                "bronze"
            );
            addTube(
                [[hc.cx + vx, hc.cy - 8, hc.cz + 9], [hc.cx + vx + 1, hc.cy + 9 + camLift, hc.cz + 9]],
                1.1,
                6,
                "steel"
            );
        });
    });

    // Overhead Machined Fuel Rail + 4 Slanted White Ceramic Spark Plugs + Twin Braided SS Hoses
    const railY = c1Y - 22 - exp * 14;
    addTube([[-36, railY, 12], [52, railY - 1, 10]], 3.2, 10, "steel", true);
    [-22, 0, 22, 44].forEach((spx) => {
        // Slanted white ceramic spark plug pointing up-right cleanly like the photo!
        addTube([[spx - 2, railY + 8, 17], [spx + 4, railY - 7, 19]], 2.6, 8, "ceramic", true);
        addTube([[spx + 4, railY - 7, 19], [spx + 6, railY - 12, 20]], 3.1, 8, "dark", true);
    });
    // Twin braided stainless fuel/oil lines curving cleanly along front-left crankcase
    addBezierTube([compX + 34, blockY - 8, 22], [-66, blockY + 4, 28], [-44, blockY - 24, 24], [-10, railY + 2, 18], 16, 2.3, 2.3, 7, "steel");
    addBezierTube([compX + 38, blockY - 2, 20], [-62, blockY + 12, 26], [-40, blockY - 16, 22], [14, railY + 3, 18], 16, 2.1, 2.1, 7, "steel");

    // -------------------------------------------------------------------------
    // 4. 4-INTO-1 TUBULAR EXHAUST HEADERS -> CONICAL COLLECTOR -> MOLTEN TURBINE
    // -------------------------------------------------------------------------
    const turbX = 94 + exp * 44;
    const turbY = hoverY + 2;
    const turbZ = 4;

    [-26, -4, 18, 40].forEach((hx, idx) => {
        const drop = idx * 4.2 + exp * 14;
        const hPts = [
            [hx, blockY + 6, 20 - idx * 1.5],
            [hx - 2, blockY + 44 + drop, 26 - idx * 2],
            [42 + idx * 5.5, blockY + 54 + drop, 19],
            [turbX - 24, blockY + 38, 10],
        ];
        addBezierTube(...hPts, 16, 4.6, 4.8, 8, "header");
    });
    // Conical 4-to-1 collector curving straight UP into turbine bottom flange
    addTube(
        [[turbX - 28, blockY + 40, 10], [turbX - 10, blockY + 34, 8], [turbX - 4, turbY + 22, turbZ + 4]],
        (t) => 7.2 + t * 2.2,
        10,
        "header"
    );

    // Right Molten-Amber Hot Turbine Snail Housing + Exit Nozzle
    const turbScroll = [];
    for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const a = Math.PI - 0.35 + t * Math.PI * 1.65;
        turbScroll.push([turbX - 8, turbY + Math.sin(a) * 23, turbZ + Math.cos(a) * 23]);
    }
    addTube(turbScroll, (t) => 7.0 + t * 7.8, 12, "turbine", true);
    addTube(
        [[turbX - 4, turbY, turbZ], [turbX + 10, turbY, turbZ], [turbX + 24, turbY, turbZ]],
        (t) => 14 + t * 4.5,
        12,
        "turbine"
    );

    // -------------------------------------------------------------------------
    // 5. FLOOR HOLOGRAM TURNTABLE GRID + Z-SORTED SCENE RENDER + LIVE PARTICLES
    // -------------------------------------------------------------------------
    ctx.save();
    const floorY = blockY + 82 + exp * 16;
    [156, 118, 76].forEach((rFloor, idx) => {
        const rPts = [];
        for (let k = 0; k <= 36; k++) {
            const a = (k / 36) * Math.PI * 2 + now * (idx % 2 === 0 ? 0.25 : -0.32);
            rPts.push(project(Math.cos(a) * rFloor, floorY, Math.sin(a) * rFloor));
        }
        ctx.strokeStyle = idx === 1 ? "rgba(245, 183, 66, 0.34)" : "rgba(56, 224, 255, 0.34)";
        ctx.lineWidth = idx === 0 ? 1.4 : 0.9;
        ctx.beginPath();
        ctx.moveTo(rPts[0][0], rPts[0][1]);
        for (let k = 1; k < rPts.length; k++) ctx.lineTo(rPts[k][0], rPts[k][1]);
        ctx.closePath();
        ctx.stroke();
    });
    ctx.restore();

    // Sort & flush all 3D polygons strictly back-to-front
    quads.sort((a, b) => b.z - a.z);
    ctx.save();
    ctx.shadowBlur = 0;
    for (let i = 0; i < quads.length; i++) {
        const q = quads[i];
        const p = q.pts;
        ctx.beginPath();
        ctx.moveTo(p[0][0], p[0][1]);
        ctx.lineTo(p[1][0], p[1][1]);
        ctx.lineTo(p[2][0], p[2][1]);
        ctx.lineTo(p[3][0], p[3][1]);
        ctx.closePath();
        ctx.fillStyle = q.fill;
        ctx.fill();
        ctx.strokeStyle = q.stroke;
        ctx.lineWidth = q.lw;
        ctx.stroke();
    }
    ctx.restore();

    // Additive Volumetric Hologram Overlays (Rotating Gears, Impeller, Turbine Blades, Intake Vortex, Flame Jet)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Meshed bronze front timing gear + cam idler wheel visible inside cutaway
    [
        { gx: -36 - exp * 6, gy: crankY - 2, gz: 16, rad: 13, teeth: 12, ang: ExactHoloState.crankAngle, col: "#ffd166" },
        { gx: -22 - exp * 4, gy: crankY - 19, gz: 16, rad: 8.5, teeth: 8, ang: -ExactHoloState.crankAngle * 1.5, col: "#ffe8a3" },
    ].forEach((gr) => {
        ctx.strokeStyle = gr.col;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        const total = gr.teeth * 2;
        for (let i = 0; i <= total; i++) {
            const a = gr.ang + (i / total) * Math.PI * 2;
            const r = i % 2 === 0 ? gr.rad : gr.rad * 0.77;
            const pt = project(gr.gx + Math.cos(a) * r, gr.gy + Math.sin(a) * r, gr.gz);
            if (i === 0) ctx.moveTo(pt[0], pt[1]);
            else ctx.lineTo(pt[0], pt[1]);
        }
        ctx.stroke();
    });

    // Left compressor 12-blade impeller + incoming cyan cold-air vortex
    const impHub = project(compX - 11, compY, compZ + 3);
    ctx.strokeStyle = "#cffafe";
    ctx.lineWidth = 1.5;
    for (let b = 0; b < 12; b++) {
        const a = ExactHoloState.crankAngle * 2.2 + (b / 12) * Math.PI * 2;
        const mPt = project(compX - 14, compY + Math.sin(a) * 8, compZ + 4 + Math.cos(a) * 8);
        const tPt = project(compX - 6, compY + Math.sin(a + 0.35) * 15, compZ + 2 + Math.cos(a + 0.35) * 15);
        ctx.beginPath();
        ctx.moveTo(impHub[0], impHub[1]);
        ctx.lineTo(mPt[0], mPt[1]);
        ctx.lineTo(tPt[0], tPt[1]);
        ctx.stroke();
    }
    for (let s = 0; s < 14; s++) {
        const a = (s / 14) * Math.PI * 2 + now * 0.8;
        const sY = compY + Math.sin(a) * (24 + (s % 3) * 10);
        const sZ = compZ + Math.cos(a) * (24 + (s % 3) * 10);
        const eY = compY + Math.sin(a + 0.45) * 9;
        const eZ = compZ + 3 + Math.cos(a + 0.45) * 9;
        ctx.strokeStyle = `rgba(56, 224, 255, ${0.26 + (s % 3) * 0.14})`;
        ctx.lineWidth = s % 3 === 0 ? 1.8 : 1.0;
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
            const p = evalBezier([compX - 94, sY, sZ], [compX - 52, sY * 0.75 + eY * 0.25, sZ * 0.75], [compX - 28, eY, eZ], [compX - 12, eY, eZ], k / 12);
            const pt = project(p[0], p[1], p[2]);
            if (k === 0) ctx.moveTo(pt[0], pt[1]);
            else ctx.lineTo(pt[0], pt[1]);
        }
        ctx.stroke();
    }

    // Right spinning turbine rotor + glowing fiery plasma exhaust jet
    const tHub = project(turbX + 12, turbY, turbZ);
    ctx.strokeStyle = "#ffe082";
    ctx.lineWidth = 1.6;
    for (let b = 0; b < 11; b++) {
        const a = -ExactHoloState.crankAngle * 2.4 + (b / 11) * Math.PI * 2;
        const mPt = project(turbX + 10, turbY + Math.sin(a) * 7.5, turbZ + Math.cos(a) * 7.5);
        const tPt = project(turbX + 17, turbY + Math.sin(a - 0.35) * 14, turbZ + Math.cos(a - 0.35) * 14);
        ctx.beginPath();
        ctx.moveTo(tHub[0], tHub[1]);
        ctx.lineTo(mPt[0], mPt[1]);
        ctx.lineTo(tPt[0], tPt[1]);
        ctx.stroke();
    }
    const jetLen = egt > 715 || faultCode !== "NOMINAL" ? 105 : 88;
    for (let s = 0; s < 16; s++) {
        const a = (s / 16) * Math.PI * 2 + now * 1.4;
        const eY = turbY + Math.sin(a) * 10;
        const eZ = turbZ + Math.cos(a) * 10;
        const endY = turbY + Math.sin(a * 1.2) * (14 + Math.sin(now * 4 + s) * 6);
        const endZ = turbZ + Math.cos(a * 1.2) * (14 + Math.sin(now * 4 + s) * 6);
        ctx.strokeStyle = s % 2 === 0 ? "rgba(255, 148, 36, 0.45)" : "rgba(255, 72, 18, 0.32)";
        ctx.lineWidth = s % 3 === 0 ? 2.2 : 1.0;
        ctx.beginPath();
        for (let k = 0; k <= 10; k++) {
            const p = evalBezier([turbX + 18, eY, eZ], [turbX + 42, eY, eZ], [turbX + 68, endY * 0.7 + turbY * 0.3, endZ * 0.7], [turbX + jetLen, endY, endZ], k / 10);
            const pt = project(p[0], p[1], p[2]);
            if (k === 0) ctx.moveTo(pt[0], pt[1]);
            else ctx.lineTo(pt[0], pt[1]);
        }
        ctx.stroke();
    }

    // Combustion spark glow on Cylinder 1 cutaway crown
    const cylCycle = ExactHoloState.crankAngle % (Math.PI * 4);
    if (cylCycle < 0.9 || cylCycle > Math.PI * 4 - 0.35) {
        const pf = project(c1X - 1, c1Y - 6 + pistonOff1, c1Z + 4);
        const cg = ctx.createRadialGradient(pf[0], pf[1], 1, pf[0], pf[1], 16);
        cg.addColorStop(0, "rgba(255, 255, 230, 0.96)");
        cg.addColorStop(0.5, "rgba(255, 145, 20, 0.65)");
        cg.addColorStop(1, "rgba(255, 60, 0, 0)");
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(pf[0], pf[1], 16, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();

    // Non-overlapping outer margin component callouts
    if (ExactHoloState.showLabels && cssW >= 360) {
        const topLabelY = (topHud ? (topHud.offsetTop + topHud.offsetHeight) : 34) + 18;
        const botLabelY = cssH - ((botHud ? botHud.offsetHeight : 28) + 18);
        const anchors = [
            { text: "COMPRESSOR VOLUTE", ax: 12, ay: topLabelY, align: "left", pt3: [compX - 6, compY - 12, compZ], col: "#38bdf8" },
            { text: "7-LOUVER INTERCOOLER", ax: cssW * 0.50, ay: topLabelY, align: "center", pt3: [0, icY - 10, 0], col: "#7dd3fc" },
            { text: "SPARK RAILS & OHV HEADS", ax: cssW - 12, ay: topLabelY, align: "right", pt3: [26, railY - 6, 18], col: "#2ceaa3" },
            { text: "PISTON & TIMING GEAR", ax: 12, ay: botLabelY, align: "left", pt3: [c1X, c1Y + 14, c1Z], col: "#ffd166" },
            { text: "4-INTO-1 COLLECTOR", ax: cssW * 0.50, ay: botLabelY, align: "center", pt3: [34, blockY + 52 + exp * 12, 18], col: "#ff9100" },
            { text: "HOT TURBINE", ax: cssW - 12, ay: botLabelY, align: "right", pt3: [turbX + 8, turbY, turbZ], col: "#ff5500" },
        ];
        ctx.save();
        ctx.font = "bold 8.5px 'Share Tech Mono', Consolas, monospace";
        anchors.forEach((lbl) => {
            const pTarget = project(lbl.pt3[0], lbl.pt3[1], lbl.pt3[2]);
            const tw = Math.ceil(ctx.measureText(lbl.text).width) + 10;
            const bx = lbl.align === "left" ? lbl.ax : (lbl.align === "right" ? lbl.ax - tw : lbl.ax - tw * 0.5);
            const by = lbl.ay - 10;
            ctx.fillStyle = "rgba(10, 12, 18, 0.90)";
            ctx.strokeStyle = lbl.col;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.rect(bx, by, tw, 13);
            ctx.fill();
            ctx.stroke();

            ctx.setLineDash([2, 2]);
            ctx.globalAlpha = 0.55;
            ctx.beginPath();
            ctx.moveTo(bx + tw * 0.5, lbl.ay < cssH * 0.5 ? by + 13 : by);
            ctx.lineTo(pTarget[0], pTarget[1]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.globalAlpha = 1;

            ctx.fillStyle = "#e2e8f0";
            ctx.fillText(lbl.text, bx + 5, by + 9.5);
        });
        ctx.restore();
    }

    const readout = document.getElementById("exactHoloReadout");
    if (readout) {
        const cylSummary = chts.map((v, i) => `C${i + 1}:${Math.round(v || 180)}°`).join(" ");
        readout.textContent = `${Math.round(rpm).toLocaleString()} RPM | ${cylSummary} | EGT ${Math.round(egt)}°C`;
    }
}

window.ExactHoloState = ExactHoloState;
window.initExactHolo3D = initExactHolo3D;
window.setExactHoloMaterial = setExactHoloMaterial;
window.toggleExactHoloOrbit = toggleExactHoloOrbit;
window.toggleExactHoloLabels = toggleExactHoloLabels;
window.resetExactHoloView = resetExactHoloView;
window.toggleExactHoloFullscreen = toggleExactHoloFullscreen;
window.renderExactHolo3D = renderExactHolo3D;
