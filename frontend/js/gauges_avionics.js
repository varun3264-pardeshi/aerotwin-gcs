/**
 * TWIN GCS — LIVE AVIONICS GAUGES, MULTI-CHANNEL OSCILLOSCOPE & PINN AI GRAPHS
 * ==============================================================================
 * Option 3 Carbon Graphite & Champagne Gold interactive real-time chart engine.
 */

const chartHistory = {
    times: [],
    rpms: [],
    egts: [],
    oils: [],
    fuels: [],
    vibes: [],
    actualKw: [],
    idealKw: [],
    chtCyls: [178, 182, 179, 181],
    egtCyls: [676, 685, 680, 682],
    fftBands: [],
    maxPoints: 36,
    hoverIndex: -1,
    aiHoverIndex: -1,
};

const chartSeriesVisible = {
    egt: true,
    rpm: true,
    oil: true,
    fuel: true,
};

let activeAnalyticsSubChart = "pinn"; // 'pinn' | 'cyl' | 'fft'

// Seed 36 points of smooth steady-state history so every graph is vibrant immediately on load
(function seedChartHistory() {
    const baseMin = 20;
    for (let i = 0; i < 36; i++) {
        const sec = i * 20;
        const m = baseMin + Math.floor(sec / 60);
        const s = sec % 60;
        const rpm = 2450 + Math.sin(i * 0.38) * 26;
        const egt = 684 + Math.cos(i * 0.34) * 7;
        const oil = 3.22 + Math.sin(i * 0.25) * 0.05;
        const fuel = 28.5 + Math.cos(i * 0.30) * 0.35;
        const idealP = 117.6 + Math.sin(i * 0.38) * 1.4;
        const actualP = idealP - 0.12 - Math.cos(i * 0.45) * 0.28;
        chartHistory.times.push(`14:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`);
        chartHistory.rpms.push(rpm);
        chartHistory.egts.push(egt);
        chartHistory.oils.push(oil);
        chartHistory.fuels.push(fuel);
        chartHistory.vibes.push(0.12 + Math.abs(Math.sin(i * 0.5)) * 0.015);
        chartHistory.idealKw.push(idealP);
        chartHistory.actualKw.push(actualP);
    }
})();

function fitHiDpiCanvas(canvas, fallbackW, fallbackH) {
    if (!canvas) return null;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(80, Math.round(rect.width || canvas.clientWidth || fallbackW || 300));
    const cssH = Math.max(20, Math.round(rect.height || canvas.clientHeight || fallbackH || 120));
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: cssW, h: cssH };
}

function traceSmoothCatmullCurve(ctx, pts) {
    if (!pts || pts.length < 2) return;
    ctx.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 2) {
        ctx.lineTo(pts[1][0], pts[1][1]);
        return;
    }
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(pts.length - 1, i + 2)];
        const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
        const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
        const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
        const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2[0], p2[1]);
    }
}

function drawRoundedBar(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, Math.max(0, h) * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
}

