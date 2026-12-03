/**
 * TWIN GCS (CODECREW) — 4-STAGE CINEMATIC BOOT + LOGIN / SIGNUP + LIVE FACE ID SCANNER
 * ====================================================================================
 * 1. Runs the 4-stage startup animation first (0% -> 100%).
 * 2. Opens the Login & Sign Up portal with real webcam Face ID registration & verification.
 * 3. Stores registered users + their captured Face ID photo in localStorage.
 */

const BootLoginController = {
    progress: 0,
    currentStage: 1,
    isPaused: false,
    bootCompleted: false,
    bootInterval: null,
    authMode: "login", // 'login' | 'signup' | 'forgot'
    bootStarfieldRaf: null,
    stage4StreamRaf: null,
    loginHudRaf: null
};

/**
 * Escapes untrusted dynamic strings before HTML interpolation.
 */
function escapeHtml(val) {
    if (val === null || val === undefined) return "";
    return String(val)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getStoredOfficerToken() {
    return (
        sessionStorage.getItem("GCS_OFFICER_TOKEN") ||
        localStorage.getItem("GCS_OFFICER_TOKEN") ||
        ""
    );
}

function saveOfficerSession(token, clearance, rememberMe) {
    clearOfficerSession();
    if (!token) return;
    const store = rememberMe ? localStorage : sessionStorage;
    store.setItem("GCS_OFFICER_TOKEN", token);
    if (clearance) store.setItem("GCS_CLEARANCE", clearance);
    if (rememberMe) {
        localStorage.setItem("GCS_REMEMBER_SESSION", "1");
    } else {
        sessionStorage.setItem("GCS_REMEMBER_SESSION", "0");
    }
}

function clearOfficerSession() {
    ["GCS_OFFICER_TOKEN", "GCS_CLEARANCE", "GCS_REMEMBER_SESSION"].forEach(k => {
        try { sessionStorage.removeItem(k); } catch (e) {}
        try { localStorage.removeItem(k); } catch (e) {}
    });
}

function validateStrongPasswordClient(pwd) {
    if (!pwd || pwd.length < 8) {
        return "Password must be at least 8 characters long.";
    }
    if (!/[A-Z]/.test(pwd)) {
        return "Password must include at least one uppercase letter.";
    }
    if (!/[a-z]/.test(pwd)) {
        return "Password must include at least one lowercase letter.";
    }
    if (!/[0-9]/.test(pwd)) {
        return "Password must include at least one digit.";
    }
    if (!/[^A-Za-z0-9]/.test(pwd)) {
        return "Password must include at least one special character.";
    }
    return null;
}

function lockGcsWorkspaceView() {
    if (typeof window.stopAuthenticatedGcsRuntime === "function") {
        window.stopAuthenticatedGcsRuntime();
    }
    const header = document.getElementById("gcsTopHeader");
    const main = document.getElementById("gcsMainWorkspace");
    if (header) {
        header.classList.add("gcs-locked");
        header.setAttribute("aria-hidden", "true");
    }
    if (main) {
        main.classList.add("gcs-locked");
        main.setAttribute("aria-hidden", "true");
    }
}

function revealAuthenticatedDashboard() {
    if (BootLoginController.bootInterval) {
        clearInterval(BootLoginController.bootInterval);
        BootLoginController.bootInterval = null;
    }
    BootLoginController.bootCompleted = true;

    const bootOverlay = document.getElementById("cinematicBootOverlay");
    const loginOverlay = document.getElementById("tacticalLoginOverlay");
    if (bootOverlay) bootOverlay.classList.add("hidden-overlay");
    if (loginOverlay) loginOverlay.classList.add("hidden-overlay");

    const header = document.getElementById("gcsTopHeader");
    const main = document.getElementById("gcsMainWorkspace");
    if (header) {
        header.classList.remove("gcs-locked");
        header.removeAttribute("aria-hidden");
    }
    if (main) {
        main.classList.remove("gcs-locked");
        main.removeAttribute("aria-hidden");
    }

    if (typeof window.startAuthenticatedGcsRuntime === "function") {
        window.startAuthenticatedGcsRuntime();
    }
    if (typeof window.triggerDashboardOpeningAnimation === "function") {
        window.triggerDashboardOpeningAnimation();
    }
    if (typeof window.dispatchEvent === "function") {
        setTimeout(() => window.dispatchEvent(new Event("resize")), 50);
    }
}

/**
 * Initialize Boot Sequence FIRST on Page Load (or resume verified continuous session)
 */
async function initBootAndLoginSystem() {
    initBootStarfieldCanvas();
    initStage4EngineStreamCanvas();
    initInteractiveHoloEngineCanvas();
    initLoginFftWaveCanvas();

    // Ensure inputs are completely empty on start (no defaults!)
    const uEl = document.getElementById("loginUsername");
    const pEl = document.getElementById("loginPassword");
    if (uEl) uEl.value = "";
    if (pEl) pEl.value = "";

    const bootOverlay = document.getElementById("cinematicBootOverlay");
    const loginOverlay = document.getElementById("tacticalLoginOverlay");
    const existingToken = getStoredOfficerToken();

    if (existingToken) {
        if (bootOverlay) bootOverlay.classList.add("hidden-overlay");
        try {
            const resp = await fetch("/api/auth/profile", {
                headers: { "Authorization": `Bearer ${existingToken}` }
            });
            if (resp.ok) {
                const data = await resp.json();
                if (data && data.ok && data.officer) {
                    updateOfficerProfileUI(data.officer);
                    revealAuthenticatedDashboard();
                    return;
                }
            } else if (resp.status === 401 || resp.status === 403) {
                clearOfficerSession();
            }
        } catch (e) {
            // Enclave unreachable: fail closed and require login overlay
        }
    }

    lockGcsWorkspaceView();
    if (bootOverlay) bootOverlay.classList.remove("hidden-overlay");
    if (loginOverlay) loginOverlay.classList.add("hidden-overlay");

    startCinematicBootSequence();
}

/**
 * Starts (or replays) the 4-Stage Cinematic Boot Sequence from 0% to 100%
 */
function startCinematicBootSequence() {
    const bootOverlay = document.getElementById("cinematicBootOverlay");
    const loginOverlay = document.getElementById("tacticalLoginOverlay");
    if (!bootOverlay) return;

    // Show Boot Overlay on top, Hide Login Overlay until boot finishes
    bootOverlay.classList.remove("hidden-overlay");
    if (loginOverlay) loginOverlay.classList.add("hidden-overlay");

    BootLoginController.progress = 0;
    BootLoginController.currentStage = 1;
    BootLoginController.isPaused = false;
    BootLoginController.bootCompleted = false;

    const pauseBtn = document.getElementById("bootPauseBtn");
    if (pauseBtn) pauseBtn.innerText = "⏸ PAUSE STAGE";

    updateBootUI(0);

    if (BootLoginController.bootInterval) {
        clearInterval(BootLoginController.bootInterval);
    }

    // Smooth progression from 0% to 100% across all 4 stages (~10.5 seconds)
    BootLoginController.bootInterval = setInterval(() => {
        if (BootLoginController.isPaused || BootLoginController.bootCompleted) return;

        BootLoginController.progress += 0.9;
        if (BootLoginController.progress >= 100) {
            BootLoginController.progress = 100;
            updateBootUI(100);
            clearInterval(BootLoginController.bootInterval);
            setTimeout(() => {
                transitionBootToLogin();
            }, 850);
        } else {
            updateBootUI(BootLoginController.progress);
        }
    }, 90);
}

/**
 * Updates active stage slide (1..4), progress bar, and 7 module checkmarks
 */
function updateBootUI(pct) {
    const rounded = Math.min(100, Math.max(0, Math.round(pct)));
    const fillEl = document.getElementById("bootProgressFill");
    const pctEl = document.getElementById("bootProgressPct");
    const capEl = document.getElementById("bootStatusCaption");

    if (fillEl) fillEl.style.width = `${rounded}%`;
    if (pctEl) pctEl.innerText = `${rounded}%`;

    let stage = 1;
    if (rounded < 26) {
        stage = 1;
        if (capEl) capEl.innerText = "INITIALIZING CODECREW SYSTEMS...";
    } else if (rounded < 64) {
        stage = 2;
        if (capEl) capEl.innerText = "LOADING DIGITAL TWIN & AI DIAGNOSTIC MODULES...";
    } else if (rounded < 84) {
        stage = 3;
        if (capEl) capEl.innerText = "SYNCHRONIZING TWIN GCS MALE UAV HANGAR LINK...";
    } else {
        stage = 4;
        if (capEl) capEl.innerText = rounded === 100
            ? "SYSTEMS 100% READY — OPENING OFFICER LOGIN & FACE ID PORTAL..."
            : "CALIBRATING PHOTOREALISTIC 3D ENGINE DIGITAL TWIN...";
    }

    BootLoginController.currentStage = stage;

    for (let i = 1; i <= 4; i++) {
        const slide = document.getElementById(`bootStageSlide${i}`);
        const pill = document.getElementById(`bootStagePill${i}`);
        if (slide) slide.classList.toggle("active", i === stage);
        if (pill) {
            pill.classList.toggle("active", i === stage);
            pill.classList.toggle("completed", i < stage);
        }
    }

    const thresholds = [30, 35, 40, 45, 50, 55, 60];
    for (let m = 0; m < 7; m++) {
        const row = document.getElementById(`bootModRow${m}`);
        const ind = document.getElementById(`bootModInd${m}`);
        if (!row || !ind) continue;

        if (rounded >= thresholds[m]) {
            row.classList.add("done");
            row.classList.remove("active-loading");
            ind.innerText = "✔";
        } else if (m === 0 || rounded >= thresholds[m - 1]) {
            row.classList.remove("done");
            row.classList.add("active-loading");
            ind.innerText = "";
        } else {
            row.classList.remove("done", "active-loading");
            ind.innerText = "";
        }
    }
}

function jumpToBootStage(stageNum) {
    const stageStartPcts = { 1: 0, 2: 30, 3: 65, 4: 85 };
    BootLoginController.progress = stageStartPcts[stageNum] !== undefined ? stageStartPcts[stageNum] : 0;
    updateBootUI(BootLoginController.progress);
}

function toggleBootPause() {
    BootLoginController.isPaused = !BootLoginController.isPaused;
    const btn = document.getElementById("bootPauseBtn");
    if (btn) {
        btn.innerText = BootLoginController.isPaused ? "▶ RESUME INTRO" : "⏸ PAUSE STAGE";
    }
}

/**
 * Hides the 4-Stage Boot Overlay and opens the Login / Registration Portal
 */
function triggerPaneFluidEntrance(paneEl) {
    if (!paneEl) return;
    paneEl.classList.remove("pane-entering");
    void paneEl.offsetWidth;
    paneEl.classList.add("pane-entering");
}

function transitionBootToLogin() {
    BootLoginController.bootCompleted = true;
    if (BootLoginController.bootInterval) {
        clearInterval(BootLoginController.bootInterval);
        BootLoginController.bootInterval = null;
    }
    lockGcsWorkspaceView();
    const bootOverlay = document.getElementById("cinematicBootOverlay");
    const loginOverlay = document.getElementById("tacticalLoginOverlay");
    if (bootOverlay) bootOverlay.classList.add("hidden-overlay");
    if (loginOverlay) {
        loginOverlay.classList.remove("hidden-overlay");
        loginOverlay.classList.remove("overlay-entering");
        void loginOverlay.offsetWidth;
        loginOverlay.classList.add("overlay-entering");
    }

    // Clean inputs - NO DEFAULTS
    const uEl = document.getElementById("loginUsername");
    const pEl = document.getElementById("loginPassword");
    const pinEl = document.getElementById("loginBadgePin");
    if (uEl) uEl.value = "";
    if (pEl) pEl.value = "";
    if (pinEl) pinEl.value = "";

    // Stop boot particle and starfield animation loops
    if (BootLoginController.bootStarfieldRaf) {
        cancelAnimationFrame(BootLoginController.bootStarfieldRaf);
        BootLoginController.bootStarfieldRaf = null;
    }
    if (BootLoginController.stage4StreamRaf) {
        cancelAnimationFrame(BootLoginController.stage4StreamRaf);
        BootLoginController.stage4StreamRaf = null;
    }

    // Start Login HUD animation only while login overlay is visible
    initLoginHudCanvas();
    const activePane = document.querySelector("#tacticalLoginOverlay .auth-form-pane:not(.hidden-pane)");
    triggerPaneFluidEntrance(activePane);
}

/**
 * Switch between 'login', 'signup', and 'forgot' tabs
 */
function switchAuthTab(mode) {
    BootLoginController.authMode = mode;
    const track = document.getElementById("authModeTabsTrack");
    const tabLogin = document.getElementById("tabBtnLogin");
    const tabSignup = document.getElementById("tabBtnSignup");
    const paneLogin = document.getElementById("loginFormPane");
    const paneSignup = document.getElementById("signupFormPane");
    const paneForgot = document.getElementById("forgotPasswordFormPane");
    const paneVerify = document.getElementById("verifyAccountFormPane");

    hideAuthBanner();
    if (paneVerify) paneVerify.classList.add("hidden-pane");
    if (track) track.setAttribute("data-mode", mode);

    if (mode === "signup") {
        if (tabLogin) tabLogin.classList.remove("active");
        if (tabSignup) tabSignup.classList.add("active");
        if (paneLogin) paneLogin.classList.add("hidden-pane");
        if (paneForgot) paneForgot.classList.add("hidden-pane");
        if (paneSignup) {
            paneSignup.classList.remove("hidden-pane");
            triggerPaneFluidEntrance(paneSignup);
        }
    } else if (mode === "forgot") {
        if (tabLogin) tabLogin.classList.remove("active");
        if (tabSignup) tabSignup.classList.remove("active");
        if (paneLogin) paneLogin.classList.add("hidden-pane");
        if (paneSignup) paneSignup.classList.add("hidden-pane");
        if (paneForgot) {
            paneForgot.classList.remove("hidden-pane");
            triggerPaneFluidEntrance(paneForgot);
        }
    } else {
        if (tabSignup) tabSignup.classList.remove("active");
        if (tabLogin) tabLogin.classList.add("active");
        if (paneSignup) paneSignup.classList.add("hidden-pane");
        if (paneForgot) paneForgot.classList.add("hidden-pane");
        if (paneLogin) {
            paneLogin.classList.remove("hidden-pane");
            triggerPaneFluidEntrance(paneLogin);
        }
    }
}

function openForgotPasswordPane() {
    switchAuthTab("forgot");
}

/**
 * Show / Hide password helper
 */
function togglePasswordVisibility(inputId, btnEl) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === "password") {
        input.type = "text";
        if (btnEl) btnEl.innerText = "🙈";
    } else {
        input.type = "password";
        if (btnEl) btnEl.innerText = "👁️";
    }
}

