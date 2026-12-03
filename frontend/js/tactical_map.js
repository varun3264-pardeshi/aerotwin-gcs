/**
 * TWIN GCS — OPTION-3 SATELLITE GEOSPATIAL TRACKING & NAVIC MISSION RADAR
 * =========================================================================
 * Renders Carbon-Obsidian topographic terrain, rotating radar sweep,
 * champagne-gold flight spline, NavIC range rings, geo-fence & live UAV beacon.
 */

let uavProgress = 0.42;
let mapZoom = 1.0;

const mapLayers = {
    uav: true,
    path: true,
    base: true,
    geofence: false,
    nfz: true,
    checkpoints: true,
};

const waypoints = [
    { x: 42,  y: 115, name: "FOB-BASE" },
    { x: 96,  y: 70,  name: "WP-01" },
    { x: 162, y: 86,  name: "WP-02" },
    { x: 228, y: 38,  name: "ISR-NORTH" },
    { x: 294, y: 56,  name: "ORBIT-ALPHA" },
    { x: 344, y: 95,  name: "CAP-EAST" },
];

function toggleMapLayer(layerKey, isVisible) {
    mapLayers[layerKey] = isVisible;
}

function adjustMapZoom(delta) {
    mapZoom = Math.min(1.6, Math.max(0.75, mapZoom + delta));
}

function resetMapZoom() {
    mapZoom = 1.0;
}

function renderTacticalSatelliteMap() {
    const canvas = document.getElementById("geoRadarCanvas");
    if (!canvas) return;

    if (canvas.offsetParent === null) {
        setTimeout(() => requestAnimationFrame(renderTacticalSatelliteMap), 1000);
        return;
    }

    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const now = performance.now() * 0.001;

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    ctx.translate(w / 2, h / 2);
    ctx.scale(mapZoom, mapZoom);
    ctx.translate(-w / 2, -h / 2);

    // 1. Stealth Matte Carbon Topographic Terrain
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, "#090a0e");
    bgGrad.addColorStop(0.5, "#111319");
    bgGrad.addColorStop(1, "#0b0d11");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-60, -60, w + 120, h + 120);

    // Coordinate Tactical Grid + Elevation Contour Lines
    ctx.strokeStyle = "rgba(245, 183, 66, 0.06)";
    ctx.lineWidth = 0.8;
    for (let gx = 0; gx < w; gx += 38) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
    }
    for (let gy = 0; gy < h; gy += 34) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
    }

    ctx.strokeStyle = "rgba(226, 232, 240, 0.09)";
    ctx.lineWidth = 1.1;
    for (let i = -20; i < w + 40; i += 28) {
        ctx.beginPath();
        ctx.moveTo(i, -20);
        ctx.bezierCurveTo(i + 25, h * 0.35, i - 22, h * 0.7, i + 12, h + 20);
        ctx.stroke();
    }

    // Subtle Conical Radar Sweep Around Active Sector Center
    const sweepAngle = (now * 0.9) % (Math.PI * 2);
    ctx.save();
    const rx = w * 0.56;
    const ry = h * 0.5;
    ctx.strokeStyle = "rgba(245, 183, 66, 0.10)";
    ctx.lineWidth = 0.8;
    [34, 68, 102].forEach(rad => {
        ctx.beginPath();
        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
        ctx.stroke();
    });
    const sweepGrad = ctx.createRadialGradient(rx, ry, 4, rx, ry, 105);
    sweepGrad.addColorStop(0, "rgba(44, 234, 163, 0.20)");
    sweepGrad.addColorStop(1, "rgba(44, 234, 163, 0)");
    ctx.fillStyle = sweepGrad;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.arc(rx, ry, 105, sweepAngle - 0.35, sweepAngle);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Geo-Fence Boundary Box (if enabled)
    if (mapLayers.geofence) {
        ctx.strokeStyle = "rgba(245, 183, 66, 0.55)";
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.2;
        ctx.strokeRect(22, 14, w - 44, h - 28);
        ctx.setLineDash([]);
    }

    // 3. No-Fly Zone / Loiter Orbit Ring
    if (mapLayers.nfz) {
        ctx.strokeStyle = "rgba(44, 234, 163, 0.65)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(335, 74, 23, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "rgba(44, 234, 163, 0.10)";
        ctx.fill();
    }

    // 4. Flight Path Spline (Glowing Champagne Gold)
    if (mapLayers.path) {
        ctx.save();
        ctx.strokeStyle = "#f5b742";
        ctx.lineWidth = 2.2;
        ctx.shadowColor = "#f5b742";
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.moveTo(waypoints[0].x, waypoints[0].y);
        for (let i = 1; i < waypoints.length; i++) {
            ctx.lineTo(waypoints[i].x, waypoints[i].y);
        }
        ctx.stroke();
        ctx.restore();
    }

    // 5. Checkpoints & Base Station Nodes
    waypoints.forEach((wp, idx) => {
        if (idx === 0 && !mapLayers.base) return;
        if (idx > 0 && !mapLayers.checkpoints) return;
        ctx.fillStyle = idx === 0 ? "#2ceaa3" : "#ebd083";
        ctx.beginPath();
        ctx.arc(wp.x, wp.y, idx === 0 ? 4.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#090a0e";
        ctx.lineWidth = 1.2;
        ctx.stroke();
    });

    // 6. Animated MALE UAV Aircraft Icon along Spline
    if (mapLayers.uav) {
        uavProgress = (uavProgress + 0.00075) % 1.0;
        const totalSegs = waypoints.length - 1;
        const segFloat = uavProgress * totalSegs;
        const segIdx = Math.floor(segFloat);
        const t = segFloat - segIdx;

        const p1 = waypoints[segIdx];
        const p2 = waypoints[Math.min(totalSegs, segIdx + 1)];
        const ux = p1.x + (p2.x - p1.x) * t;
        const uy = p1.y + (p2.y - p1.y) * t;
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);

        // Pulsing radar lock halo
        ctx.strokeStyle = "rgba(44, 234, 163, 0.58)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ux, uy, 9 + Math.sin(now * 6) * 3, 0, Math.PI * 2);
        ctx.stroke();

        ctx.save();
        ctx.translate(ux, uy);
        ctx.rotate(angle);
        ctx.fillStyle = "#fef3c7";
        ctx.shadowColor = "#f5b742";
        ctx.shadowBlur = 7;

        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(2, -2);
        ctx.lineTo(0, -11);
        ctx.lineTo(-3, -11);
        ctx.lineTo(-2, -2);
        ctx.lineTo(-8, -1.5);
        ctx.lineTo(-10, -5);
        ctx.lineTo(-11, -5);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-11, 5);
        ctx.lineTo(-10, 5);
        ctx.lineTo(-8, 1.5);
        ctx.lineTo(-2, 2);
        ctx.lineTo(-3, 11);
        ctx.lineTo(0, 11);
        ctx.lineTo(2, 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    ctx.restore();
    requestAnimationFrame(renderTacticalSatelliteMap);
}

window.toggleMapLayer = toggleMapLayer;
window.adjustMapZoom = adjustMapZoom;
window.resetMapZoom = resetMapZoom;

window.addEventListener("DOMContentLoaded", () => {
    requestAnimationFrame(renderTacticalSatelliteMap);
});