function updateGaugesHUD(data) {
    if (!data) return;
    const t = data.telemetry || {};
    const pinn = data.pinn || {};
    const prog = data.prognostics || {};
    const m = data.mission || {};

    if (data.date_header && data.time_header) {
        setText("headerDateTime", `${data.date_header} | ${data.time_header}`);
    }

    const rpm = t.rpm !== undefined ? t.rpm : 2450;
    const egt = t.egt_c !== undefined ? t.egt_c : 685;
    const oilPress = t.oil_press_bar !== undefined ? t.oil_press_bar : 3.2;
    const fuelFlow = t.fuel_flow_kgh !== undefined ? t.fuel_flow_kgh : 28.5;
    const cht = t.cht_c !== undefined ? t.cht_c : 182;
    const vibe = t.vibration_g !== undefined ? t.vibration_g : 0.12;
    const cylChts = Array.isArray(t.cht_cylinders) && t.cht_cylinders.length >= 4 ? t.cht_cylinders : [178, 182, 179, 181];
    const cylEgts = Array.isArray(t.egt_cylinders) && t.egt_cylinders.length >= 4 ? t.egt_cylinders : [676, 685, 680, 682];

    setText("valRPM", Math.round(rpm).toLocaleString());
    setText("valEGT", Math.round(egt));
    setText("valOilPress", oilPress.toFixed(1));
    setText("valFuelFlow", fuelFlow.toFixed(1));
    setText("valCHT", Math.round(cht));
    setText("valVib", vibe.toFixed(2));
    setText("valRULHours", Math.round(prog.rul_hours !== undefined ? prog.rul_hours : 320));

    // KPI Delta & Status Badges
    const rpmDiff = Math.round(rpm - 2450);
    const deltaEl = document.getElementById("deltaRPM");
    if (deltaEl) {
        deltaEl.textContent = `${rpmDiff >= 0 ? "+" : ""}${rpmDiff} rpm`;
        deltaEl.className = "opt3-delta-chip" + (rpmDiff > 150 ? " warm" : (rpmDiff < -120 ? " crit" : ""));
    }

    const egtTagEl = document.getElementById("tagKpiEgt");
    if (egtTagEl) {
        egtTagEl.textContent = egt > 760 ? "CRITICAL" : (egt > 720 ? "HIGH" : "NOM");
        egtTagEl.className = "opt3-delta-chip " + (egt > 760 ? "crit" : (egt > 720 ? "warm" : "mint"));
    }

    const oilTagEl = document.getElementById("tagKpiOil");
    if (oilTagEl) {
        oilTagEl.textContent = oilPress < 2.1 ? "LOW" : "OPTIMAL";
        oilTagEl.className = "opt3-delta-chip " + (oilPress < 2.1 ? "crit" : "mint");
    }

    const oilBar = document.getElementById("opt3OilBar");
    if (oilBar) {
        const oilRatio = Math.min(100, Math.max(12, Math.round((oilPress / 5.0) * 100)));
        oilBar.style.width = `${oilRatio}%`;
        oilBar.style.background = oilPress < 2.1
            ? "linear-gradient(90deg, #e11d48, #fb7185)"
            : "linear-gradient(90deg, #10b981, #2ceaa3)";
    }

    updateRing("dialRingEGT", egt, 880, 119.4, egt > 745 ? "#f43f5e" : (egt > 710 ? "#f5b742" : "#ff6338"));

    // Hero Callouts & Bottom Telemetry Readouts
    setText("tagInletFlow", `${Math.round(t.air_inlet_flow_kgh || 419)} kg/hr`);
    setText("tagMAP", `${Math.round(t.map_hpa || 1185).toLocaleString()} hPa`);
    setText("tagChargeTemp", `${Math.round(42 + (cht - 182) * 0.35)} °C`);
    setText("tagExhaustTemp", `${Math.round(egt)} °C`);
    setText("tagTurbineRPM", `${Math.round(t.turbine_rpm || 18200).toLocaleString()} RPM`);
    setText("tagCHT", `${Math.round(cht)} °C`);
    setText("tagFuelFlow", `${fuelFlow.toFixed(1)} kg/hr`);
    setText("tagOilPress", `${oilPress.toFixed(1)} bar`);

    if (pinn.p_brake_kw) {
        const hp = Math.round(pinn.p_brake_kw * 1.341);
        setText("valBrakePower", `${pinn.p_brake_kw.toFixed(1)} kW (${hp} HP)`);
        setText("valHeroResidual", (pinn.residual_loss || 0.0412).toFixed(4));
    }

    setText("twinTemp", `${t.engine_temp_c || Math.round(egt * 0.89)} °C`);
    setText("twinTurbine", `${Math.round(t.turbine_rpm || 18200).toLocaleString()} RPM`);
    setText("twinEGT", `${t.exhaust_temp_c || Math.round(egt * 0.93)} °C`);

    // TAPAS BH-201 Mission Card
    if (m.altitude_ft) setText("valAltitude", `${m.altitude_ft.toLocaleString()} ft`);
    if (m.speed_kmh) setText("valSpeed", `${m.speed_kmh} km/h`);
    if (m.endurance_est) setText("valEndurance", m.endurance_est);
    if (m.mission_type) setText("valMissionType", m.mission_type);
    if (m.lat && m.lon) setText("valCoords", `${m.lat.toFixed(4)}° N, ${m.lon.toFixed(4)}° E`);
    const loadPct = Math.round(Math.min(108, Math.max(30, (rpm / 2450) * 78)));
    setText("uavLoadPct", `${loadPct}%`);

    if (m.flight_status) {
        setText("valFlightStatus", m.flight_status);
        setText("hudStatusBadge", `● ${m.flight_status}`);
        const stEl = document.getElementById("valFlightStatus");
        if (stEl) stEl.style.color = data.active_fault === "NOMINAL" ? "#2ceaa3" : "#f5b742";
    }
    if (m.flight_duration) setText("missionDuration", m.flight_duration);
    if (m.distance_covered_km) setText("valDistance", `${m.distance_covered_km.toLocaleString()} km`);

    // AI Health Ring + Dynamic Diagnostics Styling
    const healthScore = prog.health_score !== undefined ? prog.health_score : 92;
    setText("mainHealthNum", `${healthScore}%`);
    setText("valSummaryHealth", `${healthScore}%`);

    const healthArc = document.getElementById("mainHealthArc");
    if (healthArc) {
        const offset = 289 - (289 * (healthScore / 100.0));
        healthArc.style.strokeDashoffset = offset;
        healthArc.style.stroke = healthScore < 70 ? "#f43f5e" : (healthScore < 85 ? "#f5b742" : "#2ceaa3");
    }

    const diagBar = document.getElementById("opt3DiagHealthBar");
    if (diagBar) {
        diagBar.style.width = `${Math.max(10, Math.min(100, healthScore))}%`;
        diagBar.style.background = healthScore < 70
            ? "linear-gradient(90deg, #e11d48, #fb7185)"
            : (healthScore < 85 ? "linear-gradient(90deg, #d97706, #f5b742)" : "linear-gradient(90deg, #10b981, #2ceaa3)");
    }

    const aiBanner = document.getElementById("aiStatusBanner");
    const aiIcon = document.getElementById("aiCheckIcon");
    const aiTitle = document.getElementById("aiPredictionTitle");
    const aiDesc = document.getElementById("aiPredictionDesc");
    const healthLbl = document.getElementById("mainHealthStatusLbl");

    if (data.active_fault && data.active_fault !== "NOMINAL") {
        if (aiBanner) aiBanner.classList.add("critical");
        if (healthLbl) {
            healthLbl.innerText = healthScore < 70 ? "CRITICAL" : "ADVISORY";
            healthLbl.style.color = healthScore < 70 ? "#fb7185" : "#f5b742";
        }
        if (aiIcon) {
            aiIcon.innerText = "⚠";
            aiIcon.style.borderColor = "#f43f5e";
            aiIcon.style.color = "#f43f5e";
            aiIcon.style.background = "rgba(244,63,94,0.2)";
        }
        if (aiTitle) {
            aiTitle.innerText = prog.title || "Propulsion Anomaly Detected";
            aiTitle.style.color = "#fb7185";
        }
        if (aiDesc) aiDesc.innerText = prog.description || "";
        setText("valSummaryPred", prog.title || "Immediate maintenance advised");
        setText("valSummaryStatus", "Advisory Derate");
    } else {
        if (aiBanner) aiBanner.classList.remove("critical");
        if (healthLbl) {
            healthLbl.innerText = "NOMINAL";
            healthLbl.style.color = "#34d399";
        }
        if (aiIcon) {
            aiIcon.innerText = "✔";
            aiIcon.style.borderColor = "#2ceaa3";
            aiIcon.style.color = "#2ceaa3";
            aiIcon.style.background = "rgba(44,234,163,0.18)";
        }
        if (aiTitle) {
            aiTitle.innerText = "No Immediate Fault Detected";
            aiTitle.style.color = "#2ceaa3";
        }
        if (aiDesc) aiDesc.innerText = "First-Law Thermodynamic PINN Equilibrium Nominal";
        setText("valSummaryPred", "No fault expected (next 12h)");
        setText("valSummaryStatus", "On Track");
    }

    if (prog.insights && Array.isArray(prog.insights)) {
        const listEl = document.getElementById("aiInsightsList");
        if (listEl) {
            const _esc = typeof window.escapeHtml === "function"
                ? window.escapeHtml
                : (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
            listEl.innerHTML = prog.insights.map(line => {
                const rawLine = String(line ?? "");
                if (rawLine.includes("Remaining Useful Life")) {
                    const parts = rawLine.split(":");
                    const clr = healthScore < 75 ? "#fb7185" : "#2ceaa3";
                    return `<li>${_esc(parts[0])}: <strong style="color:${clr};">${_esc(parts.slice(1).join(":"))}</strong></li>`;
                }
                return `<li>${_esc(rawLine)}</li>`;
            }).join("");
        }
    }

    // 7 Component Health Progress Bars
    const ch = prog.component_health || {};
    updateComponentBar("Pistons", ch.pistons !== undefined ? ch.pistons : 95);
    updateComponentBar("Turbo", ch.turbocharger !== undefined ? ch.turbocharger : 90);
    updateComponentBar("Fuel", ch.fuel_system !== undefined ? ch.fuel_system : 92);
    updateComponentBar("Oil", ch.oil_system !== undefined ? ch.oil_system : 88);
    updateComponentBar("Cooling", ch.cooling_system !== undefined ? ch.cooling_system : 94);
    updateComponentBar("Exhaust", ch.exhaust_system !== undefined ? ch.exhaust_system : 91);
    updateComponentBar("Sensors", ch.sensors !== undefined ? ch.sensors : 96);

    const overallEl = document.getElementById("statOverall");
    if (overallEl) {
        overallEl.textContent = healthScore < 70 ? "Degraded" : (healthScore < 88 ? "Advisory" : "Nominal");
        overallEl.style.color = healthScore < 70 ? "#fb7185" : (healthScore < 88 ? "#f5b742" : "#2ceaa3");
    }

    if (typeof updateEngineThermals === "function") {
        updateEngineThermals(cylChts[0], cylChts[1], cylChts[2], cylChts[3], rpm, egt, data.active_fault || "NOMINAL");
    }

    const actualKw = pinn.p_brake_kw || 117.8;
    const idealKw = pinn.q_fuel_kw ? Number((pinn.q_fuel_kw * 0.342).toFixed(2)) : actualKw + (pinn.residual_loss || 0.04) * 18;
    chartHistory.chtCyls = cylChts;
    chartHistory.egtCyls = cylEgts;
    chartHistory.fftBands = Array.isArray(t.fft_spectrum) ? t.fft_spectrum : [];

    // Compute PINN match stat in footer
    const matchPct = Math.max(82.0, 99.6 - (pinn.residual_loss || 0.04) * 38).toFixed(1);
    setText("opt3MatchPill", `${matchPct}% MATCH`);
    setText("subChartMatch", `${matchPct}%`);
    setText("subChartResidual", `${Math.abs(idealKw - actualKw).toFixed(2)} kW`);

    if (chartHistory.fftBands.length) {
        const peak = chartHistory.fftBands.reduce((a, b) => (b.amp_g > a.amp_g ? b : a), chartHistory.fftBands[0]);
        setText("subChartThirdMetric", `Peak: ${peak.band.split(" ")[0]} Hz`);
    }

    pushTelemetryPoint(data.iso_time || "14:32:18", rpm, egt, oilPress, fuelFlow, vibe, actualKw, idealKw);
}

function updateComponentBar(suffix, pct) {
    const bar = document.getElementById(`bar${suffix}`);
    const label = document.getElementById(`pct${suffix}`);
    if (label) label.innerText = `${pct}%`;
    if (bar) {
        bar.style.width = `${pct}%`;
        const isGoldDefault = suffix === "Turbo" || suffix === "Exhaust";
        bar.className = "comp-bar-fill" + (pct < 65 ? " crit" : (pct < 89 ? " warn" : (isGoldDefault ? " opt3-gold-bar" : "")));
    }
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.innerText = val;
}

function updateRing(id, val, maxVal, circumference, color) {
    const el = document.getElementById(id);
    if (!el) return;
    const ratio = Math.min(1, Math.max(0.05, val / maxVal));
    el.style.strokeDashoffset = (circumference * (1 - ratio)).toFixed(1);
    if (color) el.style.stroke = color;
}

function pushTelemetryPoint(timeLabel, rpm, egt, oil, fuel, vibe, actualKw, idealKw) {
    chartHistory.times.push(timeLabel);
    chartHistory.rpms.push(rpm);
    chartHistory.egts.push(egt);
    chartHistory.oils.push(oil);
    chartHistory.fuels.push(fuel);
    chartHistory.vibes.push(vibe);
    chartHistory.actualKw.push(actualKw);
    chartHistory.idealKw.push(idealKw);

    while (chartHistory.times.length > chartHistory.maxPoints) {
        chartHistory.times.shift();
        chartHistory.rpms.shift();
        chartHistory.egts.shift();
        chartHistory.oils.shift();
        chartHistory.fuels.shift();
        chartHistory.vibes.shift();
        chartHistory.actualKw.shift();
        chartHistory.idealKw.shift();
    }

    drawKpiMicroGraphs();
    drawDualAxisChart();
    drawPinnAnalyticsChart();
}

/**
 * Draws Live Mini Graphs inside RPM, Oil Pressure, CHT (4-Cyl), and PINN RUL KPI cards
 */
function drawKpiMicroGraphs() {
    // 1. Live Gold RPM Sparkline
    const rpmCanvas = fitHiDpiCanvas(document.getElementById("kpiSparkRPM"), 92, 30);
    if (rpmCanvas && chartHistory.rpms.length >= 2) {
        const { ctx, w, h } = rpmCanvas;
        ctx.clearRect(0, 0, w, h);
        const arr = chartHistory.rpms.slice(-18);
        const minV = Math.min(...arr) - 40;
        const maxV = Math.max(...arr) + 40;
        const pts = arr.map((v, i) => [
            3 + (i / (arr.length - 1)) * (w - 8),
            h - 4 - ((v - minV) / Math.max(1, maxV - minV)) * (h - 8),
        ]);
        ctx.beginPath();
        traceSmoothCatmullCurve(ctx, pts);
        ctx.strokeStyle = "#f5b742";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.lineTo(pts[pts.length - 1][0], h);
        ctx.lineTo(pts[0][0], h);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, "rgba(245, 183, 66, 0.34)");
        grad.addColorStop(1, "rgba(245, 183, 66, 0.0)");
        ctx.fillStyle = grad;
        ctx.fill();

        const last = pts[pts.length - 1];
        ctx.fillStyle = "#fef3c7";
        ctx.beginPath();
        ctx.arc(last[0], last[1], 2.3, 0, Math.PI * 2);
        ctx.fill();
    }

    // 2. Live Oil Pressure Mint Ripple Sparkline
    const oilCanvas = fitHiDpiCanvas(document.getElementById("kpiSparkOil"), 82, 18);
    if (oilCanvas && chartHistory.oils.length >= 2) {
        const { ctx, w, h } = oilCanvas;
        ctx.clearRect(0, 0, w, h);
        const arr = chartHistory.oils.slice(-16);
        const pts = arr.map((v, i) => [
            2 + (i / (arr.length - 1)) * (w - 6),
            h - 3 - Math.min(1, Math.max(0.05, (v - 1.2) / 3.2)) * (h - 6),
        ]);
        const lastVal = arr[arr.length - 1];
        ctx.beginPath();
        traceSmoothCatmullCurve(ctx, pts);
        ctx.strokeStyle = lastVal < 2.1 ? "#fb7185" : "#2ceaa3";
        ctx.lineWidth = 1.6;
        ctx.stroke();
    }

    // 3. Live 4-Cylinder CHT Mini-Bar Chart
    const cylCanvas = fitHiDpiCanvas(document.getElementById("kpiCylMiniCanvas"), 86, 32);
    if (cylCanvas) {
        const { ctx, w, h } = cylCanvas;
        ctx.clearRect(0, 0, w, h);
        const cyls = chartHistory.chtCyls;
        const barW = 13;
        const gap = (w - barW * 4) / 5;
        cyls.forEach((val, idx) => {
            const x = gap + idx * (barW + gap);
            const ratio = Math.min(1, Math.max(0.22, (val - 120) / 130));
            const bh = Math.round(ratio * (h - 11));
            const by = h - 9 - bh;
            const col = val > 205 ? "#f43f5e" : (val > 190 ? "#ff6338" : "#f5b742");
            drawRoundedBar(ctx, x, by, barW, bh, 3);
            ctx.fillStyle = col;
            ctx.fill();

            ctx.fillStyle = val > 205 ? "#fda4af" : "#9ca3af";
            ctx.font = "8px 'Share Tech Mono', monospace";
            ctx.textAlign = "center";
            ctx.fillText(`C${idx + 1}`, x + barW * 0.5, h - 1);
        });
    }

    // 4. Live PINN Envelope Wave
    const pinnCanvas = fitHiDpiCanvas(document.getElementById("kpiPinnSparkCanvas"), 76, 26);
    if (pinnCanvas && chartHistory.vibes.length >= 2) {
        const { ctx, w, h } = pinnCanvas;
        ctx.clearRect(0, 0, w, h);
        const arr = chartHistory.vibes.slice(-18);
        const pts = arr.map((v, i) => [
            2 + (i / (arr.length - 1)) * (w - 6),
            h - 4 - Math.min(1, v / 0.6) * (h - 8),
        ]);
        const isHigh = arr[arr.length - 1] > 0.28;
        ctx.beginPath();
        traceSmoothCatmullCurve(ctx, pts);
        ctx.strokeStyle = isHigh ? "#fb7185" : "#2ceaa3";
        ctx.lineWidth = 1.6;
        ctx.stroke();
    }
}