/**
 * Generates a unique 4-digit 2FA Security PIN during registration
 */
function generateRandomSignupPin() {
    const pin = Math.floor(1000 + Math.random() * 9000).toString();
    const pinInp = document.getElementById("signupBadgePin");
    if (pinInp) {
        pinInp.value = pin;
        pinInp.style.borderColor = "#00e676";
        pinInp.style.boxShadow = "0 0 10px rgba(0, 230, 118, 0.4)";
    }
    showAuthBanner(`🎲 Generated 2FA Security PIN: ${pin}. Save this PIN to log in!`, "ok");
    return pin;
}

/**
 * Handles SIGN UP Form Submission (Generates Unique 2FA Security PIN & Registers User)
 */
async function handleSignupSubmit(event) {
    if (event) event.preventDefault();

    const fullName = document.getElementById("signupFullName").value.trim();
    const username = document.getElementById("signupUsername").value.trim();
    const mobile = document.getElementById("signupMobile").value.trim();
    const role = document.getElementById("signupRole").value;
    const password = document.getElementById("signupPassword").value;
    const confirmPwd = document.getElementById("signupConfirmPassword").value;
    const consentEl = document.getElementById("signupPrivacyConsent");
    const consentBox = consentEl ? consentEl.closest(".privacy-consent-box") : null;
    const signupBtn = document.getElementById("btnSignupSubmit");

    if (!fullName || !username || !password) {
        showAuthBanner("⚠ Please fill in your Full Name, Username/Email, and Password.", "err");
        return;
    }

    if (password !== confirmPwd) {
        showAuthBanner("⚠ Password and Confirm Password do not match!", "err");
        return;
    }

    const pwdErr = validateStrongPasswordClient(password);
    if (pwdErr) {
        showAuthBanner(`⚠ Password policy violation: ${pwdErr}`, "err");
        return;
    }

    if (!consentEl || !consentEl.checked) {
        if (consentBox) {
            consentBox.style.borderColor = "#f43f5e";
            consentBox.style.boxShadow = "0 0 12px rgba(244, 63, 94, 0.28)";
        }
        showAuthBanner("⚠ Please accept the Privacy Policy & Privacy Statement checkbox before creating an account.", "err");
        return;
    }
    if (consentBox) {
        consentBox.style.borderColor = "";
        consentBox.style.boxShadow = "";
    }

    let badgePin = "";
    const pinInput = document.getElementById("signupBadgePin");
    if (pinInput && /^\d{4,6}$/.test(pinInput.value.trim())) {
        badgePin = pinInput.value.trim();
    } else {
        badgePin = generateRandomSignupPin();
    }

    if (signupBtn) {
        signupBtn.disabled = true;
        signupBtn.innerHTML = "<span>🛡️</span><span>CREATING ENCLAVE ACCOUNT...</span>";
    }

    try {
        const resp = await fetch("/api/auth/signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                username: username,
                full_name: fullName,
                email: username.includes("@") ? username : `${username}@drdo.gov.in`,
                mobile: mobile || "+91 98110 26054",
                role: role,
                password: password,
                badge_pin: badgePin,
                privacy_accepted: true
            })
        });

        let data = {};
        try {
            data = await resp.json();
        } catch (parseErr) {
            const fallbackMsg = (resp.status === 404 || resp.status === 405)
                ? "Authentication service is offline or unavailable on this host."
                : "Unexpected response from authentication server.";
            data = { detail: fallbackMsg };
        }

        const errMsg = (typeof data.detail === "object" && data.detail !== null)
            ? (data.detail.message || JSON.stringify(data.detail))
            : (data.detail || data.message || "Registration failed.");

        const finalPin = (data && data.badge_pin) || badgePin;
        if (resp.ok && data.ok && data.verification_required) {
            openVerifyAccountPane(username, data.simulated_activation_code, finalPin);
        } else if (!resp.ok || !data.ok) {
            showAuthBanner(`❌ Registration blocked: ${errMsg}`, "err");
        } else {
            const sp = document.getElementById("signupPassword");
            const scp = document.getElementById("signupConfirmPassword");
            if (sp) sp.value = "";
            if (scp) scp.value = "";
            if (consentEl) consentEl.checked = false;

            switchAuthTab("login");
            showAuthBanner(`✔ Account created for ${fullName}! Sign in with your Username/Email & Password (2FA PIN: ${finalPin}).`, "ok");
        }
    } catch (e) {
        showAuthBanner("❌ Authentication server is currently unreachable on this host.", "err");
    } finally {
        if (signupBtn) {
            signupBtn.disabled = false;
            signupBtn.innerHTML = "<span>✅</span><span>CREATE ACCOUNT</span>";
        }
    }

    const loginUserEl = document.getElementById("loginUsername");
    const loginPwdEl = document.getElementById("loginPassword");
    const loginPinEl = document.getElementById("loginBadgePin");
    if (loginUserEl) loginUserEl.value = "";
    if (loginPwdEl) loginPwdEl.value = "";
    if (loginPinEl) loginPinEl.value = "";
}

/**
 * 2-Step Military Account Activation View Controller
 */
function openVerifyAccountPane(username, simCode, badgePin) {
    const track = document.getElementById("authModeTabsTrack");
    const loginPane = document.getElementById("loginFormPane");
    const signupPane = document.getElementById("signupFormPane");
    const forgotPane = document.getElementById("forgotPasswordFormPane");
    const verifyPane = document.getElementById("verifyAccountFormPane");
    
    if (track) track.setAttribute("data-mode", "verify");
    if (loginPane) loginPane.classList.add("hidden-pane");
    if (signupPane) signupPane.classList.add("hidden-pane");
    if (forgotPane) forgotPane.classList.add("hidden-pane");
    if (verifyPane) {
        verifyPane.classList.remove("hidden-pane");
        triggerPaneFluidEntrance(verifyPane);
    }

    const userInp = document.getElementById("verifyAccountUsername");
    const codeInp = document.getElementById("verifyAccountCode");
    const noticeEl = document.getElementById("verifyAccountNotice");

    if (userInp) userInp.value = username;
    if (codeInp && simCode) codeInp.value = simCode;

    if (noticeEl) {
        noticeEl.style.display = "block";
        noticeEl.style.background = "rgba(0, 230, 118, 0.15)";
        noticeEl.style.border = "1px solid #00e676";
        noticeEl.style.color = "#00e676";
        const safeCode = escapeHtml(simCode || "Dispatched (Check Server Log)");
        const pinMsg = badgePin ? ` | <strong>2FA PIN:</strong> <span style="letter-spacing:2px; color:#00f0ff">${escapeHtml(badgePin)}</span>` : "";
        noticeEl.innerHTML = `🛡️ <strong>ACTIVATION CHALLENGE:</strong> 6-Digit Code: <strong>${safeCode}</strong>${pinMsg}. Enter code and click Verify.`;
    }
}

function handleAccountVerificationSubmit(event) {
    if (event) event.preventDefault();
    const username = document.getElementById("verifyAccountUsername").value.trim();
    const code = document.getElementById("verifyAccountCode").value.trim();
    const noticeEl = document.getElementById("verifyAccountNotice");

    if (!code || code.length !== 6) {
        if (noticeEl) {
            noticeEl.style.display = "block";
            noticeEl.style.background = "rgba(255, 23, 68, 0.15)";
            noticeEl.style.border = "1px solid #ff1744";
            noticeEl.style.color = "#ff5252";
            noticeEl.innerHTML = `❌ Please enter a valid 6-digit military activation code.`;
        }
        return;
    }

    fetch("/api/auth/verify-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            identifier: username,
            activation_code: code
        })
    })
    .then(r => r.json().then(data => ({ status: r.status, data })))
    .then(({ status, data }) => {
        if (status === 200 && data.ok) {
            if (data.token) {
                const rememberMe = Boolean(document.getElementById("loginRememberMe")?.checked);
                saveOfficerSession(data.token, data.officer?.clearance, rememberMe);
            }
            switchAuthTab("login");
            showAuthBanner(`✔ Officer identity verified & activated! You can now log in securely.`, "ok");
        } else {
            if (noticeEl) {
                noticeEl.style.display = "block";
                noticeEl.style.background = "rgba(255, 23, 68, 0.15)";
                noticeEl.style.border = "1px solid #ff1744";
                noticeEl.style.color = "#ff5252";
                noticeEl.innerHTML = `❌ Activation Failed: ${escapeHtml(data.message || data.detail || "Invalid code")}`;
            }
        }
    })
    .catch(err => {
        if (noticeEl) {
            noticeEl.style.display = "block";
            noticeEl.style.background = "rgba(255, 23, 68, 0.15)";
            noticeEl.style.border = "1px solid #ff1744";
            noticeEl.style.color = "#ff5252";
            noticeEl.innerHTML = `❌ Activation Network Error: ${escapeHtml(err.message)}`;
        }
    });
}

/**
 * Updates Officer Profile UI across header, sidebar action button, and modal
 */