/**
 * Interactive Multi-Channel Live Propulsion Oscilloscope (Catmull-Rom + Crosshair HUD)
 */
function drawDualAxisChart() {
    const fitted = fitHiDpiCanvas(document.getElementById("liveTelemetryCanvas"), 660, 205);
    if (!fitted) return;
    const { ctx, w, h } = fitted;

    const padLeft = 38;
    const padRight = 34;
    const padTop = 14;
    const padBottom = 22;
    const plotW = Math.max(80, w - padLeft - padRight);
    const plotH = Math.max(40, h - padTop - padBottom);

    ctx.clearRect(0, 0, w, h);

    // Subtle Carbon Grid + Dual Y-Axis
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    ctx.font = "9.5px 'Share Tech Mono', monospace";

    const ySteps = 4;
    for (let i = 0; i <= ySteps; i++) {
        const y = padTop + (plotH / ySteps) * i;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(w - padRight, y);
        ctx.stroke();

        const rpmLabel = Math.round(3600 - (2400 / ySteps) * i);
        ctx.fillStyle = "#94a3b8";
        ctx.textAlign = "right";
        ctx.fillText(rpmLabel, padLeft - 5, y + 3);

        const egtLabel = Math.round(850 - (450 / ySteps) * i);
        ctx.fillStyle = "#f5b742";
        ctx.textAlign = "left";
        ctx.fillText(egtLabel, w - padRight + 5, y + 3);
    }

    // Thermal Ceiling Reference Line (800 °C)
    const yLimit = padTop + plotH * (1 - (800 - 400) / 450);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(244, 63, 94, 0.35)";
    ctx.beginPath();
    ctx.moveTo(padLeft, yLimit);
    ctx.lineTo(w - padRight, yLimit);
    ctx.stroke();
    ctx.fillStyle = "rgba(253, 164, 175, 0.65)";
    ctx.font = "8.5px 'Share Tech Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText("800°C LIMIT", padLeft + 6, yLimit - 3);
    ctx.restore();

    function plotSmoothSeries(arr, minV, maxV, strokeColor, fillTopRgba, glowPx = 6) {
        if (arr.length < 2) return null;
        const stepX = plotW / Math.max(1, chartHistory.maxPoints - 1);
        const pts = arr.map((v, idx) => {
            const x = padLeft + idx * stepX;
            const norm = Math.min(1.04, Math.max(-0.04, (v - minV) / (maxV - minV)));
            const y = padTop + plotH - norm * plotH;
            return [x, y];
        });

        ctx.save();
        if (fillTopRgba) {
            ctx.beginPath();
            traceSmoothCatmullCurve(ctx, pts);
            ctx.lineTo(pts[pts.length - 1][0], padTop + plotH);
            ctx.lineTo(pts[0][0], padTop + plotH);
            ctx.closePath();
            const g = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
            g.addColorStop(0, fillTopRgba);
            g.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = g;
            ctx.fill();
        }

        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = glowPx;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        traceSmoothCatmullCurve(ctx, pts);
        ctx.stroke();

        // Live Beacon Dot on Trailing Sample
        const head = pts[pts.length - 1];
        ctx.shadowBlur = 10;
        ctx.fillStyle = strokeColor;
        ctx.beginPath();
        ctx.arc(head[0], head[1], 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return pts;
    }

    if (chartSeriesVisible.egt) plotSmoothSeries(chartHistory.egts, 400, 850, "#f5b742", "rgba(245, 183, 66, 0.16)", 7);
    if (chartSeriesVisible.rpm) plotSmoothSeries(chartHistory.rpms, 1200, 3600, "#e2e8f0", "rgba(226, 232, 240, 0.08)", 4);
    if (chartSeriesVisible.oil) plotSmoothSeries(chartHistory.oils, 1.0, 5.5, "#2ceaa3", "rgba(44, 234, 163, 0.07)", 5);
    if (chartSeriesVisible.fuel) plotSmoothSeries(chartHistory.fuels, 10, 55, "#ff6338", null, 4);

    // X-Axis Dynamic Time Stamps
    ctx.fillStyle = "#7c8ba1";
    ctx.textAlign = "center";
    ctx.font = "9px 'Share Tech Mono', monospace";
    const tCount = Math.min(6, chartHistory.times.length);
    for (let k = 0; k < tCount; k++) {
        const ti = Math.round((k / Math.max(1, tCount - 1)) * (chartHistory.times.length - 1));
        const tx = padLeft + (ti / Math.max(1, chartHistory.maxPoints - 1)) * plotW;
        ctx.fillText((chartHistory.times[ti] || "").slice(0, 5), tx, h - 5);
    }

    // Interactive Hover Crosshair & Frosted HUD Readout
    const idx = chartHistory.hoverIndex >= 0 ? Math.min(chartHistory.rpms.length - 1, chartHistory.hoverIndex) : -1;
    if (idx >= 0) {
        const stepX = plotW / Math.max(1, chartHistory.maxPoints - 1);
        const cx = padLeft + idx * stepX;

        ctx.save();
        ctx.strokeStyle = "rgba(245, 183, 66, 0.65)";
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, padTop);
        ctx.lineTo(cx, padTop + plotH);
        ctx.stroke();

        const boxW = 122;
        const boxH = 66;
        const bx = cx + 10 + boxW > w - padRight ? cx - boxW - 8 : cx + 8;
        const by = padTop + 4;

        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(12, 13, 18, 0.94)";
        ctx.strokeStyle = "rgba(245, 183, 66, 0.58)";
        ctx.lineWidth = 1;
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeRect(bx, by, boxW, boxH);

        ctx.textAlign = "left";
        ctx.font = "9.5px 'Share Tech Mono', monospace";
        ctx.fillStyle = "#fef3c7";
        ctx.fillText(`T: ${chartHistory.times[idx] || "LIVE"}`, bx + 7, by + 13);
        ctx.fillStyle = "#f5b742";
        ctx.fillText(`EGT : ${Math.round(chartHistory.egts[idx])} °C`, bx + 7, by + 26);
        ctx.fillStyle = "#e2e8f0";
        ctx.fillText(`RPM : ${Math.round(chartHistory.rpms[idx])}`, bx + 7, by + 39);
        ctx.fillStyle = "#2ceaa3";
        ctx.fillText(`OIL : ${chartHistory.oils[idx].toFixed(1)}b | ${chartHistory.fuels[idx].toFixed(1)}kg`, bx + 7, by + 53);
        ctx.restore();
    }
}