function updateOfficerProfileUI(officer) {
    if (!officer) return;
    const name = officer.full_name || officer.fullName || "Wg. Cdr. R. Rathore";
    const role = officer.role || "Chief Flight Commander (DRDO ADE)";
    const sector = officer.sector || "CHITRADURGA_ATR";
    const serviceId = officer.service_id || "IAF-DRDO-26054";
    const email = officer.email || "commander@drdo.gov.in";
    const mobile = officer.mobile || "+91 98110 26054";
    const address = officer.address || "Aeronautical Test Range (ATR), DRDO, Chitradurga, Karnataka - 577502";

    // Top Header & Dashboard
    const hdrNameEl = document.getElementById("headerOfficerName");
    if (hdrNameEl) {
        hdrNameEl.innerText = name;
    } else {
        const hdrBadge = document.getElementById("headerCommanderBadge");
        if (hdrBadge) hdrBadge.innerText = `👨‍✈️ ${name}`;
    }
    const setOff = document.getElementById("setOfficerName");
    if (setOff) setOff.innerText = `${name} (${role})`;

    // Sidebar Bottom Profile Button label
    const sideBtnLabel = document.getElementById("sidebarOfficerBtnLabel");
    if (sideBtnLabel) sideBtnLabel.innerText = `${name}`;

    // Profile Modal Inputs
    const pName = document.getElementById("profFullName");
    if (pName) pName.value = name;
    const pServ = document.getElementById("profServiceId");
    if (pServ) pServ.value = serviceId;
    const pMail = document.getElementById("profEmail");
    if (pMail) pMail.value = email;
    const pMob = document.getElementById("profMobile");
    if (pMob) pMob.value = mobile;
    const pAddr = document.getElementById("profAddress");
    if (pAddr) pAddr.value = address;
    const pSec = document.getElementById("profSector");
    if (pSec) pSec.value = sector;
    const pRole = document.getElementById("profRole");
    if (pRole) pRole.value = role;
    const clrBadge = document.getElementById("profileClearanceBadge");
    if (clrBadge) {
        const clrTxt = (officer.clearance || "LEVEL_2_CONFIDENTIAL").replace(/_/g, " ");
        clrBadge.innerText = `🛡️ ${clrTxt}`;
    }
    const delBadge = document.getElementById("deleteAccountIdentityBadge");
    if (delBadge) delBadge.innerText = `${name} (${officer.username || serviceId})`;
}

/**
 * Handles LOGIN Form Submission (Streamlined Fast Military Authentication)
 */
async function handleLoginSubmit(event) {
    if (event) event.preventDefault();

    const usernameInput = document.getElementById("loginUsername").value.trim();
    const passwordInput = document.getElementById("loginPassword").value;
    const rememberMe = Boolean(document.getElementById("loginRememberMe")?.checked);
    const noticeEl = document.getElementById("loginAttemptNotice");
    const loginBtn = document.getElementById("btnLoginSubmit");

    // 1. Enforce Mandatory Fields (Officer ID & Password)
    if (!usernameInput || !passwordInput) {
        showAuthBanner("⚠ Please enter your Officer ID and Military Password.", "err");
        if (noticeEl) {
            noticeEl.style.display = "block";
            noticeEl.style.background = "rgba(255, 23, 68, 0.15)";
            noticeEl.style.border = "1px solid #ff1744";
            noticeEl.style.color = "#ff8a80";
            noticeEl.innerHTML = "🚨 <strong>MANDATORY FIELDS MISSING:</strong> Officer ID and Military Password are required.";
        }
        return;
    }

    if (loginBtn) {
        loginBtn.disabled = true;
        loginBtn.innerHTML = "<span>🛡️</span><span>VALIDATING DEFENSE CREDENTIALS...</span>";
    }

    try {
        const resp = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                username: usernameInput,
                password: passwordInput,
                remember_me: rememberMe,
                sector: "NORTHERN_BORDER_SECTOR"
            })
        });

        let data = {};
        try {
            data = await resp.json();
        } catch (parseErr) {
            const msg = (resp.status === 404 || resp.status === 405)
                ? "Authentication service is offline or unavailable on this host."
                : "Unexpected response from authentication server.";
            data = { detail: msg };
        }

        const serverMsg = (typeof data.detail === "object" && data.detail !== null)
            ? (data.detail.message || JSON.stringify(data.detail))
            : (data.detail || data.message || "Authentication rejected.");

        // 2. Handle Lockout (HTTP 423)
        if (resp.status === 423) {
            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.innerHTML = "<span>🔐</span><span>SIGN IN TO GCS</span>";
            }
            showAuthBanner(`⛔ ${serverMsg}`, "err");
            if (noticeEl) {
                noticeEl.style.display = "block";
                noticeEl.style.background = "rgba(255, 23, 68, 0.25)";
                noticeEl.style.border = "1px solid #ff1744";
                noticeEl.style.color = "#ff5252";
                noticeEl.innerHTML = `🚨 <strong>DEFCON-3 LOCKOUT ACTIVE:</strong> ${escapeHtml(serverMsg)}`;
            }
            return;
        }

        // 3. Handle Rate Limit / WAF / Invalid Credentials / Unverified (HTTP >= 400)
        if (!resp.ok || !data.ok || !data.token) {
            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.innerHTML = "<span>🔐</span><span>SIGN IN TO GCS</span>";
            }
            showAuthBanner(`⚠ ${serverMsg}`, "err");
            if (noticeEl) {
                noticeEl.style.display = "block";
                noticeEl.style.background = "rgba(255, 145, 0, 0.15)";
                noticeEl.style.border = "1px solid #ff9100";
                noticeEl.style.color = "#ffd54f";
                noticeEl.innerHTML = `⚠️ <strong>AUTHENTICATION REJECTED:</strong> ${escapeHtml(serverMsg)}`;
            }
            return;
        }

        // 4. Success (HTTP 200)
        if (noticeEl) noticeEl.style.display = "none";
        if (loginBtn) {
            loginBtn.innerHTML = "<span>✔</span><span>CLEARANCE GRANTED — OPENING AIR-GAPPED GCS...</span>";
        }

        saveOfficerSession(data.token, data.officer?.clearance, rememberMe);
        showAuthBanner(`✔ Password Verified! Welcome, ${data.officer?.full_name || "Officer"}.`, "ok");
        updateOfficerProfileUI(data.officer);

        setTimeout(() => {
            revealAuthenticatedDashboard();
            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.innerHTML = "<span>🔐</span><span>SIGN IN TO GCS</span>";
            }
        }, 200);

    } catch (err) {
        if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.innerHTML = "<span>🔐</span><span>SIGN IN TO GCS</span>";
        }
        showAuthBanner("⚠ Authentication service is currently unreachable on this host.", "err");
        if (noticeEl) {
            noticeEl.style.display = "block";
            noticeEl.style.background = "rgba(255, 23, 68, 0.15)";
            noticeEl.style.border = "1px solid #ff1744";
            noticeEl.style.color = "#ff8a80";
            noticeEl.innerHTML = "⛔ <strong>SERVER OFFLINE:</strong> Fail-closed protection prevents unverified login.";
        }
    }
}

/**
 * Handles Tactical Forgot Password Recovery (2-Step OTP Verification)
 */
let forgotRecoveryStep = 1;

async function handleForgotPasswordSubmit(event) {
    if (event) event.preventDefault();
    const btnSubmit = document.getElementById("btnForgotSubmit");
    const step1Grid = document.getElementById("forgotStep1Grid");
    const step2Grid = document.getElementById("forgotStep2Grid");

    if (forgotRecoveryStep === 1) {
        const email = document.getElementById("forgotEmail").value.trim();
        const serviceId = document.getElementById("forgotServiceId").value.trim();

        if (!email || !serviceId) {
            showAuthBanner("⚠ Please provide both your Registered Email and Officer Service ID.", "err");
            return;
        }

        if (btnSubmit) {
            btnSubmit.disabled = true;
            btnSubmit.innerHTML = "<span>⏳</span><span>VALIDATING CREDENTIALS &amp; GENERATING OTP...</span>";
        }

        try {
            const resp = await fetch("/api/auth/forgot-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, service_id: serviceId })
            });
            let data = {};
            try {
                data = await resp.json();
            } catch (parseErr) {
                data = { detail: "Authentication service is offline or unavailable on this host." };
            }
            if (btnSubmit) btnSubmit.disabled = false;

            if (resp.ok && data.ok) {
                forgotRecoveryStep = 2;
                if (step1Grid) step1Grid.style.display = "none";
                if (step2Grid) step2Grid.style.display = "grid";
                if (btnSubmit) {
                    btnSubmit.innerHTML = "<span>🛡️</span><span>CONFIRM RESET &amp; UPDATE PASSWORD</span>";
                }
                const otpNotice = data.simulated_otp ? ` (Tactical OTP: ${data.simulated_otp})` : "";
                showAuthBanner(`✔ ${data.message}${otpNotice}. Enter the 6-digit code and your new password below.`, "ok");
                const otpInput = document.getElementById("forgotOtp");
                if (otpInput && data.simulated_otp) otpInput.value = data.simulated_otp;
            } else {
                showAuthBanner(`⚠ ${data.detail || data.message || "Authentication challenge failed. Verify Service ID."}`, "err");
            }
        } catch (e) {
            if (btnSubmit) btnSubmit.disabled = false;
            showAuthBanner("⚠ Authentication service is currently unreachable on this host.", "err");
        }
    } else {
        const email = document.getElementById("forgotEmail").value.trim();
        const otp = document.getElementById("forgotOtp").value.trim();
        const newPwd = document.getElementById("forgotNewPwd").value;

        if (!otp || !newPwd) {
            showAuthBanner("⚠ Please enter both the 6-digit OTP and your new password.", "err");
            return;
        }

        const pwdErr = validateStrongPasswordClient(newPwd);
        if (pwdErr) {
            showAuthBanner(`⚠ Password complexity requirement: ${pwdErr}`, "err");
            return;
        }

        if (btnSubmit) {
            btnSubmit.disabled = true;
            btnSubmit.innerHTML = "<span>🔐</span><span>ENCRYPTING &amp; RE-HASHING PASSWORD...</span>";
        }

        try {
            const resp = await fetch("/api/auth/reset-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, otp, new_password: newPwd })
            });
            let data = {};
            try {
                data = await resp.json();
            } catch (_) {
                data = { detail: "Authentication service is offline or unavailable on this host." };
            }
            if (btnSubmit) btnSubmit.disabled = false;

            if (resp.ok && data.ok) {
                showAuthBanner(`✔ ${data.message} You can now log in with your new password.`, "ok");
                // Reset recovery state without auto-filling plaintext password
                forgotRecoveryStep = 1;
                if (step1Grid) step1Grid.style.display = "grid";
                if (step2Grid) step2Grid.style.display = "none";
                if (btnSubmit) btnSubmit.innerHTML = "<span>📩</span><span>REQUEST TACTICAL RESET OTP</span>";

                const loginUser = document.getElementById("loginUsername");
                const loginPwd = document.getElementById("loginPassword");
                if (loginUser) loginUser.value = email;
                if (loginPwd) loginPwd.value = "";

                setTimeout(() => {
                    switchAuthTab("login");
                }, 1200);
            } else {
                showAuthBanner(`⚠ ${data.detail || data.message || "Invalid or expired OTP token."}`, "err");
            }
        } catch (e) {
            if (btnSubmit) btnSubmit.disabled = false;
            showAuthBanner("⚠ Failed to connect to authentication enclave.", "err");
        }
    }
}

/**
 * Officer Profile Modal Controllers
 */
async function openOfficerProfileModal() {
    if (typeof openOfficerProfilePage === "function") {
        openOfficerProfilePage();
        return;
    }
    if (typeof activateWorkspacePage === "function") {
        activateWorkspacePage("officer-profile");
        return;
    }
}

function closeOfficerProfileModal() {
    if (typeof activateWorkspacePage === "function") {
        activateWorkspacePage("dashboard");
    }
}