/**
 * Interactive Switchable Analytics Panel:
 *  - 'pinn': PINN First-Law Power Curve vs Live Measured Sensor Power + Error Envelope
 *  - 'cyl':  4-Cylinder Boxer Paired Thermal Bars (CHT + EGT)
 *  - 'fft':  8-Band Real-Time Vibration FFT Harmonics Equalizer
 */
function drawPinnAnalyticsChart() {
    const fitted = fitHiDpiCanvas(document.getElementById("pinnAnalyticsCanvas"), 420, 175);
    if (!fitted) return;
    const { ctx, w, h } = fitted;
    ctx.clearRect(0, 0, w, h);

    if (activeAnalyticsSubChart === "cyl") {
        // 4-CYLINDER BOXER THERMAL BARS
        const chts = chartHistory.chtCyls;
        const egts = chartHistory.egtCyls;
        const padX = 22;
        const padB = 22;
        const padT = 16;
        const usableW = w - padX * 2;
        const usableH = h - padB - padT;
        const groupW = usableW / 4;

        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 1;
        for (let g = 0; g <= 3; g++) {
            const gy = padT + (usableH / 3) * g;
            ctx.beginPath();
            ctx.moveTo(padX, gy);
            ctx.lineTo(w - padX, gy);
            ctx.stroke();
        }

        chts.forEach((cVal, i) => {
            const eVal = egts[i] || 680;
            const gx = padX + i * groupW + groupW * 0.16;
            const bw = Math.min(20, groupW * 0.28);

            const cNorm = Math.min(1, Math.max(0.18, (cVal - 100) / 150));
            const cH = cNorm * usableH;
            const cY = padT + usableH - cH;
            const isChtHot = cVal > 202;

            const eNorm = Math.min(1, Math.max(0.18, (eVal - 400) / 480));
            const eH = eNorm * usableH;
            const eY = padT + usableH - eH;
            const isEgtHot = eVal > 745;

            drawRoundedBar(ctx, gx, cY, bw, cH, 4);
            ctx.fillStyle = isChtHot ? "#f43f5e" : "#2ceaa3";
            ctx.fill();

            drawRoundedBar(ctx, gx + bw + 5, eY, bw, eH, 4);
            ctx.fillStyle = isEgtHot ? "#ff3b30" : "#f5b742";
            ctx.fill();

            ctx.font = "9px 'Share Tech Mono', monospace";
            ctx.textAlign = "center";
            ctx.fillStyle = "#e2e8f0";
            ctx.fillText(`${Math.round(cVal)}°`, gx + bw * 0.5, cY - 3);
            ctx.fillStyle = "#ebd083";
            ctx.fillText(`${Math.round(eVal)}°`, gx + bw + 5 + bw * 0.5, eY - 3);

            ctx.fillStyle = chartHistory.aiHoverIndex === i ? "#f5b742" : "#9ca3af";
            ctx.fillText(`CYL ${i + 1}`, gx + bw + 2.5, h - 6);
        });
        return;
    }

    if (activeAnalyticsSubChart === "fft") {
        // 8-BAND VIBRATION FFT EQUALIZER
        const bands = chartHistory.fftBands.length ? chartHistory.fftBands : [
            { band: "40.8 Hz", amp_g: 0.055 }, { band: "99.2 Hz", amp_g: 0.098 },
            { band: "198 Hz", amp_g: 0.122 }, { band: "297 Hz", amp_g: 0.078 },
            { band: "482 Hz", amp_g: 0.062 }, { band: "840 Hz", amp_g: 0.045 },
            { band: "1.4k Hz", amp_g: 0.036 }, { band: "3.0k Hz", amp_g: 0.041 },
        ];
        const padX = 16;
        const padB = 22;
        const padT = 16;
        const plotW = w - padX * 2;
        const plotH = h - padB - padT;
        const colW = plotW / bands.length;
        const bw = Math.min(26, colW * 0.56);

        bands.forEach((b, i) => {
            const x = padX + i * colW + (colW - bw) * 0.5;
            const norm = Math.min(1, Math.max(0.12, (b.amp_g || 0.05) / 0.55));
            const bh = norm * plotH;
            const by = padT + plotH - bh;
            const isPeak = (b.amp_g || 0) > 0.22;

            const grad = ctx.createLinearGradient(0, by, 0, padT + plotH);
            if (isPeak) {
                grad.addColorStop(0, "#f43f5e");
                grad.addColorStop(1, "rgba(244, 63, 94, 0.2)");
            } else {
                grad.addColorStop(0, "#f5b742");
                grad.addColorStop(1, "rgba(44, 234, 163, 0.22)");
            }
            drawRoundedBar(ctx, x, by, bw, bh, 4);
            ctx.fillStyle = grad;
            ctx.fill();

            ctx.font = "8.5px 'Share Tech Mono', monospace";
            ctx.textAlign = "center";
            ctx.fillStyle = isPeak ? "#fda4af" : "#cbd5e1";
            ctx.fillText(Number(b.amp_g || 0).toFixed(2), x + bw * 0.5, by - 3);
            ctx.fillStyle = "#9ca3af";
            const shortFreq = String(b.band || "").split(" ")[0].replace(",000", "k").replace(",", "");
            ctx.fillText(shortFreq, x + bw * 0.5, h - 6);
        });
        return;
    }

    // DEFAULT 'pinn': FIRST-LAW PHYSICS MODEL VS LIVE SENSOR POWER CONVERGENCE
    const padL = 32;
    const padR = 12;
    const padT = 14;
    const padB = 20;
    const plotW = Math.max(60, w - padL - padR);
    const plotH = Math.max(30, h - padT - padB);

    const ideal = chartHistory.idealKw;
    const actual = chartHistory.actualKw;
    const allV = ideal.concat(actual);
    const minV = Math.min(...allV) - 10;
    const maxV = Math.max(...allV) + 10;

    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    ctx.font = "8.5px 'Share Tech Mono', monospace";
    for (let i = 0; i <= 3; i++) {
        const y = padT + (plotH / 3) * i;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(w - padR, y);
        ctx.stroke();

        const kwLbl = Math.round(maxV - ((maxV - minV) / 3) * i);
        ctx.fillStyle = "#9ca3af";
        ctx.textAlign = "right";
        ctx.fillText(`${kwLbl}`, padL - 4, y + 3);
    }

    const toPts = (arr) => arr.map((v, idx) => [
        padL + (idx / Math.max(1, chartHistory.maxPoints - 1)) * plotW,
        padT + plotH - ((v - minV) / Math.max(1, maxV - minV)) * plotH,
    ]);

    const idealPts = toPts(ideal);
    const actualPts = toPts(actual);

    if (idealPts.length >= 2 && actualPts.length >= 2) {
        // Variance Ribbon Between Physics Baseline & Sensor Output
        ctx.save();
        ctx.beginPath();
        traceSmoothCatmullCurve(ctx, idealPts);
        for (let i = actualPts.length - 1; i >= 0; i--) {
            ctx.lineTo(actualPts[i][0], actualPts[i][1]);
        }
        ctx.closePath();
        ctx.fillStyle = "rgba(44, 234, 163, 0.12)";
        ctx.fill();

        // Mint Dashed Ideal First-Law Curve
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "#2ceaa3";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        traceSmoothCatmullCurve(ctx, idealPts);
        ctx.stroke();

        // Champagne Gold Solid Sensor Measured Curve
        ctx.setLineDash([]);
        ctx.shadowColor = "#f5b742";
        ctx.shadowBlur = 5;
        ctx.strokeStyle = "#f5b742";
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        traceSmoothCatmullCurve(ctx, actualPts);
        ctx.stroke();
        ctx.restore();

        // Compact Legend Inside Plot Top-Left
        ctx.font = "8.5px 'Share Tech Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillStyle = "#2ceaa3";
        ctx.fillText("-- PINN Ideal (kW)", padL + 6, padT + 10);
        ctx.fillStyle = "#f5b742";
        ctx.fillText("— Engine Actual", padL + 108, padT + 10);
    }

    const hIdx = chartHistory.aiHoverIndex >= 0 ? Math.min(actualPts.length - 1, chartHistory.aiHoverIndex) : -1;
    if (hIdx >= 0 && idealPts[hIdx] && actualPts[hIdx]) {
        const cx = actualPts[hIdx][0];
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(cx, padT);
        ctx.lineTo(cx, padT + plotH);
        ctx.stroke();

        const boxW = 104;
        const boxH = 42;
        const bx = cx + boxW + 10 > w - padR ? cx - boxW - 6 : cx + 6;
        const by = padT + 16;
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(12, 13, 18, 0.94)";
        ctx.strokeStyle = "rgba(44, 234, 163, 0.55)";
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeRect(bx, by, boxW, boxH);

        ctx.fillStyle = "#2ceaa3";
        ctx.fillText(`PINN: ${ideal[hIdx].toFixed(1)} kW`, bx + 6, by + 13);
        ctx.fillStyle = "#f5b742";
        ctx.fillText(`Meas: ${actual[hIdx].toFixed(1)} kW`, bx + 6, by + 26);
        ctx.fillStyle = "#e2e8f0";
        ctx.fillText(`ΔE: ${Math.abs(ideal[hIdx] - actual[hIdx]).toFixed(2)} kW`, bx + 6, by + 38);
        ctx.restore();
    }
}

function toggleTelemetrySeries(seriesKey, btnEl) {
    if (!(seriesKey in chartSeriesVisible)) return;
    chartSeriesVisible[seriesKey] = !chartSeriesVisible[seriesKey];
    if (btnEl) btnEl.classList.toggle("active", chartSeriesVisible[seriesKey]);
    drawDualAxisChart();
}

function setAnalyticsSubChart(mode, btnEl) {
    activeAnalyticsSubChart = mode || "pinn";
    document.querySelectorAll(".opt3-subchart-tabs .subchart-tab").forEach(b => {
        b.classList.toggle("active", b.dataset.subchart === activeAnalyticsSubChart);
    });
    if (btnEl) btnEl.classList.add("active");

    const headingMap = {
        pinn: "PINN Physics vs Sensor",
        cyl: "4-Cylinder Thermal Profile",
        fft: "8-Band FFT Harmonics",
    };
    setText("aiSubChartHeading", headingMap[activeAnalyticsSubChart] || "PINN Physics vs Sensor");
    drawPinnAnalyticsChart();
}

function renderSubpageLiveGraphs(page, pkt) {
    const t = (pkt && pkt.telemetry) || {};
    const prog = (pkt && pkt.prognostics) || {};
    const pinn = (pkt && pkt.pinn) || {};
    const m = (pkt && pkt.mission) || {};

    if (page === "engine-health") {
        // 1. Live Subsystem Health & Efficiency Curve
        const wearC = fitHiDpiCanvas(document.getElementById("ehWearTrendCanvas"), 540, 175);
        if (wearC) {
            const { ctx, w, h } = wearC;
            ctx.clearRect(0, 0, w, h);
            const ch = prog.component_health || { pistons: 95, turbocharger: 90, fuel_system: 92, oil_system: 88, cooling_system: 94, exhaust_system: 91, sensors: 96 };
            const labels = ["Pistons", "Turbo", "Fuel", "Oil", "Cool", "Exh", "Sens"];
            const vals = [ch.pistons || 95, ch.turbocharger || 90, ch.fuel_system || 92, ch.oil_system || 88, ch.cooling_system || 94, ch.exhaust_system || 91, ch.sensors || 96];
            const padL = 32, padR = 14, padT = 16, padB = 22;
            const plotW = w - padL - padR, plotH = h - padT - padB;

            ctx.strokeStyle = "rgba(255,255,255,0.06)";
            ctx.font = "9px 'Share Tech Mono', monospace";
            for (let g = 0; g <= 3; g++) {
                const gy = padT + (plotH / 3) * g;
                ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(w - padR, gy); ctx.stroke();
                ctx.fillStyle = "#94a3b8"; ctx.textAlign = "right";
                ctx.fillText(`${Math.round(100 - g * 20)}%`, padL - 5, gy + 3);
            }
            const yWarn = padT + plotH * ((100 - 75) / 60);
            ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "rgba(244,63,94,0.4)";
            ctx.beginPath(); ctx.moveTo(padL, yWarn); ctx.lineTo(w - padR, yWarn); ctx.stroke(); ctx.restore();

            const barW = Math.min(34, (plotW / vals.length) * 0.56);
            vals.forEach((v, i) => {
                const colX = padL + (i + 0.5) * (plotW / vals.length) - barW * 0.5;
                const norm = Math.min(1, Math.max(0.08, (v - 40) / 60));
                const bh = norm * plotH;
                const by = padT + plotH - bh;
                const cTop = v < 65 ? "#f43f5e" : (v < 89 ? "#f5b742" : "#2ceaa3");
                const g = ctx.createLinearGradient(0, by, 0, padT + plotH);
                g.addColorStop(0, cTop); g.addColorStop(1, "rgba(18,19,24,0.35)");
                drawRoundedBar(ctx, colX, by, barW, bh, 5);
                ctx.fillStyle = g; ctx.fill();
                ctx.font = "9px 'Share Tech Mono', monospace"; ctx.textAlign = "center";
                ctx.fillStyle = "#f8fafc"; ctx.fillText(`${v}%`, colX + barW * 0.5, by - 4);
                ctx.fillStyle = "#9ca3af"; ctx.fillText(labels[i], colX + barW * 0.5, h - 6);
            });
        }

        // 2. Live 4-Cylinder Thermal & EGT Balance Graph
        const cylC = fitHiDpiCanvas(document.getElementById("ehCylThermalCanvas"), 540, 175);
        if (cylC) {
            const { ctx, w, h } = cylC;
            ctx.clearRect(0, 0, w, h);
            const chts = chartHistory.chtCyls;
            const egts = chartHistory.egtCyls;
            const padX = 28, padT = 18, padB = 22;
            const usableW = w - padX * 2, usableH = h - padT - padB, gw = usableW / 4;

            ctx.strokeStyle = "rgba(255,255,255,0.06)";
            for (let g = 0; g <= 3; g++) {
                const gy = padT + (usableH / 3) * g;
                ctx.beginPath(); ctx.moveTo(padX, gy); ctx.lineTo(w - padX, gy); ctx.stroke();
            }
            chts.forEach((cVal, i) => {
                const eVal = egts[i] || 680;
                const gx = padX + i * gw + gw * 0.18;
                const bw = Math.min(24, gw * 0.28);
                const cH = Math.min(1, Math.max(0.18, (cVal - 100) / 150)) * usableH;
                const eH = Math.min(1, Math.max(0.18, (eVal - 400) / 480)) * usableH;

                drawRoundedBar(ctx, gx, padT + usableH - cH, bw, cH, 4);
                ctx.fillStyle = cVal > 202 ? "#f43f5e" : "#38bdf8"; ctx.fill();
                drawRoundedBar(ctx, gx + bw + 6, padT + usableH - eH, bw, eH, 4);
                ctx.fillStyle = eVal > 745 ? "#ff3b30" : "#f5b742"; ctx.fill();

                ctx.font = "9px 'Share Tech Mono', monospace"; ctx.textAlign = "center";
                ctx.fillStyle = "#e2e8f0"; ctx.fillText(`${Math.round(cVal)}°C`, gx + bw * 0.5, padT + usableH - cH - 4);
                ctx.fillStyle = "#fbd378"; ctx.fillText(`${Math.round(eVal)}°C`, gx + bw + 6 + bw * 0.5, padT + usableH - eH - 4);
                ctx.fillStyle = "#9ca3af"; ctx.fillText(`CYL-${i + 1}`, gx + bw + 3, h - 6);
            });
        }
    } else if (page === "live-telemetry") {
        // 8-Band FFT Dynamic Equalizer Canvas
        const fftC = fitHiDpiCanvas(document.getElementById("ltFftLiveCanvas"), 540, 155);
        if (fftC) {
            const { ctx, w, h } = fftC;
            ctx.clearRect(0, 0, w, h);
            const bands = chartHistory.fftBands.length ? chartHistory.fftBands : [
                { band: "40.8 Hz", amp_g: 0.055 }, { band: "99.2 Hz", amp_g: 0.098 },
                { band: "198 Hz", amp_g: 0.122 }, { band: "297 Hz", amp_g: 0.078 },
                { band: "482 Hz", amp_g: 0.062 }, { band: "840 Hz", amp_g: 0.045 },
                { band: "1.4k Hz", amp_g: 0.036 }, { band: "3.0k Hz", amp_g: 0.041 },
            ];
            const padX = 18, padT = 16, padB = 22, plotW = w - padX * 2, plotH = h - padT - padB;
            const colW = plotW / bands.length, bw = Math.min(30, colW * 0.56);
            bands.forEach((b, i) => {
                const x = padX + i * colW + (colW - bw) * 0.5;
                const bh = Math.min(1, Math.max(0.12, (b.amp_g || 0.05) / 0.55)) * plotH;
                const by = padT + plotH - bh;
                const g = ctx.createLinearGradient(0, by, 0, padT + plotH);
                g.addColorStop(0, (b.amp_g || 0) > 0.22 ? "#f43f5e" : "#f5b742");
                g.addColorStop(1, "rgba(44,234,163,0.18)");
                drawRoundedBar(ctx, x, by, bw, bh, 4); ctx.fillStyle = g; ctx.fill();
                ctx.font = "8.5px 'Share Tech Mono', monospace"; ctx.textAlign = "center";
                ctx.fillStyle = "#e2e8f0"; ctx.fillText(Number(b.amp_g || 0).toFixed(2), x + bw * 0.5, by - 3);
                ctx.fillStyle = "#9ca3af"; ctx.fillText(String(b.band || "").split(" ")[0], x + bw * 0.5, h - 6);
            });
        }
    } else if (page === "ai-predictions") {
        // 1. Counterfactual 3-Policy RUL Forecast Graph
        const rulC = fitHiDpiCanvas(document.getElementById("aiRulForecastCanvas"), 520, 175);
        if (rulC) {
            const { ctx, w, h } = rulC;
            ctx.clearRect(0, 0, w, h);
            const baseHealth = prog.health_score || 92;
            const padL = 34, padR = 14, padT = 18, padB = 22;
            const plotW = w - padL - padR, plotH = h - padT - padB;

            ctx.strokeStyle = "rgba(255,255,255,0.06)";
            ctx.font = "9px 'Share Tech Mono', monospace";
            for (let g = 0; g <= 3; g++) {
                const gy = padT + (plotH / 3) * g;
                ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(w - padR, gy); ctx.stroke();
                ctx.fillStyle = "#9ca3af"; ctx.textAlign = "right";
                ctx.fillText(`${Math.round(100 - g * 20)}%`, padL - 5, gy + 3);
            }
            const mkLine = (decayRate, color, dashed) => {
                const pts = [];
                for (let k = 0; k <= 12; k++) {
                    const hr = k * 40;
                    const yVal = Math.max(40, baseHealth - decayRate * k * (1 + k * 0.04));
                    pts.push([padL + (k / 12) * plotW, padT + plotH - ((yVal - 40) / 60) * plotH]);
                }
                ctx.save();
                if (dashed) ctx.setLineDash([4, 3]);
                ctx.strokeStyle = color; ctx.lineWidth = 2;
                ctx.beginPath(); traceSmoothCatmullCurve(ctx, pts); ctx.stroke();
                ctx.restore();
            };
            mkLine(2.8, "#ff6338", true);   // Policy A: 100% Hold
            mkLine(1.5, "#f5b742", false);  // Policy B: 75% Derate
            mkLine(0.85, "#2ceaa3", false); // Policy C: Loiter 14k

            ctx.font = "8.5px 'Share Tech Mono', monospace"; ctx.textAlign = "left";
            ctx.fillStyle = "#2ceaa3"; ctx.fillText("— Policy C: 14k Loiter (+68% RUL)", padL + 8, padT + 10);
            ctx.fillStyle = "#f5b742"; ctx.fillText("— Policy B: 75% Derate", padL + 185, padT + 10);
            ctx.fillStyle = "#ff6338"; ctx.fillText("-- Policy A: Base", padL + 320, padT + 10);
            ["0h", "120h", "240h", "360h", "480h"].forEach((lbl, idx) => {
                ctx.fillStyle = "#9ca3af"; ctx.textAlign = "center";
                ctx.fillText(lbl, padL + (idx / 4) * plotW, h - 5);
            });
        }

        // 2. PINN + LSTM Anomaly & Loss Stream
        const anomC = fitHiDpiCanvas(document.getElementById("aiAnomalyConfidenceCanvas"), 520, 175);
        if (anomC && chartHistory.idealKw.length >= 2) {
            const { ctx, w, h } = anomC;
            ctx.clearRect(0, 0, w, h);
            const padL = 36, padR = 14, padT = 18, padB = 22;
            const plotW = w - padL - padR, plotH = h - padT - padB;
            const resArr = chartHistory.idealKw.map((idV, idx) => {
                const acV = chartHistory.actualKw[idx] || idV;
                return Math.min(0.42, Math.abs(idV - acV) / 14 + (pinn.residual_loss || 0.04));
            });

            const yCrit = padT + plotH * (1 - 0.25 / 0.45);
            ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "rgba(244,63,94,0.5)";
            ctx.beginPath(); ctx.moveTo(padL, yCrit); ctx.lineTo(w - padR, yCrit); ctx.stroke(); ctx.restore();
            ctx.fillStyle = "#fda4af"; ctx.font = "8.5px 'Share Tech Mono', monospace";
            ctx.textAlign = "left"; ctx.fillText("ANOMALY THRESHOLD (0.25)", padL + 6, yCrit - 4);

            const pts = resArr.map((v, idx) => [
                padL + (idx / (resArr.length - 1)) * plotW,
                padT + plotH - Math.min(1, v / 0.45) * plotH
            ]);
            ctx.beginPath(); traceSmoothCatmullCurve(ctx, pts);
            ctx.strokeStyle = resArr[resArr.length - 1] > 0.2 ? "#f43f5e" : "#2ceaa3";
            ctx.lineWidth = 2.1; ctx.stroke();
        }
    } else if (page === "mission-view") {
        // Dead-Stick 16:1 Terrain Elevation & Glide Profile Canvas
        const glideC = fitHiDpiCanvas(document.getElementById("mvGlideProfileCanvas"), 520, 175);
        if (glideC) {
            const { ctx, w, h } = glideC;
            ctx.clearRect(0, 0, w, h);
            const altFt = m.altitude_ft || 18500;
            const padL = 36, padR = 14, padT = 18, padB = 22;
            const plotW = w - padL - padR, plotH = h - padT - padB;

            // Terrain Ridge Silhouette
            ctx.beginPath();
            ctx.moveTo(padL, padT + plotH);
            [0.25, 0.42, 0.34, 0.48, 0.31, 0.22, 0.16, 0.12].forEach((r, idx, arr) => {
                ctx.lineTo(padL + (idx / (arr.length - 1)) * plotW, padT + plotH * (1 - r));
            });
            ctx.lineTo(w - padR, padT + plotH);
            ctx.closePath();
            ctx.fillStyle = "rgba(44, 234, 163, 0.14)";
            ctx.fill();
            ctx.strokeStyle = "rgba(44, 234, 163, 0.55)";
            ctx.lineWidth = 1.4;
            ctx.stroke();

            // UAV Position -> 16.03:1 Glide Slope
            const uavY = padT + plotH * (1 - Math.min(0.95, altFt / 26000));
            const uavX = padL + 22;
            const touchX = w - padR - 20;
            const touchY = padT + plotH * 0.88;

            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = "#f5b742";
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(uavX, uavY); ctx.lineTo(touchX, touchY); ctx.stroke();
            ctx.restore();

            ctx.fillStyle = "#fef3c7";
            ctx.beginPath(); ctx.arc(uavX, uavY, 4.5, 0, Math.PI * 2); ctx.fill();
            ctx.font = "9px 'Share Tech Mono', monospace"; ctx.fillStyle = "#f5b742"; ctx.textAlign = "left";
            ctx.fillText(`TAPAS ${altFt.toLocaleString()} ft`, uavX + 8, uavY + 3);
            ctx.fillStyle = "#2ceaa3"; ctx.textAlign = "right";
            ctx.fillText("VATR (37.4km) · VIPK (52.8km)", touchX, touchY - 6);
        }
    } else if (page === "alerts-logs") {
        // Live EGT Thermal & Anomaly Event Timeline Canvas
        const alC = fitHiDpiCanvas(document.getElementById("alTimelineCanvas"), 520, 165);
        if (alC && chartHistory.egts.length >= 2) {
            const { ctx, w, h } = alC;
            ctx.clearRect(0, 0, w, h);
            const padL = 36, padR = 14, padT = 16, padB = 22;
            const plotW = w - padL - padR, plotH = h - padT - padB;

            const yThresh = padT + plotH * (1 - (725 - 500) / 380);
            ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = "rgba(255,99,56,0.5)";
            ctx.beginPath(); ctx.moveTo(padL, yThresh); ctx.lineTo(w - padR, yThresh); ctx.stroke(); ctx.restore();
            ctx.fillStyle = "#ff8c66"; ctx.font = "8.5px 'Share Tech Mono', monospace";
            ctx.textAlign = "left"; ctx.fillText("725°C WARN CEILING", padL + 6, yThresh - 4);

            const pts = chartHistory.egts.map((e, i) => [
                padL + (i / Math.max(1, chartHistory.egts.length - 1)) * plotW,
                padT + plotH - Math.min(1, Math.max(0.04, (e - 500) / 380)) * plotH
            ]);
            ctx.beginPath(); traceSmoothCatmullCurve(ctx, pts);
            ctx.strokeStyle = "#f5b742"; ctx.lineWidth = 2; ctx.stroke();
        }
    } else if (page === "reports") {
        // Sortie Health, Wear Reserve & Propulsion Efficiency Bar Graph
        const repC = fitHiDpiCanvas(document.getElementById("repSummaryChartCanvas"), 540, 155);
        if (repC) {
            const { ctx, w, h } = repC;
            ctx.clearRect(0, 0, w, h);
            const metrics = [
                { lbl: "Overall Health", val: prog.health_score || 92, col: "#2ceaa3" },
                { lbl: "PINN Precision", val: 99, col: "#f5b742" },
                { lbl: "Pistons Reserve", val: (prog.component_health && prog.component_health.pistons) || 95, col: "#38bdf8" },
                { lbl: "Turbo Spool Eff", val: (prog.component_health && prog.component_health.turbocharger) || 90, col: "#f5b742" },
                { lbl: "Thermal Margin", val: Math.max(45, Math.min(98, Math.round(100 - Math.max(0, (t.egt_c || 685) - 650) * 0.22))), col: "#2ceaa3" },
                { lbl: "Oil Film Index", val: (prog.component_health && prog.component_health.oil_system) || 88, col: "#ebd083" },
            ];
            const padL = 112, padR = 42, padT = 10, rowH = (h - 20) / metrics.length;
            metrics.forEach((mt, i) => {
                const y = padT + i * rowH + 3;
                const bh = Math.max(8, rowH - 8);
                const maxBw = w - padL - padR;
                ctx.fillStyle = "#cbd5e1"; ctx.font = "9.5px 'Share Tech Mono', monospace";
                ctx.textAlign = "right"; ctx.fillText(mt.lbl, padL - 8, y + bh * 0.72);
                ctx.fillStyle = "rgba(255,255,255,0.06)";
                drawRoundedBar(ctx, padL, y, maxBw, bh, 4); ctx.fill();
                drawRoundedBar(ctx, padL, y, maxBw * (mt.val / 100), bh, 4);
                ctx.fillStyle = mt.col; ctx.fill();
                ctx.fillStyle = "#f8fafc"; ctx.textAlign = "left";
                ctx.fillText(`${mt.val}%`, padL + maxBw + 6, y + bh * 0.72);
            });
        }
    }
}