function switchProfileTab(tab) {
    const infoForm = document.getElementById("profileInfoForm");
    const secForm = document.getElementById("profileSecurityForm");
    const dangerCard = document.getElementById("profileDangerZoneCard");
    const auditPane = document.getElementById("profileAuditPane");
    const tabInfo = document.getElementById("tabBtnProfileInfo");
    const tabSec = document.getElementById("tabBtnProfileSecurity");
    const tabAudit = document.getElementById("tabBtnProfileAudit");
    const banner = document.getElementById("profileModalStatusBanner");
    if (banner) banner.style.display = "none";

    [tabInfo, tabSec, tabAudit].forEach(btn => {
        if (btn) {
            btn.classList.remove("active");
            btn.style.background = "transparent";
            btn.style.borderBottom = "2px solid transparent";
            btn.style.color = "#94a3b8";
        }
    });

    if (infoForm) infoForm.style.display = "none";
    if (secForm) secForm.style.display = "none";
    if (dangerCard) dangerCard.style.display = "none";
    if (auditPane) auditPane.style.display = "none";

    if (tab === "security") {
        if (secForm) secForm.style.display = "block";
        if (dangerCard) dangerCard.style.display = "block";
        if (tabSec) {
            tabSec.classList.add("active");
            tabSec.style.background = "#191b22";
            tabSec.style.borderBottom = "2px solid #f5b742";
            tabSec.style.color = "#fbd378";
        }
    } else if (tab === "audit") {
        if (auditPane) auditPane.style.display = "block";
        if (tabAudit) {
            tabAudit.classList.add("active");
            tabAudit.style.background = "#191b22";
            tabAudit.style.borderBottom = "2px solid #f5b742";
            tabAudit.style.color = "#fbd378";
        }
        loadProfileAuditJournal();
    } else {
        if (infoForm) infoForm.style.display = "block";
        if (tabInfo) {
            tabInfo.classList.add("active");
            tabInfo.style.background = "#191b22";
            tabInfo.style.borderBottom = "2px solid #f5b742";
            tabInfo.style.color = "#fbd378";
        }
    }
}

async function loadProfileAuditJournal() {
    const roleEl = document.getElementById("auditOfficerRoleDisplay");
    const clrEl = document.getElementById("auditOfficerClearanceDisplay");
    const tableBody = document.getElementById("profileAuditLogTableBody") || document.getElementById("auditJournalTableBody");

    const token = getStoredOfficerToken();
    if (!token) {
        if (roleEl) roleEl.innerText = "UNAUTHENTICATED";
        if (clrEl) clrEl.innerText = "LOCKED";
        if (tableBody) {
            tableBody.innerHTML = `<tr><td colspan="4" style="padding:12px; text-align:center; color:#64748b;">Sign in to view live RBAC scopes and the enclave security audit log.</td></tr>`;
        }
        return;
    }

    const headers = { "Authorization": `Bearer ${token}` };

    try {
        const pResp = await fetch("/api/auth/profile", { headers });
        const pData = await pResp.json().catch(() => ({}));
        if (pResp.ok && pData.ok && pData.officer) {
            const off = pData.officer;
            if (roleEl) roleEl.innerText = (off.role || "OFFICER").toUpperCase();
            if (clrEl) clrEl.innerText = off.clearance || "LEVEL_2_CONFIDENTIAL";
        }
    } catch (e) {}

    try {
        const jResp = await fetch("/api/cqrs/audit-log?limit=15", { headers });
        const jData = await jResp.json().catch(() => ({}));
        if (jResp.ok && jData.ok && Array.isArray(jData.journal) && jData.journal.length > 0) {
            if (tableBody) {
                tableBody.innerHTML = jData.journal.map(entry => {
                    const statusTxt = entry.status || entry.verdict || "LOGGED";
                    const isPositive = /SUCCESS|AUTHENTICATED|ENROLLED|VERIFIED|COMMITTED/i.test(statusTxt);
                    const statusColor = isPositive ? "#00e676" : "#fb7185";
                    const ts = entry.timestamp || entry.timestamp_utc || entry.command_id || "-";
                    const evt = entry.event_type || entry.command_type || entry.command || "EVENT";
                    const ip = entry.client_ip || entry.issuer || entry.officer || "Enclave";
                    const act = entry.action ? `${entry.action} (${statusTxt})` : statusTxt;
                    return `
                        <tr style="border-bottom:1px solid rgba(255,255,255,0.06);">
                            <td style="padding:8px 12px; color:#38bdf8; font-weight:700;">${escapeHtml(ts)}</td>
                            <td style="padding:8px 12px; color:#ffd54f;">${escapeHtml(evt)}</td>
                            <td style="padding:8px 12px; color:#cbd5e1;">${escapeHtml(ip)}</td>
                            <td style="padding:8px 12px; color:${statusColor}; font-weight:700;">${escapeHtml(act)}</td>
                        </tr>
                    `;
                }).join("");
            }
        } else if (tableBody) {
            tableBody.innerHTML = `<tr><td colspan="4" style="padding:12px; text-align:center; color:#64748b;">No security audit records yet for this officer.</td></tr>`;
        }
    } catch (err) {
        if (tableBody) {
            tableBody.innerHTML = `<tr><td colspan="4" style="padding:12px; text-align:center; color:#ff5252;">Failed to load audit log: ${escapeHtml(err.message)}</td></tr>`;
        }
    }
}

async function handleProfileUpdateSubmit(event) {
    if (event) event.preventDefault();
    const banner = document.getElementById("profileModalStatusBanner");
    const token = getStoredOfficerToken();

    if (!token) {
        if (banner) {
            banner.style.display = "block";
            banner.style.background = "rgba(255, 23, 68, 0.15)";
            banner.style.border = "1px solid #ff1744";
            banner.style.color = "#ff8a80";
            banner.innerHTML = "⚠ Authenticated enclave session required to modify officer profile.";
        }
        return;
    }

    const payload = {
        full_name: (document.getElementById("profFullName")?.value || "").trim(),
        email: (document.getElementById("profEmail")?.value || "").trim(),
        mobile: (document.getElementById("profMobile")?.value || "").trim(),
        address: (document.getElementById("profAddress")?.value || "").trim(),
        sector: document.getElementById("profSector")?.value || "NORTHERN_BORDER_SECTOR"
    };

    try {
        const resp = await fetch("/api/auth/profile/update", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });
        const data = await resp.json().catch(() => ({}));
        if (banner) {
            banner.style.display = "block";
            if (resp.ok && data.ok) {
                banner.style.background = "rgba(0, 230, 118, 0.15)";
                banner.style.border = "1px solid #00e676";
                banner.style.color = "#00e676";
                banner.innerHTML = `✔ ${escapeHtml(data.message || "Profile updated.")}`;
                if (data.officer) updateOfficerProfileUI(data.officer);
            } else {
                banner.style.background = "rgba(255, 23, 68, 0.15)";
                banner.style.border = "1px solid #ff1744";
                banner.style.color = "#ff8a80";
                banner.innerHTML = `⚠ ${escapeHtml(data.detail || "Profile update failed.")}`;
            }
        }
    } catch (e) {
        if (banner) {
            banner.style.display = "block";
            banner.style.background = "rgba(255, 23, 68, 0.15)";
            banner.style.border = "1px solid #ff1744";
            banner.style.color = "#ff8a80";
            banner.innerHTML = "⚠ Enclave network error: Profile changes were not saved.";
        }
    }
}

async function handleProfilePasswordSubmit(event) {
    if (event) event.preventDefault();
    const banner = document.getElementById("profileModalStatusBanner");
    const curEl = document.getElementById("profCurrentPwd");
    const newEl = document.getElementById("profNewPwd");
    const confEl = document.getElementById("profConfirmPwd");
    const currentPassword = curEl ? curEl.value : "";
    const newPassword = newEl ? newEl.value : "";
    const confirmPassword = confEl ? confEl.value : "";

    const showBannerErr = (htmlMsg) => {
        if (!banner) return;
        banner.style.display = "block";
        banner.style.background = "rgba(255, 23, 68, 0.15)";
        banner.style.border = "1px solid #ff1744";
        banner.style.color = "#ff8a80";
        banner.innerHTML = htmlMsg;
    };

    if (!currentPassword) {
        showBannerErr("⚠ Current password is required.");
        return;
    }

    if (newPassword !== confirmPassword) {
        showBannerErr("⚠ New password and Confirm password do not match.");
        return;
    }

    const pwdErr = validateStrongPasswordClient(newPassword);
    if (pwdErr) {
        showBannerErr(`⚠ Password complexity requirement: ${escapeHtml(pwdErr)}`);
        return;
    }

    const token = getStoredOfficerToken();
    if (!token) {
        showBannerErr("⚠ Authenticated enclave session required to rotate password.");
        return;
    }

    try {
        const resp = await fetch("/api/auth/change-password", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                current_password: currentPassword,
                new_password: newPassword
            })
        });
        const data = await resp.json().catch(() => ({}));
        if (banner) banner.style.display = "block";
        if (resp.ok && data.ok) {
            if (data.token) {
                const persistent = Boolean(localStorage.getItem("GCS_OFFICER_TOKEN"));
                saveOfficerSession(data.token, data.officer?.clearance, persistent);
            }
            if (banner) {
                banner.style.background = "rgba(0, 230, 118, 0.15)";
                banner.style.border = "1px solid #00e676";
                banner.style.color = "#00e676";
                banner.innerHTML = `✔ ${escapeHtml(data.message || "Password updated.")} Your new password is active now.`;
            }
            if (curEl) curEl.value = "";
            if (newEl) newEl.value = "";
            if (confEl) confEl.value = "";
            const strengthFill = document.getElementById("profPwdStrengthBar") || document.getElementById("pwdStrengthFill");
            if (strengthFill) strengthFill.style.width = "0%";
        } else {
            showBannerErr(`⚠ ${escapeHtml(data.detail || "Password update failed.")}`);
        }
    } catch (e) {
        showBannerErr("⚠ Network or server communication error.");
    }
}

function checkPasswordStrength(pwd) {
    const fill = document.getElementById("profPwdStrengthBar") || document.getElementById("pwdStrengthFill");
    if (!fill) return;
    if (!pwd) {
        fill.style.width = "0%";
        return;
    }
    let score = 0;
    if (pwd.length >= 8) score += 25;
    if (pwd.length >= 12) score += 25;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd) && /[0-9]/.test(pwd)) score += 25;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 25;

    fill.style.width = `${score}%`;
    if (score <= 25) {
        fill.style.background = "#ff1744";
    } else if (score <= 50) {
        fill.style.background = "#ff9100";
    } else if (score <= 75) {
        fill.style.background = "#ffd600";
    } else {
        fill.style.background = "#00e676";
    }
}

function handleOfficerLogout() {
    const token = getStoredOfficerToken();
    if (token) {
        fetch("/api/auth/logout", {
            method: "POST",
            headers: { "Authorization": `Bearer ${token}` }
        }).catch(() => {});
    }
    clearOfficerSession();
    closeOfficerProfileModal();
    openLoginScreen();
    showAuthBanner("🔒 Officer session securely terminated. Cryptographic keys revoked on server enclave.", "ok");
}

function openDeleteAccountSection() {
    if (typeof activateWorkspacePage === "function") {
        activateWorkspacePage("officer-profile");
    }
    setTimeout(() => {
        if (typeof switchProfileTab === "function") {
            switchProfileTab("security");
        }
        const danger = document.getElementById("profileDangerZoneCard");
        const input = document.getElementById("profDeleteConfirmInput");
        if (danger) danger.scrollIntoView({ behavior: "smooth", block: "center" });
        if (input) input.focus();
    }, 60);
}

async function handleDeleteAccountSubmit(event) {
    if (event) event.preventDefault();
    const banner = document.getElementById("profileModalStatusBanner");
    const pwdEl = document.getElementById("profDeletePwd");
    const confirmEl = document.getElementById("profDeleteConfirmInput");
    const submitBtn = document.getElementById("btnConfirmDeleteAccount");

    const showProfErr = (msg) => {
        if (banner) {
            banner.style.display = "block";
            banner.style.background = "rgba(244, 63, 94, 0.16)";
            banner.style.border = "1px solid #f43f5e";
            banner.style.color = "#fda4af";
            banner.innerHTML = msg;
            banner.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
    };

    const confirmTxt = (confirmEl ? confirmEl.value : "").trim().toUpperCase();
    if (confirmTxt !== "DELETE") {
        if (confirmEl) confirmEl.style.borderColor = "#ff1744";
        showProfErr("⚠️ Type the exact word <strong>DELETE</strong> (not your username) inside the confirmation box before deleting.");
        return;
    }
    if (confirmEl) confirmEl.style.borderColor = "rgba(244,63,94,0.45)";

    const token = getStoredOfficerToken();
    const pwdVal = pwdEl ? pwdEl.value : "";
    if (!token) {
        showProfErr("⚠️ Authenticated session required to delete your officer account.");
        return;
    }
    if (!pwdVal) {
        showProfErr("⚠️ Enter your current password to verify account deletion.");
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = "⏳ DELETING ENCLAVE ACCOUNT...";
    }

    try {
        const resp = await fetch("/api/auth/delete-account", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({
                password: pwdVal,
                confirmation_text: confirmTxt
            })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok) {
            showProfErr(`❌ ${escapeHtml(data.detail || data.message || "Failed to delete account.")}`);
            return;
        }

        if (pwdEl) pwdEl.value = "";
        if (confirmEl) confirmEl.value = "";
        clearOfficerSession();
        closeOfficerProfileModal();
        openLoginScreen();
        showAuthBanner(`🗑️ Officer account '${data.deleted_username || "account"}' permanently deleted from Sovereign Enclave database.`, "ok");
    } catch (err) {
        showProfErr(`❌ Network error while deleting account: ${escapeHtml(err.message)}`);
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerText = "🗑️ PERMANENTLY DELETE ACCOUNT";
        }
    }
}

function showAuthBanner(msg, type) {
    const el = document.getElementById("authStatusBanner");
    if (!el) return;
    el.innerText = msg;
    el.className = `auth-status-banner show ${type === "err" ? "err" : "ok"}`;
}

function hideAuthBanner() {
    const el = document.getElementById("authStatusBanner");
    if (el) el.className = "auth-status-banner";
}

/**
 * Re-opens the Login / Sign Up Portal from the Dashboard Header
 */
function openLoginScreen() {
    lockGcsWorkspaceView();
    const bootOverlay = document.getElementById("cinematicBootOverlay");
    const loginOverlay = document.getElementById("tacticalLoginOverlay");
    if (bootOverlay) bootOverlay.classList.add("hidden-overlay");
    if (loginOverlay) {
        loginOverlay.classList.remove("hidden-overlay");
        loginOverlay.classList.remove("overlay-entering");
        void loginOverlay.offsetWidth;
        loginOverlay.classList.add("overlay-entering");
    }
    initLoginHudCanvas();
    const activePane = document.querySelector("#tacticalLoginOverlay .auth-form-pane:not(.hidden-pane)");
    triggerPaneFluidEntrance(activePane);
}

/**
 * 60 FPS Starfield Canvas for the 4-Stage Boot Sequence (Throttled when hidden)
 */
function initBootStarfieldCanvas() {
    const canvas = document.getElementById("bootStarfieldCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    const stars = Array.from({ length: 80 }, () => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: Math.random() * 1.5 + 0.4,
        alpha: Math.random() * 0.75 + 0.2,
        speed: Math.random() * 0.35 + 0.08
    }));

    function draw() {
        const bootOverlay = document.getElementById("cinematicBootOverlay");
        if (bootOverlay && !bootOverlay.classList.contains("hidden-overlay")) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            stars.forEach(s => {
                s.y -= s.speed;
                if (s.y < 0) {
                    s.y = canvas.height;
                    s.x = Math.random() * canvas.width;
                }
                ctx.fillStyle = `rgba(165, 235, 255, ${s.alpha})`;
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                ctx.fill();
            });
            requestAnimationFrame(draw);
        } else {
            setTimeout(() => requestAnimationFrame(draw), 1000);
        }
    }
    requestAnimationFrame(draw);
}

/**
 * 60 FPS Laminar Intake Stream & Fiery Exhaust Plume on Stage 4 Engine (Throttled when hidden)
 */
function initStage4EngineStreamCanvas() {
    const canvas = document.getElementById("stage4EngineParticleCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const particles = Array.from({ length: 40 }, (_, i) => ({
        type: i < 20 ? "intake" : "exhaust",
        x: Math.random() * canvas.width,
        y: 135 + (Math.random() - 0.5) * 90,
        vx: Math.random() * 4.5 + 3.0,
        size: Math.random() * 2.8 + 1.2,
        alpha: Math.random() * 0.75 + 0.25
    }));

    function render() {
        const bootOverlay = document.getElementById("cinematicBootOverlay");
        if (bootOverlay && !bootOverlay.classList.contains("hidden-overlay") && BootLoginController.currentStage === 4) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            particles.forEach(p => {
                p.x += p.vx;
                if (p.type === "intake") {
                    if (p.x > 210) p.x = 10;
                    ctx.fillStyle = `rgba(0, 225, 255, ${p.alpha})`;
                    ctx.shadowColor = "#00f0ff";
                } else {
                    if (p.x > canvas.width - 10 || p.x < 430) p.x = 435;
                    ctx.fillStyle = `rgba(255, 110, 20, ${p.alpha})`;
                    ctx.shadowColor = "#ff4500";
                }
                ctx.shadowBlur = 10;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            });
            requestAnimationFrame(render);
        } else {
            setTimeout(() => requestAnimationFrame(render), 1000);
        }
    }
    requestAnimationFrame(render);
}