window.chartHistory = chartHistory;
window.renderSubpageLiveGraphs = renderSubpageLiveGraphs;
window.toggleTelemetrySeries = toggleTelemetrySeries;
window.setAnalyticsSubChart = setAnalyticsSubChart;
window.drawDualAxisChart = drawDualAxisChart;
window.drawPinnAnalyticsChart = drawPinnAnalyticsChart;

window.addEventListener("DOMContentLoaded", () => {
    const oscCanvas = document.getElementById("liveTelemetryCanvas");
    if (oscCanvas) {
        oscCanvas.addEventListener("mousemove", (e) => {
            const rect = oscCanvas.getBoundingClientRect();
            const relX = e.clientX - rect.left - 38;
            const plotW = Math.max(60, rect.width - 72);
            const ratio = Math.min(1, Math.max(0, relX / plotW));
            chartHistory.hoverIndex = Math.round(ratio * (chartHistory.rpms.length - 1));
            drawDualAxisChart();
        });
        oscCanvas.addEventListener("mouseleave", () => {
            chartHistory.hoverIndex = -1;
            drawDualAxisChart();
        });
    }

    const aiCanvas = document.getElementById("pinnAnalyticsCanvas");
    if (aiCanvas) {
        aiCanvas.addEventListener("mousemove", (e) => {
            const rect = aiCanvas.getBoundingClientRect();
            if (activeAnalyticsSubChart === "cyl") {
                const idx = Math.min(3, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * 4)));
                chartHistory.aiHoverIndex = idx;
            } else {
                const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left - 32) / Math.max(50, rect.width - 44)));
                chartHistory.aiHoverIndex = Math.round(ratio * (chartHistory.actualKw.length - 1));
            }
            drawPinnAnalyticsChart();
        });
        aiCanvas.addEventListener("mouseleave", () => {
            chartHistory.aiHoverIndex = -1;
            drawPinnAnalyticsChart();
        });
    }

    window.addEventListener("resize", () => {
        drawKpiMicroGraphs();
        drawDualAxisChart();
        drawPinnAnalyticsChart();
    });

    drawKpiMicroGraphs();
    drawDualAxisChart();
    drawPinnAnalyticsChart();
});