function initLoginHudCanvas() {
    const canvas = document.getElementById("loginHudCanvas");
    if (!canvas || canvas.dataset.hudReady === "1") return;
    canvas.dataset.hudReady = "1";
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cw = window.innerWidth || 1280;
    let ch = window.innerHeight || 720;
    let isCanvasReady = false;
    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cw = window.innerWidth || canvas.clientWidth || 1280;
        ch = window.innerHeight || canvas.clientHeight || 720;
        canvas.width = Math.floor(cw * dpr);
        canvas.height = Math.floor(ch * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (isCanvasReady) drawFrame(true);
    }
    window.addEventListener("resize", resize);

    let mx = 0;
    let my = 0;
    let curMx = 0;
    let curMy = 0;
    window.addEventListener("mousemove", (e) => {
        const loginOverlay = document.getElementById("tacticalLoginOverlay");
        if (!loginOverlay || loginOverlay.classList.contains("hidden-overlay")) return;
        mx = (e.clientX / Math.max(1, cw) - 0.5) * 2;
        my = (e.clientY / Math.max(1, ch) - 0.5) * 2;
    }, { passive: true });

    const particles = Array.from({ length: 28 }, (_, i) => ({
        x: Math.random() * cw,
        y: Math.random() * ch,
        vy: -(0.18 + Math.random() * 0.36),
        vx: (Math.random() - 0.5) * 0.22,
        r: 1.1 + Math.random() * 1.4,
        tint: i % 5 === 0 ? "44,234,163" : (i % 3 === 0 ? "56,189,248" : "245,183,66"),
        alpha: 0.22 + Math.random() * 0.34
    }));

    const crankcase = [
        [-58, -28, -38], [58, -28, -38], [58, 28, -38], [-58, 28, -38],
        [-58, -28, 38], [58, -28, 38], [58, 28, 38], [-58, 28, 38]
    ];
    const crankcaseEdges = [
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7]
    ];
    const boxerCylinders = [
        { id: 1, dir: -1, cy: -16, cz: -18 },
        { id: 2, dir: 1, cy: -16, cz: 18 },
        { id: 3, dir: -1, cy: 16, cz: 18 },
        { id: 4, dir: 1, cy: 16, cz: -18 }
    ];

    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let phase = 0;

    function drawFrame(fromResize = false) {
        const loginOverlay = document.getElementById("tacticalLoginOverlay");
        if (!loginOverlay || loginOverlay.classList.contains("hidden-overlay")) {
            if (!fromResize) setTimeout(() => requestAnimationFrame(() => drawFrame(false)), 900);
            return;
        }

        const liveW = window.innerWidth || cw;
        const liveH = window.innerHeight || ch;
        if (!fromResize && (Math.abs(liveW - cw) > 2 || Math.abs(liveH - ch) > 2)) {
            resize();
        }

        phase += reduceMotion ? 0.005 : 0.015;
        curMx += (mx - curMx) * 0.06;
        curMy += (my - curMy) * 0.06;

        ctx.clearRect(0, 0, cw, ch);

        const wideDesktop = cw >= 980;
        const cx = cw * 0.5 + curMx * 14;
        const cy = ch * 0.52 + curMy * 10;
        const rx = wideDesktop ? cw * 0.36 : Math.min(cw, ch) * 0.44;
        const ry = Math.min(cw, ch) * 0.42;
        const breath = 1 + Math.sin(phase * 1.4) * 0.014;

        // 1. Wide Option-3 Orbital Gyroscope Halo Framing the Portal
        ctx.save();
        ctx.translate(cx, cy);

        ctx.save();
        ctx.strokeStyle = "rgba(245, 183, 66, 0.24)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([34, 18, 8, 18]);
        ctx.lineDashOffset = -phase * 42;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * breath, ry * breath, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.20)";
        ctx.lineWidth = 1.2;
        ctx.setLineDash([14, 24]);
        ctx.lineDashOffset = phase * 32;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.84, ry * 0.84, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Crisp angular degree ticks around outer halo
        ctx.strokeStyle = "rgba(245, 183, 66, 0.28)";
        ctx.lineWidth = 1.1;
        for (let d = 0; d < 48; d++) {
            const a = (d / 48) * Math.PI * 2 + phase * 0.06;
            const inner = d % 4 === 0 ? 0.945 : 0.972;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * rx * inner, Math.sin(a) * ry * inner);
            ctx.lineTo(Math.cos(a) * rx, Math.sin(a) * ry);
            ctx.stroke();
        }
        ctx.restore();

        // 2. Left Flank: Spinning Turbine Vortex & Holo Intake Flow (Visible clearly beside card)
        const turbX = wideDesktop ? cw * 0.165 + curMx * 16 : cx;
        const turbY = wideDesktop ? ch * 0.46 + curMy * 12 : ch * 0.24;
        const turbR = wideDesktop ? Math.min(cw * 0.088, 118) : 64;
        ctx.save();
        ctx.translate(turbX, turbY);
        const fanGlow = ctx.createRadialGradient(0, 0, 6, 0, 0, turbR * 1.45);
        fanGlow.addColorStop(0, "rgba(56, 189, 248, 0.20)");
        fanGlow.addColorStop(0.55, "rgba(245, 183, 66, 0.06)");
        fanGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = fanGlow;
        ctx.beginPath();
        ctx.arc(0, 0, turbR * 1.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(56, 189, 248, 0.34)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, turbR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(245, 183, 66, 0.28)";
        ctx.beginPath();
        ctx.arc(0, 0, turbR * 0.72, 0, Math.PI * 2);
        ctx.stroke();

        for (let b = 0; b < 11; b++) {
            const ba = phase * 1.9 + (b / 11) * Math.PI * 2;
            ctx.strokeStyle = b % 2 === 0 ? "rgba(56, 189, 248, 0.38)" : "rgba(245, 183, 66, 0.32)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ba) * turbR * 0.2, Math.sin(ba) * turbR * 0.2);
            ctx.quadraticCurveTo(
                Math.cos(ba + 0.35) * turbR * 0.62,
                Math.sin(ba + 0.35) * turbR * 0.62,
                Math.cos(ba + 0.12) * turbR * 0.96,
                Math.sin(ba + 0.12) * turbR * 0.96
            );
            ctx.stroke();
        }
        ctx.fillStyle = "rgba(44, 234, 163, 0.55)";
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 3. Right Flank: Orbiting 3D Rotax 914 F Wireframe Digital Twin
        const yaw = phase * 0.48 + curMx * 0.4;
        const pitch = 0.28 + curMy * 0.22 + Math.sin(phase * 0.75) * 0.06;
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const cosP = Math.cos(pitch);
        const sinP = Math.sin(pitch);
        const twinAnchorX = wideDesktop ? cw * 0.835 + curMx * 16 : cx;
        const twinAnchorY = wideDesktop ? ch * 0.46 + curMy * 14 : ch * 0.78;
        const twinScale = wideDesktop ? Math.max(0.68, Math.min(cw / 1520, ch / 860)) : 0.62;

        function projectTwin(x, y, z) {
            const x1 = x * cosY + z * sinY;
            const z1 = -x * sinY + z * cosY;
            const y1 = y * cosP - z1 * sinP;
            const z2 = y * sinP + z1 * cosP;
            const fov = 420;
            const persp = fov / (fov + z2 + 120);
            return [twinAnchorX + x1 * persp * twinScale, twinAnchorY + y1 * persp * twinScale];
        }

        ctx.save();
        const twinGlow = ctx.createRadialGradient(twinAnchorX, twinAnchorY, 8, twinAnchorX, twinAnchorY, 175 * twinScale);
        twinGlow.addColorStop(0, "rgba(245, 183, 66, 0.16)");
        twinGlow.addColorStop(0.55, "rgba(44, 234, 163, 0.05)");
        twinGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = twinGlow;
        ctx.beginPath();
        ctx.arc(twinAnchorX, twinAnchorY, 175 * twinScale, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(245, 183, 66, 0.34)";
        ctx.lineWidth = 1.3;
        const projCase = crankcase.map(([vx, vy, vz]) => projectTwin(vx, vy, vz));
        crankcaseEdges.forEach(([i, j]) => {
            ctx.beginPath();
            ctx.moveTo(projCase[i][0], projCase[i][1]);
            ctx.lineTo(projCase[j][0], projCase[j][1]);
            ctx.stroke();
        });

        boxerCylinders.forEach((cyl) => {
            const startX = cyl.dir * 58;
            const endX = cyl.dir * 138;
            ctx.strokeStyle = cyl.id % 2 === 0 ? "rgba(56, 189, 248, 0.34)" : "rgba(245, 183, 66, 0.36)";
            ctx.lineWidth = 1.25;
            for (let r = 0; r <= 4; r++) {
                const rxPos = startX + (endX - startX) * (r / 4);
                ctx.beginPath();
                for (let k = 0; k <= 12; k++) {
                    const ang = (k / 12) * Math.PI * 2;
                    const pt = projectTwin(rxPos, cyl.cy + Math.sin(ang) * 23, cyl.cz + Math.cos(ang) * 23);
                    if (k === 0) ctx.moveTo(pt[0], pt[1]);
                    else ctx.lineTo(pt[0], pt[1]);
                }
                ctx.stroke();
            }
            const stroke = Math.sin(phase * 3.8 + cyl.id) * 14 * cyl.dir;
            const pNode = projectTwin(startX + (endX - startX) * 0.5 + stroke, cyl.cy, cyl.cz);
            ctx.fillStyle = "rgba(44, 234, 163, 0.68)";
            ctx.beginPath();
            ctx.arc(pNode[0], pNode[1], 3.4, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();

        // 4. Liquid Harmonic Telemetry Waves (Full-Width Lower Horizon)
        const waves = [
            { yFrac: 0.81, amp: 16, freq: 0.0075, speed: 1.45, color: "rgba(245, 183, 66, 0.34)", fill: "rgba(245, 183, 66, 0.05)" },
            { yFrac: 0.86, amp: 12, freq: 0.0105, speed: -1.15, color: "rgba(56, 189, 248, 0.28)", fill: "rgba(56, 189, 248, 0.04)" },
            { yFrac: 0.90, amp: 9, freq: 0.0135, speed: 0.95, color: "rgba(44, 234, 163, 0.22)", fill: "rgba(44, 234, 163, 0.03)" }
        ];
        waves.forEach((w) => {
            const baseY = ch * w.yFrac;
            ctx.beginPath();
            ctx.moveTo(0, ch);
            for (let x = 0; x <= cw; x += 12) {
                const y = baseY
                    + Math.sin(x * w.freq + phase * w.speed) * w.amp
                    + Math.cos(x * w.freq * 0.55 - phase * w.speed * 0.72) * (w.amp * 0.45);
                ctx.lineTo(x, y);
            }
            ctx.lineTo(cw, ch);
            ctx.closePath();
            ctx.fillStyle = w.fill;
            ctx.fill();

            ctx.beginPath();
            for (let x = 0; x <= cw; x += 12) {
                const y = baseY
                    + Math.sin(x * w.freq + phase * w.speed) * w.amp
                    + Math.cos(x * w.freq * 0.55 - phase * w.speed * 0.72) * (w.amp * 0.45);
                if (x === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = w.color;
            ctx.lineWidth = 1.6;
            ctx.stroke();
        });

        // 5. Drifting Luminous Micro-Embers & Mesh Vectors
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            if (p.y < -12) {
                p.y = ch + 12;
                p.x = Math.random() * cw;
            }
            if (p.x < -12) p.x = cw + 12;
            if (p.x > cw + 12) p.x = -12;

            ctx.fillStyle = `rgba(${p.tint}, ${Math.min(0.75, p.alpha * 1.45)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();

            for (let j = i + 1; j < particles.length; j++) {
                const q = particles[j];
                const dx = p.x - q.x;
                const dy = p.y - q.y;
                const d2 = dx * dx + dy * dy;
                if (d2 < 14000) {
                    ctx.strokeStyle = `rgba(245, 183, 66, ${(1 - d2 / 14000) * 0.11})`;
                    ctx.lineWidth = 0.85;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(q.x, q.y);
                    ctx.stroke();
                }
            }
        }

        if (!fromResize) requestAnimationFrame(() => drawFrame(false));
    }

    isCanvasReady = true;
    resize();
    requestAnimationFrame(() => drawFrame(false));
}

/**
 * ---------------------------------------------------------------------------
 * INTERACTIVE 3D HOLOGRAPHIC DRDO TAPAS BH-201 UAV & AERO ENGINE TWIN
 * ---------------------------------------------------------------------------
 */
const HoloEngineState = {
    mode: "drone", // "drone" (default) | "cyber" | "thermal"
    orbitActive: true,
    yaw: 0.35,
    pitch: 0.22,
    targetYaw: 0.35,
    targetPitch: 0.22,
    isMouseOver: false,
    pulseRadius: 0,
    pulseActive: false,
    pulseAlpha: 0,
    fftPhase: 0
};

function handleHoloMouseMove(event) {
    const wrap = document.getElementById("showcaseCanvasWrapper");
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const mx = (event.clientX - rect.left) / rect.width;
    const my = (event.clientY - rect.top) / rect.height;

    HoloEngineState.isMouseOver = true;
    HoloEngineState.targetYaw = (mx - 0.5) * 2.2;
    HoloEngineState.targetPitch = 0.22 + (my - 0.5) * 1.1;
}

function handleHoloMouseLeave() {
    HoloEngineState.isMouseOver = false;
}

function setHoloEngineMode(mode) {
    HoloEngineState.mode = mode;
    const btnD = document.getElementById("btnHoloModeDrone");
    const btnC = document.getElementById("btnHoloModeCyber");
    const btnT = document.getElementById("btnHoloModeThermal");
    if (btnD) btnD.classList.toggle("active", mode === "drone");
    if (btnC) btnC.classList.toggle("active", mode === "cyber");
    if (btnT) btnT.classList.toggle("active", mode === "thermal");

    const titleEl = document.getElementById("holoShowcaseTitle");
    const subEl = document.getElementById("holoShowcaseSub");
    const tag1 = document.getElementById("holoTagCyl1");
    const tag2 = document.getElementById("holoTagCyl2");
    const tag3 = document.getElementById("holoTagCyl3");
    const tag4 = document.getElementById("holoTagCyl4");
    const tagTurbo = document.getElementById("holoTagTurbo");

    if (mode === "drone") {
        if (titleEl) titleEl.innerText = "DRDO TAPAS BH-201 // 3D UAV ROTATING HOLOGRAPHIC TWIN";
        if (subEl) subEl.innerText = "Tactical Airborne Platform Digital Twin • Indian Defense MALE UAV";
        if (tag1) tag1.innerText = "ALT: 28,500 FT";
        if (tag2) tag2.innerText = "IAS: 142 KTS";
        if (tag3) tag3.innerText = "NavIC: 12 SATS LOCK";
        if (tag4) tag4.innerText = "EO/IR: ACTIVE";
        if (tagTurbo) tagTurbo.innerText = "PUSHER: 2,450 RPM";
    } else if (mode === "cyber") {
        if (titleEl) titleEl.innerText = "ROTAX 914 F // 3D AERO ENGINE CYBER CORE";
        if (subEl) subEl.innerText = "Horizontally Opposed 4-Cylinder Turbocharged Twin • FADEC 2.0";
        if (tag1) tag1.innerText = "CYL-1: 182°C";
        if (tag2) tag2.innerText = "CYL-2: 179°C";
        if (tag3) tag3.innerText = "CYL-3: 185°C";
        if (tag4) tag4.innerText = "CYL-4: 181°C";
        if (tagTurbo) tagTurbo.innerText = "TURBO: 1.35 bar";
    } else if (mode === "thermal") {
        if (titleEl) titleEl.innerText = "THERMAL FLIR // INFRARED THERMODYNAMIC HEATMAP";
        if (subEl) subEl.innerText = "Physics-Informed CHT / EGT Combustion Flamefront Gradient";
        if (tag1) tag1.innerText = "CYL-1: 182°C (OK)";
        if (tag2) tag2.innerText = "CYL-2: 179°C (OK)";
        if (tag3) tag3.innerText = "CYL-3: 185°C (OK)";
        if (tag4) tag4.innerText = "CYL-4: 181°C (OK)";
        if (tagTurbo) tagTurbo.innerText = "TURBINE: 920°C";
    }
}

function triggerHoloPulseScan() {
    HoloEngineState.pulseActive = true;
    HoloEngineState.pulseRadius = 8;
    HoloEngineState.pulseAlpha = 1.0;

    const overlay = document.getElementById("holoScanOverlay");
    if (overlay) {
        overlay.style.background = "radial-gradient(circle, rgba(0, 255, 180, 0.3) 0%, transparent 70%)";
        overlay.style.opacity = "1";
        setTimeout(() => { overlay.style.opacity = "0"; }, 400);
    }
}

function initInteractiveHoloEngineCanvas() {
    const canvas = document.getElementById("loginInteractiveHoloCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    function resize() {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        canvas.width = (rect.width || 560) * dpr;
        canvas.height = (rect.height || 300) * dpr;
        ctx.scale(dpr, dpr);
    }
    resize();
    window.addEventListener("resize", resize);

    // Engine Model Vertices (for engine/thermal modes)
    const baseCrankcase = [
        [-52, -26, -36], [52, -26, -36], [52, 26, -36], [-52, 26, -36],
        [-52, -26, 36], [52, -26, 36], [52, 26, 36], [-52, 26, 36]
    ];
    const crankcaseEdges = [
        [0,1],[1,2],[2,3],[3,0],
        [4,5],[5,6],[6,7],[7,4],
        [0,4],[1,5],[2,6],[3,7]
    ];
    const cylinders = [
        { id: 1, cx: -95, cy: -15, cz: -16, rad: 22, temp: 182 },
        { id: 2, cx: 95, cy: -15, cz: 16, rad: 22, temp: 179 },
        { id: 3, cx: -95, cy: 15, cz: 16, rad: 22, temp: 185 },
        { id: 4, cx: 95, cy: 15, cz: -16, rad: 22, temp: 181 }
    ];
    const turboCenter = [0, -68, 0];

    // DRDO Tapas BH-201 MALE UAV 3D Mesh Geometry
    const droneFuselageRings = [
        { z: 118, cx: 0, cy: -1, rx: 1.5, ry: 1.5 },   // 0. Nose tip
        { z: 95,  cx: 0, cy: -3, rx: 11,  ry: 9 },     // 1. SATCOM radome bulb
        { z: 62,  cx: 0, cy: -4, rx: 14,  ry: 12 },    // 2. Forward avionics
        { z: 15,  cx: 0, cy: -5, rx: 17,  ry: 13 },    // 3. Wing root carry-through
        { z: -20, cx: 0, cy: -4, rx: 15,  ry: 12 },    // 4. Fuel cell midbody
        { z: -52, cx: 0, cy: -3, rx: 13,  ry: 10 },    // 5. Rotax engine cowling
        { z: -68, cx: 0, cy: -4, rx: 7,   ry: 7 }      // 6. Pusher firewall
    ];

    let t = 0;

    function renderHolo() {
        const overlay = document.getElementById("tacticalLoginOverlay");
        if (overlay && overlay.classList.contains("hidden-overlay")) {
            setTimeout(() => requestAnimationFrame(renderHolo), 1000);
            return;
        }

        const rect = canvas.getBoundingClientRect();
        const cw = rect.width || 560;
        const ch = rect.height || 300;
        ctx.clearRect(0, 0, cw, ch);

        t += 0.02;

        // Smooth rotation interpolation
        if (HoloEngineState.isMouseOver) {
            HoloEngineState.yaw += (HoloEngineState.targetYaw - HoloEngineState.yaw) * 0.08;
            HoloEngineState.pitch += (HoloEngineState.targetPitch - HoloEngineState.pitch) * 0.08;
        } else if (HoloEngineState.orbitActive) {
            HoloEngineState.yaw += 0.012; // Continuous elegant 360 rotating drone hologram
            HoloEngineState.pitch = 0.22 + Math.sin(t * 0.6) * 0.04;
        }

        const cosY = Math.cos(HoloEngineState.yaw);
        const sinY = Math.sin(HoloEngineState.yaw);
        const cosP = Math.cos(HoloEngineState.pitch);
        const sinP = Math.sin(HoloEngineState.pitch);

        function project(x, y, z) {
            const x1 = x * cosY + z * sinY;
            const z1 = -x * sinY + z * cosY;
            const y1 = y * cosP - z1 * sinP;
            const z2 = y * sinP + z1 * cosP;
            const fov = 380;
            const scale = fov / (fov + z2 + 95);
            return [cw / 2 + x1 * scale, ch / 2 + y1 * scale, z2, scale];
        }

        const isThermal = HoloEngineState.mode === "thermal";
        const isDrone = HoloEngineState.mode === "drone";
        const primaryColor = isThermal ? "#ff6b00" : (isDrone ? "#00f0ff" : "#00e5ff");
        const secondaryColor = isThermal ? "#ff0055" : (isDrone ? "#00e676" : "#0077ff");
        const gridColor = isThermal ? "rgba(255, 107, 0, 0.16)" : "rgba(0, 212, 255, 0.18)";

        // 1. Holographic Base Radar Ring with Compass & Altitude Plane
        ctx.save();
        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);

        const [gcx, gcy] = project(0, 42, 0);
        const ringScale = cosP * 0.55 + 0.45;
        // Outer Radar Range Ring
        ctx.beginPath();
        ctx.ellipse(gcx, gcy, 180 * ringScale, 75 * ringScale, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Inner Range Ring
        ctx.beginPath();
        ctx.ellipse(gcx, gcy, 110 * ringScale, 46 * ringScale, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Radial Heading Spokes (000°, 090°, 180°, 270°)
        ctx.setLineDash([2, 8]);
        const spokeAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
        spokeAngles.forEach(ang => {
            const sx = Math.cos(ang + HoloEngineState.yaw) * 180;
            const sz = Math.sin(ang + HoloEngineState.yaw) * 180;
            const pSpoke = project(sx, 42, sz);
            ctx.beginPath();
            ctx.moveTo(gcx, gcy);
            ctx.lineTo(pSpoke[0], pSpoke[1]);
            ctx.stroke();
        });

        // Rotating Sweeping Radar Scan Ray
        const scanAng = t * 2.2;
        const scanX = Math.cos(scanAng) * 175;
        const scanZ = Math.sin(scanAng) * 175;
        const pScan = project(scanX, 42, scanZ);
        ctx.strokeStyle = isThermal ? "rgba(255, 107, 0, 0.5)" : "rgba(0, 230, 118, 0.55)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(gcx, gcy);
        ctx.lineTo(pScan[0], pScan[1]);
        ctx.stroke();
        ctx.restore();

        // ===================================================================
        // MODE A: DRDO TAPAS BH-201 MALE UAV 3D ROTATING HOLOGRAPHIC AIRFRAME
        // ===================================================================
        if (isDrone) {
            ctx.save();
            ctx.strokeStyle = primaryColor;
            ctx.lineWidth = 1.5;
            ctx.shadowColor = primaryColor;
            ctx.shadowBlur = 8;

            // Project all fuselage rings
            const ringPolys = droneFuselageRings.map(r => {
                const pts = [];
                const steps = 10;
                for (let i = 0; i < steps; i++) {
                    const ang = (i / steps) * Math.PI * 2;
                    const x = r.cx + Math.cos(ang) * r.rx;
                    const y = r.cy + Math.sin(ang) * r.ry;
                    pts.push(project(x, y, r.z));
                }
                return { z: r.z, pts };
            });

            // Draw fuselage cross-section rings
            ringPolys.forEach(r => {
                ctx.beginPath();
                r.pts.forEach((p, idx) => {
                    if (idx === 0) ctx.moveTo(p[0], p[1]);
                    else ctx.lineTo(p[0], p[1]);
                });
                ctx.closePath();
                ctx.stroke();
            });

            // Longitudinal stringers (Top dorsal, Bottom belly, Left, Right)
            const stringerIndices = [0, 2, 5, 7]; // top, right, bottom, left
            stringerIndices.forEach(sIdx => {
                ctx.beginPath();
                for (let k = 0; k < ringPolys.length; k++) {
                    const pt = ringPolys[k].pts[sIdx];
                    if (k === 0) ctx.moveTo(pt[0], pt[1]);
                    else ctx.lineTo(pt[0], pt[1]);
                }
                ctx.stroke();
            });

            // EO/IR Gimbal Surveillance Turret (under nose at z=88)
            const turretCenter = project(0, 10, 88);
            ctx.fillStyle = "#00e676";
            ctx.beginPath();
            ctx.arc(turretCenter[0], turretCenter[1], 4.5, 0, Math.PI * 2);
            ctx.fill();

            // Downward Laser Designator Beam
            ctx.save();
            ctx.setLineDash([3, 4]);
            ctx.strokeStyle = "rgba(0, 255, 180, 0.45)";
            const turretTarget = project(0, 42, 110);
            ctx.beginPath();
            ctx.moveTo(turretCenter[0], turretCenter[1]);
            ctx.lineTo(turretTarget[0], turretTarget[1]);
            ctx.stroke();
            ctx.restore();

            // ===============================================================
            // High-Aspect Ratio Wings & Winglets
            // ===============================================================
            const wingStations = [
                { x: 17,  lez: 16, tez: -14, y: -4 },
                { x: 42,  lez: 14, tez: -10, y: -4 },
                { x: 88,  lez: 10, tez: -7,  y: -5 },
                { x: 140, lez: 5,  tez: -5,  y: -6 },
                { x: 195, lez: 0,  tez: -3,  y: -8 }
            ];

            [-1, 1].forEach(side => {
                // Leading edge line
                ctx.beginPath();
                for (let i = 0; i < wingStations.length; i++) {
                    const ws = wingStations[i];
                    const p = project(ws.x * side, ws.y, ws.lez);
                    if (i === 0) ctx.moveTo(p[0], p[1]);
                    else ctx.lineTo(p[0], p[1]);
                }
                ctx.stroke();

                // Trailing edge line
                ctx.beginPath();
                for (let i = 0; i < wingStations.length; i++) {
                    const ws = wingStations[i];
                    const p = project(ws.x * side, ws.y, ws.tez);
                    if (i === 0) ctx.moveTo(p[0], p[1]);
                    else ctx.lineTo(p[0], p[1]);
                }
                ctx.stroke();

                // Wing Ribs at stations
                wingStations.forEach(ws => {
                    const ple = project(ws.x * side, ws.y, ws.lez);
                    const pte = project(ws.x * side, ws.y, ws.tez);
                    ctx.beginPath();
                    ctx.moveTo(ple[0], ple[1]);
                    ctx.lineTo(pte[0], pte[1]);
                    ctx.stroke();
                });

                // Aerodynamic Winglets (curved upwards at wingtips)
                const pTipLE = project(195 * side, -8, 0);
                const pTipTE = project(195 * side, -8, -3);
                const pWingletTop = project(204 * side, -24, -2);

                ctx.beginPath();
                ctx.moveTo(pTipLE[0], pTipLE[1]);
                ctx.lineTo(pWingletTop[0], pWingletTop[1]);
                ctx.lineTo(pTipTE[0], pTipTE[1]);
                ctx.stroke();

                // Navigation Strobe Lights on Winglets (Port Red, Starboard Green)
                const strobeCol = side === -1 ? "#ff1744" : "#00e676";
                ctx.fillStyle = strobeCol;
                ctx.shadowColor = strobeCol;
                ctx.shadowBlur = 12;
                ctx.beginPath();
                ctx.arc(pWingletTop[0], pWingletTop[1], 3.8 + Math.sin(t * 8) * 1.2, 0, Math.PI * 2);
                ctx.fill();
            });

            // ===============================================================
            // Twin Tail Booms & Inverted V-Tail
            // ===============================================================
            [-1, 1].forEach(side => {
                const bx = 42 * side;
                const pB0 = project(bx, -4, -10);
                const pB1 = project(bx, -4, -55);
                const pB2 = project(bx, -3, -95);
                const pB3 = project(bx, -3, -125);

                // Boom longitudinal beam
                ctx.beginPath();
                ctx.moveTo(pB0[0], pB0[1]);
                ctx.lineTo(pB1[0], pB1[1]);
                ctx.lineTo(pB2[0], pB2[1]);
                ctx.lineTo(pB3[0], pB3[1]);
                ctx.stroke();

                // Boom rings
                [pB1, pB2].forEach(bp => {
                    ctx.beginPath();
                    ctx.arc(bp[0], bp[1], 3.2, 0, Math.PI * 2);
                    ctx.stroke();
                });

                // Inverted V-Tail Fins
                const pFinTop = project(bx, -30, -132);
                const pFinBottom = project(bx, 10, -128);

                ctx.beginPath();
                ctx.moveTo(pB3[0], pB3[1]);
                ctx.lineTo(pFinTop[0], pFinTop[1]);
                ctx.lineTo(pB3[0], pB3[1]);
                ctx.lineTo(pFinBottom[0], pFinBottom[1]);
                ctx.stroke();

                // White Anti-Collision Strobe on Tail
                ctx.fillStyle = "#ffffff";
                ctx.shadowColor = "#ffffff";
                ctx.shadowBlur = 10;
                ctx.beginPath();
                ctx.arc(pFinTop[0], pFinTop[1], 2.8, 0, Math.PI * 2);
                ctx.fill();
            });

            // Horizontal Stabilizer connecting twin boom fins
            const pStabL = project(-42, -26, -130);
            const pStabR = project(42, -26, -130);
            ctx.beginPath();
            ctx.moveTo(pStabL[0], pStabL[1]);
            ctx.lineTo(pStabR[0], pStabR[1]);
            ctx.stroke();

            // ===============================================================
            // Spinning Pusher Propeller (Behind Engine Nacelle)
            // ===============================================================
            const hubPt = project(0, -4, -72);
            ctx.fillStyle = "#ffd54f";
            ctx.beginPath();
            ctx.arc(hubPt[0], hubPt[1], 4.5, 0, Math.PI * 2);
            ctx.fill();

            // 3 Spinning Propeller Blades
            const propBlades = 3;
            const propRadius = 28;
            const propSpin = t * 18;

            for (let b = 0; b < propBlades; b++) {
                const bAng = propSpin + (b / propBlades) * Math.PI * 2;
                const bx = Math.cos(bAng) * propRadius;
                const by = -4 + Math.sin(bAng) * propRadius;
                const tipPt = project(bx, by, -72);

                ctx.strokeStyle = "#ffd54f";
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(hubPt[0], hubPt[1]);
                ctx.lineTo(tipPt[0], tipPt[1]);
                ctx.stroke();
            }

            // Holographic Propeller Blur Disc Arc
            ctx.strokeStyle = "rgba(255, 213, 79, 0.35)";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            for (let k = 0; k <= 16; k++) {
                const ang = (k / 16) * Math.PI * 2;
                const bx = Math.cos(ang) * propRadius;
                const by = -4 + Math.sin(ang) * propRadius;
                const pt = project(bx, by, -72);
                if (k === 0) ctx.moveTo(pt[0], pt[1]);
                else ctx.lineTo(pt[0], pt[1]);
            }
            ctx.stroke();

            // Tricycle Landing Gear Struts
            const pNoseStrutTop = project(0, 8, 70);
            const pNoseStrutBot = project(0, 22, 70);
            ctx.strokeStyle = "#00d4ff";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(pNoseStrutTop[0], pNoseStrutTop[1]);
            ctx.lineTo(pNoseStrutBot[0], pNoseStrutBot[1]);
            ctx.stroke();

            [-34, 34].forEach(gx => {
                const pMainTop = project(gx, 5, -8);
                const pMainBot = project(gx, 23, -8);
                ctx.beginPath();
                ctx.moveTo(pMainTop[0], pMainTop[1]);
                ctx.lineTo(pMainBot[0], pMainBot[1]);
                ctx.stroke();
            });

            ctx.restore();

        } else {
            // ===============================================================
            // MODE B & C: ROTAX 914 F ENGINE CYBER / THERMAL HEATMAP
            // ===============================================================
            ctx.save();
            ctx.strokeStyle = primaryColor;
            ctx.lineWidth = 1.6;
            ctx.shadowColor = primaryColor;
            ctx.shadowBlur = 8;

            const projCrank = baseCrankcase.map(([x, y, z]) => project(x, y, z));
            crankcaseEdges.forEach(([i, j]) => {
                const p1 = projCrank[i];
                const p2 = projCrank[j];
                ctx.beginPath();
                ctx.moveTo(p1[0], p1[1]);
                ctx.lineTo(p2[0], p2[1]);
                ctx.stroke();
            });

            cylinders.forEach(cyl => {
                const numRings = 5;
                const dir = cyl.cx < 0 ? -1 : 1;
                const startX = dir > 0 ? 52 : -52;
                const endX = dir > 0 ? 122 : -122;

                for (let r = 0; r <= numRings; r++) {
                    const rx = startX + (endX - startX) * (r / numRings);
                    const ringCol = isThermal
                        ? (cyl.temp > 182 ? "#ff2a2a" : "#ff9100")
                        : (r === numRings ? "#00e676" : "#00d4ff");

                    ctx.strokeStyle = ringCol;
                    ctx.lineWidth = r === numRings ? 2.0 : 1.2;
                    ctx.beginPath();
                    const ringPts = 12;
                    for (let k = 0; k <= ringPts; k++) {
                        const ang = (k / ringPts) * Math.PI * 2;
                        const y = cyl.cy + Math.sin(ang) * cyl.rad;
                        const z = cyl.cz + Math.cos(ang) * cyl.rad;
                        const pt = project(rx, y, z);
                        if (k === 0) ctx.moveTo(pt[0], pt[1]);
                        else ctx.lineTo(pt[0], pt[1]);
                    }
                    ctx.stroke();
                }

                // Central Piston stroke node
                const strokeOffset = Math.sin(t * 4 + cyl.id) * 14;
                const pistonPt = project(startX + (endX - startX) * 0.5 + strokeOffset * dir, cyl.cy, cyl.cz);
                ctx.fillStyle = isThermal ? "#ff3d00" : "#00f0ff";
                ctx.beginPath();
                ctx.arc(pistonPt[0], pistonPt[1], 3.5, 0, Math.PI * 2);
                ctx.fill();

                // Spark plug head
                const headPt = project(endX, cyl.cy, cyl.cz);
                ctx.fillStyle = cyl.id === 3 ? "#ff9100" : "#00e676";
                ctx.beginPath();
                ctx.arc(headPt[0], headPt[1], 4.5, 0, Math.PI * 2);
                ctx.fill();
            });

            // Turbocharger Impeller
            const turboPt = project(turboCenter[0], turboCenter[1], turboCenter[2]);
            ctx.strokeStyle = isThermal ? "#ff1744" : "#00f0ff";
            ctx.lineWidth = 1.8;
            const blades = 8;
            const bladeLen = 22;
            for (let b = 0; b < blades; b++) {
                const bAng = t * 6 + (b / blades) * Math.PI * 2;
                const bx = turboCenter[0] + Math.cos(bAng) * bladeLen;
                const by = turboCenter[1] + Math.sin(bAng) * (bladeLen * 0.6);
                const bz = turboCenter[2] + Math.sin(bAng) * (bladeLen * 0.4);
                const pBlade = project(bx, by, bz);
                ctx.beginPath();
                ctx.moveTo(turboPt[0], turboPt[1]);
                ctx.lineTo(pBlade[0], pBlade[1]);
                ctx.stroke();
            }

            ctx.restore();
        }

        // ===================================================================
        // 5. Diagnostic Sonar Pulse Scan Wave if triggered
        // ===================================================================
        if (HoloEngineState.pulseActive) {
            HoloEngineState.pulseRadius += 5.5;
            HoloEngineState.pulseAlpha -= 0.02;

            if (HoloEngineState.pulseAlpha <= 0) {
                HoloEngineState.pulseActive = false;
            } else {
                const [cx, cy] = project(0, 0, 0);
                ctx.save();
                ctx.strokeStyle = `rgba(0, 255, 180, ${HoloEngineState.pulseAlpha})`;
                ctx.lineWidth = 2.5;
                ctx.shadowColor = "#00e676";
                ctx.shadowBlur = 16;
                ctx.beginPath();
                ctx.arc(cx, cy, HoloEngineState.pulseRadius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }

        requestAnimationFrame(renderHolo);
    }

    requestAnimationFrame(renderHolo);
}


function initLoginFftWaveCanvas() {
    const canvas = document.getElementById("loginFftWaveCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let phase = 0;
    function renderWave() {
        const overlay = document.getElementById("tacticalLoginOverlay");
        if (overlay && overlay.classList.contains("hidden-overlay")) {
            setTimeout(() => requestAnimationFrame(renderWave), 1000);
            return;
        }

        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        phase += 0.04;

        // Gradient wave
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, "#00d4ff");
        grad.addColorStop(0.5, "#00e676");
        grad.addColorStop(1, "#00f0ff");

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, h / 2);

        for (let x = 0; x < w; x += 4) {
            const freq1 = Math.sin((x * 0.035) + phase) * 8;
            const freq2 = Math.cos((x * 0.07) - phase * 1.5) * 4;
            const freq3 = Math.sin((x * 0.12) + phase * 2.2) * 2;
            const y = h / 2 + freq1 + freq2 + freq3;
            ctx.lineTo(x, y);
        }

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.8;
        ctx.shadowColor = "#00f0ff";
        ctx.shadowBlur = 6;
        ctx.stroke();

        ctx.strokeStyle = "rgba(0, 212, 255, 0.15)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
        ctx.restore();

        requestAnimationFrame(renderWave);
    }
    requestAnimationFrame(renderWave);
}

/**
 * Privacy Policy & Privacy Statement Modal Controllers
 */
function switchPrivacyPolicyTab(tab) {
    const mode = tab === "statement" ? "statement" : "policy";
    const btnPolicy = document.getElementById("tabBtnPrivacyPolicy");
    const btnStatement = document.getElementById("tabBtnPrivacyStatement");
    const panelPolicy = document.getElementById("privacyPolicyTabPanel");
    const panelStatement = document.getElementById("privacyStatementTabPanel");

    if (btnPolicy) btnPolicy.classList.toggle("active", mode === "policy");
    if (btnStatement) btnStatement.classList.toggle("active", mode === "statement");
    if (panelPolicy) panelPolicy.classList.toggle("hidden-panel", mode !== "policy");
    if (panelStatement) panelStatement.classList.toggle("hidden-panel", mode !== "statement");
}

function openPrivacyPolicyModal(tab) {
    const modal = document.getElementById("privacyPolicyModal");
    if (!modal) return;
    switchPrivacyPolicyTab(tab || "policy");
    modal.classList.remove("hidden-modal");
}

function closePrivacyPolicyModal() {
    const modal = document.getElementById("privacyPolicyModal");
    if (modal) modal.classList.add("hidden-modal");
}

function acceptPrivacyPolicyAndClose() {
    const consentEl = document.getElementById("signupPrivacyConsent");
    if (consentEl) {
        consentEl.checked = true;
        const box = consentEl.closest(".privacy-consent-box");
        if (box) {
            box.style.borderColor = "#2ceaa3";
            box.style.boxShadow = "0 0 12px rgba(44, 234, 163, 0.25)";
        }
    }
    closePrivacyPolicyModal();
}

document.addEventListener("keydown", function(e) {
    if (e.key === "Escape") {
        const modal = document.getElementById("privacyPolicyModal");
        if (modal && !modal.classList.contains("hidden-modal")) {
            closePrivacyPolicyModal();
        }
    }
});

// Export functions globally
window.startCinematicBootSequence = startCinematicBootSequence;
window.jumpToBootStage = jumpToBootStage;
window.toggleBootPause = toggleBootPause;
window.transitionBootToLogin = transitionBootToLogin;
window.switchAuthTab = switchAuthTab;
window.openForgotPasswordPane = openForgotPasswordPane;
window.handleForgotPasswordSubmit = handleForgotPasswordSubmit;
window.togglePasswordVisibility = togglePasswordVisibility;
window.generateRandomSignupPin = generateRandomSignupPin;
window.handleSignupSubmit = handleSignupSubmit;
window.handleLoginSubmit = handleLoginSubmit;
window.openLoginScreen = openLoginScreen;
window.openOfficerProfileModal = openOfficerProfileModal;
window.closeOfficerProfileModal = closeOfficerProfileModal;
window.switchProfileTab = switchProfileTab;
window.handleProfileUpdateSubmit = handleProfileUpdateSubmit;
window.handleProfilePasswordSubmit = handleProfilePasswordSubmit;
window.checkPasswordStrength = checkPasswordStrength;
window.handleOfficerLogout = handleOfficerLogout;
window.openDeleteAccountSection = openDeleteAccountSection;
window.handleDeleteAccountSubmit = handleDeleteAccountSubmit;
window.updateOfficerProfileUI = updateOfficerProfileUI;
window.escapeHtml = escapeHtml;
window.getStoredOfficerToken = getStoredOfficerToken;
window.saveOfficerSession = saveOfficerSession;
window.clearOfficerSession = clearOfficerSession;
window.revealAuthenticatedDashboard = revealAuthenticatedDashboard;
window.lockGcsWorkspaceView = lockGcsWorkspaceView;
window.openVerifyAccountPane = openVerifyAccountPane;
window.handleAccountVerificationSubmit = handleAccountVerificationSubmit;
window.loadProfileAuditJournal = loadProfileAuditJournal;
window.setHoloEngineMode = setHoloEngineMode;
window.triggerHoloPulseScan = triggerHoloPulseScan;
window.handleHoloMouseMove = handleHoloMouseMove;
window.handleHoloMouseLeave = handleHoloMouseLeave;
window.openPrivacyPolicyModal = openPrivacyPolicyModal;
window.closePrivacyPolicyModal = closePrivacyPolicyModal;
window.switchPrivacyPolicyTab = switchPrivacyPolicyTab;
window.acceptPrivacyPolicyAndClose = acceptPrivacyPolicyAndClose;

document.addEventListener("DOMContentLoaded", initBootAndLoginSystem);


/**
 * Production Hardening & Anti-Tamper Immutability Guard
 */
(function lockProductionEnvironment() {
    // Disable right-click inspection
    document.addEventListener("contextmenu", function(e) {
        e.preventDefault();
    }, { capture: true });

    // Block keyboard inspection shortcuts
    document.addEventListener("keydown", function(e) {
        if (e.key === "F12" || 
            (e.ctrlKey && e.shiftKey && (e.key === "I" || e.key === "J" || e.key === "C")) ||
            (e.ctrlKey && (e.key === "u" || e.key === "U"))) {
            e.preventDefault();
            return false;
        }
    }, { capture: true });

    // Ensure entire workspace is immutable
    document.querySelectorAll("[contenteditable]").forEach(el => el.removeAttribute("contenteditable"));

    // Suppress console debug logging in production
    if (window.console) {
        const noop = function() {};
        window.console.debug = noop;
    }
})();
