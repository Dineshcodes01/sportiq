/**
 * SportIQ Client-Side Application Engine
 * Connects all 9 sidebar modules to actual FastAPI backend endpoints.
 */

const API_BASE = "/api";

// State
let authToken = localStorage.getItem("sportiq_token") || null;
let currentUser = null;
let currentModule = "dashboard";
let selectedVideoMatchId = null;
let selectedTrackId = null;

// Initialization
document.addEventListener("DOMContentLoaded", () => {
    setupAuthListeners();
    setupNavigationListeners();
    if (authToken) {
        verifySession();
    } else {
        showAuthModal(true);
    }
});

function getHeaders(isJson = true) {
    const headers = {};
    if (isJson) headers["Content-Type"] = "application/json";
    if (authToken) headers["Authorization"] = `Bearer ${authToken}`;
    return headers;
}

// ----------------- AUTHENTICATION -----------------
function setupAuthListeners() {
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const toggleToRegister = document.getElementById("toggleToRegister");
    const toggleToLogin = document.getElementById("toggleToLogin");

    if (toggleToRegister) {
        toggleToRegister.addEventListener("click", (e) => {
            e.preventDefault();
            document.getElementById("loginCard").style.display = "none";
            document.getElementById("registerCard").style.display = "block";
        });
    }

    if (toggleToLogin) {
        toggleToLogin.addEventListener("click", (e) => {
            e.preventDefault();
            document.getElementById("registerCard").style.display = "none";
            document.getElementById("loginCard").style.display = "block";
        });
    }

    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = document.getElementById("loginEmail").value;
            const password = document.getElementById("loginPassword").value;
            try {
                const res = await fetch(`${API_BASE}/auth/login`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, password })
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.detail || "Login failed");

                authToken = data.access_token;
                localStorage.setItem("sportiq_token", authToken);
                currentUser = data.user;
                showAuthModal(false);
                updateUserDisplay();
                loadModule("dashboard");
            } catch (err) {
                alert(err.message);
            }
        });
    }

    if (registerForm) {
        registerForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const full_name = document.getElementById("regName").value;
            const email = document.getElementById("regEmail").value;
            const password = document.getElementById("regPassword").value;
            const sport = document.getElementById("regSport").value;
            const position = document.getElementById("regPosition").value;

            try {
                const res = await fetch(`${API_BASE}/auth/register`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ full_name, email, password, sport, position })
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.detail || "Registration failed");

                authToken = data.access_token;
                localStorage.setItem("sportiq_token", authToken);
                currentUser = data.user;
                showAuthModal(false);
                updateUserDisplay();
                loadModule("dashboard");
            } catch (err) {
                alert(err.message);
            }
        });
    }
}

async function verifySession() {
    try {
        const res = await fetch(`${API_BASE}/auth/me`, { headers: getHeaders() });
        if (res.ok) {
            const data = await res.json();
            currentUser = data.user;
            showAuthModal(false);
            updateUserDisplay();
            loadModule("dashboard");
        } else {
            logout();
        }
    } catch {
        logout();
    }
}

function logout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem("sportiq_token");
    showAuthModal(true);
}

function showAuthModal(show) {
    const authContainer = document.getElementById("authContainer");
    if (authContainer) authContainer.style.display = show ? "flex" : "none";
}

function updateUserDisplay() {
    if (!currentUser) return;
    document.getElementById("sidebarUserName").textContent = currentUser.full_name || "Athlete";
    document.getElementById("sidebarUserSport").textContent = `${currentUser.sport || 'Sports'} - ${currentUser.position || 'Player'}`;
}

// ----------------- SIDEBAR NAVIGATION -----------------
function setupNavigationListeners() {
    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", (e) => {
            e.preventDefault();
            const moduleName = link.getAttribute("data-module");
            if (moduleName) loadModule(moduleName);
        });
    });

    document.getElementById("logoutBtn")?.addEventListener("click", (e) => {
        e.preventDefault();
        logout();
    });
}

function loadModule(moduleName) {
    currentModule = moduleName;
    document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
    document.querySelector(`[data-module="${moduleName}"]`)?.classList.add("active");

    const pageTitle = document.getElementById("pageTitle");
    const content = document.getElementById("mainContent");

    const titles = {
        "dashboard": "Dashboard Overview",
        "profile": "My Profile & Athlete Stats",
        "upload": "Upload Match Video",
        "analysis": "AI Video Analysis & Player Tracking",
        "reports": "Performance Reports",
        "coach": "SportIQ AI Coach",
        "training": "Personalized Training Planner",
        "history": "Match History & Repertoire",
        "settings": "Account Settings & Security"
    };

    pageTitle.textContent = titles[moduleName] || "SportIQ";

    // Call individual module renders
    if (moduleName === "dashboard") renderDashboard(content);
    else if (moduleName === "profile") renderProfile(content);
    else if (moduleName === "upload") renderUpload(content);
    else if (moduleName === "analysis") renderAnalysis(content);
    else if (moduleName === "reports") renderReports(content);
    else if (moduleName === "coach") renderCoach(content);
    else if (moduleName === "training") renderTraining(content);
    else if (moduleName === "history") renderHistory(content);
    else if (moduleName === "settings") renderSettings(content);
}

// ----------------- 1. DASHBOARD MODULE -----------------
async function renderDashboard(container) {
    container.innerHTML = `<div style="text-align:center; padding: 2rem;">Loading athlete performance statistics...</div>`;
    try {
        const res = await fetch(`${API_BASE}/dashboard/stats`, { headers: getHeaders() });
        const data = await res.json();
        const m = data.metrics;
        const skills = data.skills_breakdown;

        container.innerHTML = `
            <div class="stats-grid">
                <div class="stat-card">
                    <span class="stat-label">Matches Analyzed</span>
                    <span class="stat-value">${m.matches_analyzed}</span>
                    <span class="stat-sub">Total matches uploaded: ${m.total_matches_uploaded}</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Average Performance</span>
                    <span class="stat-value">${m.average_performance}<small style="font-size:1rem;color:var(--text-secondary)"> / 100</small></span>
                    <span class="stat-sub">Overall score index</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Strongest Skill</span>
                    <span class="stat-value" style="font-size: 1.35rem; color: var(--accent-green)">${m.strongest_skill}</span>
                    <span class="stat-sub">Consistently peak rating</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Weakest Skill</span>
                    <span class="stat-value" style="font-size: 1.35rem; color: var(--accent-amber)">${m.weakest_skill}</span>
                    <span class="stat-sub">Target for next training session</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Active Training Plans</span>
                    <span class="stat-value">${m.training_sessions}</span>
                    <span class="stat-sub">Structured workout regimens</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Improvement Rate</span>
                    <span class="stat-value" style="color:var(--primary-cyan)">+${m.overall_improvement_pct}%</span>
                    <span class="stat-sub">Historical progression</span>
                </div>
            </div>

            <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 1.5rem;">
                <div class="panel">
                    <div class="panel-header">
                        <h3 class="panel-title">Performance Progression</h3>
                    </div>
                    <canvas id="performanceChart" height="130"></canvas>
                </div>

                <div class="panel">
                    <div class="panel-header">
                        <h3 class="panel-title">Skill Breakdown</h3>
                    </div>
                    <div style="display:flex; flex-direction:column; gap: 1rem; margin-top: 0.5rem;">
                        ${Object.entries(skills).map(([skill, val]) => `
                            <div>
                                <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:0.35rem;">
                                    <span>${skill}</span>
                                    <span style="font-weight:700; color:var(--primary-cyan)">${Math.round(val)}%</span>
                                </div>
                                <div class="progress-bar-bg">
                                    <div class="progress-bar-fill" style="width: ${val}%"></div>
                                </div>
                            </div>
                        `).join("")}
                    </div>
                </div>
            </div>

            <div class="panel" style="margin-top: 1.25rem;">
                <div class="panel-header">
                    <h3 class="panel-title">Weekly Improvement &amp; Daily Activities</h3>
                    <span class="badge badge-success">Last 7 Days</span>
                </div>
                <canvas id="weeklyActivityChart" height="170"></canvas>
            </div>

            <div class="dashboard-split" style="margin-top: 1.25rem;">
                <div class="panel">
                    <div class="panel-header">
                        <h3 class="panel-title">Skill Radar Profile</h3>
                        <span class="badge badge-success">5-Axis</span>
                    </div>
                    <canvas id="skillRadarChart" height="220"></canvas>
                </div>
                <div class="panel">
                    <div class="panel-header">
                        <h3 class="panel-title">Overall Readiness Gauge</h3>
                        <span class="badge badge-success">Avg Score</span>
                    </div>
                    <canvas id="scoreDonutChart" height="220"></canvas>
                </div>
            </div>
        `;

        // Render simple canvas trendline chart
        drawPerformanceCanvas(data.chart_data);
        drawWeeklyActivityCanvas(data.weekly_activity);
        drawSkillRadarCanvas(skills);
        drawScoreDonutCanvas(data.metrics?.average_performance || 0);
    } catch (err) {
        container.innerHTML = `<div style="color:red">Failed to load dashboard: ${err.message}</div>`;
    }
}

function drawSkillRadarCanvas(skills) {
    const canvas = document.getElementById("skillRadarChart");
    if (!canvas || !skills) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.width = Math.max(240, canvas.parentElement.clientWidth - 40);
    const height = canvas.height = 220;
    ctx.clearRect(0, 0, width, height);

    const entries = Object.entries(skills);
    if (!entries.length) return;
    const cx = width / 2, cy = height / 2 + 4;
    const maxR = Math.min(width, height) * 0.34;
    const n = entries.length;

    // Grid polygons
    [0.33, 0.66, 1.0].forEach(level => {
        ctx.beginPath();
        entries.forEach((_, i) => {
            const a = (Math.PI * 2 * i) / n - Math.PI / 2;
            const x = cx + Math.cos(a) * maxR * level;
            const y = cy + Math.sin(a) * maxR * level;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.lineWidth = 1;
        ctx.stroke();
    });

    // Axes & labels
    entries.forEach(([label], i) => {
        const a = (Math.PI * 2 * i) / n - Math.PI / 2;
        const x = cx + Math.cos(a) * maxR;
        const y = cy + Math.sin(a) * maxR;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x, y);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
        ctx.stroke();

        const lx = cx + Math.cos(a) * (maxR + 18);
        const ly = cy + Math.sin(a) * (maxR + 16);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(label.split(" ")[0], lx, ly + 4);
    });

    // Data polygon
    ctx.beginPath();
    entries.forEach(([, val], i) => {
        const a = (Math.PI * 2 * i) / n - Math.PI / 2;
        const r = (Math.min(100, Math.max(0, val)) / 100) * maxR;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = "rgba(6, 182, 212, 0.26)";
    ctx.fill();
    ctx.strokeStyle = "#06b6d4";
    ctx.lineWidth = 2;
    ctx.stroke();
}

function drawScoreDonutCanvas(avgScore) {
    const canvas = document.getElementById("scoreDonutChart");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.width = Math.max(240, canvas.parentElement.clientWidth - 40);
    const height = canvas.height = 220;
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2, cy = height / 2;
    const r = Math.min(width, height) * 0.36;
    const score = Math.min(100, Math.max(0, Number(avgScore) || 0));

    // Background track
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
    ctx.lineWidth = 16;
    ctx.stroke();

    // Active progress arc
    const start = -Math.PI / 2;
    const end = start + (Math.PI * 2 * score) / 100;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, end);
    ctx.strokeStyle = score >= 80 ? "#10b981" : score >= 60 ? "#06b6d4" : "#f59e0b";
    ctx.lineWidth = 16;
    ctx.lineCap = "round";
    ctx.stroke();

    // Center label
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 32px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(score.toFixed(1), cx, cy + 6);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px sans-serif";
    ctx.fillText("OUT OF 100", cx, cy + 28);
}

function drawWeeklyActivityCanvas(weekly) {
    const canvas = document.getElementById("weeklyActivityChart");
    if (!canvas || !weekly || !weekly.labels) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.width = Math.max(280, canvas.parentElement.clientWidth - 40);
    const height = canvas.height = 175;
    ctx.clearRect(0, 0, width, height);

    const labels = weekly.labels;
    const scores = weekly.avg_scores || [];
    const activities = weekly.activities || [];
    const n = labels.length;
    const padLeft = 36, padBottom = 32, padTop = 22, padRight = 16;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;
    const step = chartW / n;
    const barW = Math.min(38, step * 0.52);

    // Subtle horizontal grid lines
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1;
    [0, 50, 100].forEach(val => {
        const y = padTop + chartH - (val / 100) * chartH;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();
        ctx.fillStyle = "#64748b";
        ctx.font = "11px sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(val, padLeft - 6, y + 4);
    });

    labels.forEach((lbl, i) => {
        const cx = padLeft + i * step + step / 2;
        const score = scores[i] || 0;
        const count = activities[i] || 0;
        const barH = Math.max(score > 0 ? 6 : 2, (score / 100) * chartH);
        const y = padTop + chartH - barH;

        ctx.fillStyle = score > 0 ? "#06b6d4" : "rgba(148, 163, 184, 0.2)";
        ctx.fillRect(cx - barW / 2, y, barW, barH);

        ctx.fillStyle = score > 0 ? "#38bdf8" : "#64748b";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(score > 0 ? `${score}` : (count > 0 ? `${count}x` : "—"), cx, y - 5);

        ctx.fillStyle = "#94a3b8";
        ctx.font = "11px sans-serif";
        ctx.fillText(lbl, cx, height - 10);
    });
}

function drawPerformanceCanvas(chartData) {
    const canvas = document.getElementById("performanceChart");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.width = canvas.parentElement.clientWidth - 40;
    const height = canvas.height = 200;

    ctx.clearRect(0, 0, width, height);

    const scores = chartData.scores.length ? chartData.scores : [70, 75, 78, 82, 85];
    const labels = chartData.labels.length ? chartData.labels : ["Match 1", "Match 2", "Match 3", "Match 4", "Match 5"];

    // Draw background grid lines
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
        const y = 30 + (i * 35);
        ctx.beginPath();
        ctx.moveTo(40, y);
        ctx.lineTo(width - 20, y);
        ctx.stroke();
    }

    // Plot points
    const stepX = (width - 80) / Math.max(1, scores.length - 1);
    const points = scores.map((s, idx) => ({
        x: 50 + idx * stepX,
        y: height - 30 - ((s / 100) * (height - 60))
    }));

    // Draw Line
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 3;
    ctx.beginPath();
    points.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();

    // Fill Gradient
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "rgba(37, 99, 235, 0.4)");
    grad.addColorStop(1, "rgba(37, 99, 235, 0.0)");
    ctx.fillStyle = grad;
    ctx.lineTo(points[points.length - 1].x, height - 30);
    ctx.lineTo(points[0].x, height - 30);
    ctx.closePath();
    ctx.fill();

    // Draw Dots and Labels
    points.forEach((p, idx) => {
        ctx.fillStyle = "#06b6d4";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#94a3b8";
        ctx.font = "11px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(labels[idx] || `M${idx+1}`, p.x, height - 10);
        ctx.fillText(`${scores[idx]}`, p.x, p.y - 10);
    });
}

// ----------------- 2. PROFILE MODULE -----------------
async function renderProfile(container) {
    try {
        const res = await fetch(`${API_BASE}/profile`, { headers: getHeaders() });
        const data = await res.json();
        const p = data.profile;

        container.innerHTML = `
            <div class="panel" style="max-width: 800px; margin: 0 auto;">
                <div class="panel-header">
                    <h3 class="panel-title">Athlete Profile & Physical Parameters</h3>
                </div>
                <form id="profileForm">
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 1.25rem;">
                        <div class="form-group">
                            <label>Full Name</label>
                            <input type="text" id="profName" class="form-control" value="${p.full_name || ''}" required>
                        </div>
                        <div class="form-group">
                            <label>Email (Account ID)</label>
                            <input type="email" class="form-control" value="${p.email || ''}" disabled style="opacity: 0.6">
                        </div>
                        <div class="form-group">
                            <label>Primary Sport</label>
                            <select id="profSport" class="form-control">
                                ${['Football', 'Cricket', 'Basketball', 'Badminton', 'Tennis', 'Volleyball', 'Hockey'].map(s => `
                                    <option value="${s}" ${p.sport === s ? 'selected' : ''}>${s}</option>
                                `).join("")}
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Playing Position / Role</label>
                            <input type="text" id="profPosition" class="form-control" value="${p.position || ''}" required>
                        </div>
                        <div class="form-group">
                            <label>Experience (Years)</label>
                            <input type="number" id="profExp" class="form-control" value="${p.experience_years || 2}" min="0">
                        </div>
                        <div class="form-group">
                            <label>Height (cm)</label>
                            <input type="number" id="profHeight" class="form-control" value="${p.height_cm || 178}" step="0.5">
                        </div>
                        <div class="form-group">
                            <label>Weight (kg)</label>
                            <input type="number" id="profWeight" class="form-control" value="${p.weight_kg || 72}" step="0.5">
                        </div>
                        <div class="form-group">
                            <label>Dominant Foot / Hand</label>
                            <select id="profDominant" class="form-control">
                                <option value="Right" ${p.dominant_foot === 'Right' ? 'selected' : ''}>Right</option>
                                <option value="Left" ${p.dominant_foot === 'Left' ? 'selected' : ''}>Left</option>
                                <option value="Ambidextrous" ${p.dominant_foot === 'Ambidextrous' ? 'selected' : ''}>Ambidextrous</option>
                            </select>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Current Club / Team</label>
                        <input type="text" id="profTeam" class="form-control" value="${p.team_name || ''}">
                    </div>
                    <div class="form-group">
                        <label>Personal Athlete Development Goals</label>
                        <textarea id="profGoals" class="form-control" rows="3">${p.personal_goals || ''}</textarea>
                    </div>
                    <button type="submit" class="btn btn-primary" style="margin-top: 1rem;">Save Profile Changes</button>
                </form>
            </div>
        `;

        document.getElementById("profileForm").addEventListener("submit", async (e) => {
            e.preventDefault();
            const body = {
                full_name: document.getElementById("profName").value,
                sport: document.getElementById("profSport").value,
                position: document.getElementById("profPosition").value,
                experience_years: parseInt(document.getElementById("profExp").value) || 0,
                height_cm: parseFloat(document.getElementById("profHeight").value) || 0,
                weight_kg: parseFloat(document.getElementById("profWeight").value) || 0,
                dominant_foot: document.getElementById("profDominant").value,
                team_name: document.getElementById("profTeam").value,
                personal_goals: document.getElementById("profGoals").value
            };

            const updRes = await fetch(`${API_BASE}/profile`, {
                method: "PUT",
                headers: getHeaders(),
                body: JSON.stringify(body)
            });
            const updData = await updRes.json();
            if (updRes.ok) {
                currentUser = updData.profile;
                updateUserDisplay();
                alert("Profile saved successfully!");
            } else {
                alert(updData.detail || "Failed to update profile");
            }
        });
    } catch (err) {
        container.innerHTML = `<div style="color:red">Failed to load profile: ${err.message}</div>`;
    }
}

// ----------------- 3. UPLOAD MATCH MODULE -----------------
function renderUpload(container) {
    container.innerHTML = `
        <div class="panel" style="max-width: 800px; margin: 0 auto;">
            <div class="panel-header">
                <h3 class="panel-title">Add Match Footage</h3>
                <div style="display:flex; gap:0.5rem;">
                    <button id="tabFileBtn" class="btn btn-primary" style="padding:0.4rem 0.9rem; font-size:0.85rem;">Upload File</button>
                    <button id="tabLinkBtn" class="btn btn-secondary" style="padding:0.4rem 0.9rem; font-size:0.85rem;">Import Web / Video Link</button>
                </div>
            </div>

            <!-- Tab 1: Direct File Upload -->
            <form id="uploadMatchForm">
                <div class="form-group">
                    <label>Match Title</label>
                    <input type="text" id="matchTitle" class="form-control" placeholder="e.g. Semi-Final vs City FC" required>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 1.25rem;">
                    <div class="form-group">
                        <label>Sport</label>
                        <select id="matchSport" class="form-control">
                            ${['Football', 'Cricket', 'Basketball', 'Badminton', 'Tennis', 'Volleyball', 'Hockey'].map(s => `
                                <option value="${s}" ${currentUser?.sport === s ? 'selected' : ''}>${s}</option>
                            `).join("")}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Target Jersey Number (Player to Analyze)</label>
                        <input type="number" id="matchJerseyNumber" class="form-control" placeholder="e.g. 7, 10, 23" min="1" max="99">
                    </div>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 1.25rem;">
                    <div class="form-group">
                        <label>Match Date</label>
                        <input type="date" id="matchDate" class="form-control" value="${new Date().toISOString().split('T')[0]}" required>
                    </div>
                    <div class="form-group">
                        <label>Opponent Team / Competition (Optional)</label>
                        <input type="text" id="matchOpponent" class="form-control" placeholder="e.g. Manchester Athletic">
                    </div>
                </div>
                <div class="form-group">
                    <label>Select Match Video File (MP4, MOV, AVI, MKV)</label>
                    <input type="file" id="matchVideoFile" class="form-control" accept=".mp4,.mov,.avi,.mkv" required>
                </div>
                <div class="form-group">
                    <label>Tactical Notes (Optional)</label>
                    <textarea id="matchNotes" class="form-control" rows="2" placeholder="e.g. Played 2nd half on right flank"></textarea>
                </div>

                <div id="uploadProgressBar" style="display:none; margin: 1rem 0;">
                    <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:0.4rem;">
                        <span id="uploadStatusLabel">Uploading and preparing video...</span>
                        <span id="uploadPercent">0%</span>
                    </div>
                    <div class="progress-bar-bg">
                        <div id="uploadFill" class="progress-bar-fill" style="width: 0%"></div>
                    </div>
                </div>

                <button type="submit" id="uploadSubmitBtn" class="btn btn-primary" style="margin-top: 0.5rem; width: 100%;">
                    Upload & Detect Player by Jersey Number
                </button>
            </form>

            <!-- Tab 2: Online Link Import Form -->
            <form id="importLinkForm" style="display:none;">
                <div class="form-group">
                    <label>Match Video Link (YouTube, Vimeo, Cloud Storage, or direct MP4/stream URL)</label>
                    <input type="url" id="linkUrl" class="form-control" placeholder="https://www.youtube.com/watch?v=... or https://example.com/match.mp4" required>
                </div>
                <div class="form-group">
                    <label>Match Title</label>
                    <input type="text" id="linkTitle" class="form-control" placeholder="e.g. Premier League Highlights / Full Match" required>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 1.25rem;">
                    <div class="form-group">
                        <label>Sport</label>
                        <select id="linkSport" class="form-control">
                            ${['Football', 'Cricket', 'Basketball', 'Badminton', 'Tennis', 'Volleyball', 'Hockey'].map(s => `
                                <option value="${s}" ${currentUser?.sport === s ? 'selected' : ''}>${s}</option>
                            `).join("")}
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Target Jersey Number (Player to Analyze)</label>
                        <input type="number" id="linkJerseyNumber" class="form-control" placeholder="e.g. 7, 9, 10" min="1" max="99">
                    </div>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 1.25rem;">
                    <div class="form-group">
                        <label>Match Date</label>
                        <input type="date" id="linkDate" class="form-control" value="${new Date().toISOString().split('T')[0]}" required>
                    </div>
                    <div class="form-group">
                        <label>Opponent (Optional)</label>
                        <input type="text" id="linkOpponent" class="form-control" placeholder="e.g. Rival FC">
                    </div>
                </div>
                <div class="form-group">
                    <label>Notes (Optional)</label>
                    <textarea id="linkNotes" class="form-control" rows="2" placeholder="e.g. Focus on defense transition"></textarea>
                </div>

                <button type="submit" id="linkSubmitBtn" class="btn btn-primary" style="margin-top: 0.5rem; width: 100%;">
                    Import Link & Analyze Jersey Number
                </button>
            </form>
        </div>
    `;

    // Tab Switchers
    const tabFileBtn = document.getElementById("tabFileBtn");
    const tabLinkBtn = document.getElementById("tabLinkBtn");
    const uploadForm = document.getElementById("uploadMatchForm");
    const linkForm = document.getElementById("importLinkForm");

    tabFileBtn.addEventListener("click", () => {
        tabFileBtn.className = "btn btn-primary";
        tabLinkBtn.className = "btn btn-secondary";
        uploadForm.style.display = "block";
        linkForm.style.display = "none";
    });

    tabLinkBtn.addEventListener("click", () => {
        tabLinkBtn.className = "btn btn-primary";
        tabFileBtn.className = "btn btn-secondary";
        linkForm.style.display = "block";
        uploadForm.style.display = "none";
    });

    // File Upload Handler
    uploadForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fileInput = document.getElementById("matchVideoFile");
        if (!fileInput.files.length) return alert("Please select a video file");

        const file = fileInput.files[0];
        const formData = new FormData();
        formData.append("title", document.getElementById("matchTitle").value);
        formData.append("sport", document.getElementById("matchSport").value);
        formData.append("match_date", document.getElementById("matchDate").value);
        formData.append("opponent", document.getElementById("matchOpponent").value);
        formData.append("notes", document.getElementById("matchNotes").value);
        const jerseyVal = document.getElementById("matchJerseyNumber").value;
        if (jerseyVal) formData.append("jersey_number", jerseyVal);
        formData.append("video", file);

        const bar = document.getElementById("uploadProgressBar");
        const fill = document.getElementById("uploadFill");
        const pct = document.getElementById("uploadPercent");
        const btn = document.getElementById("uploadSubmitBtn");

        bar.style.display = "block";
        btn.disabled = true;
        fill.style.width = "40%";
        pct.textContent = "40%";

        try {
            const res = await fetch(`${API_BASE}/matches/upload`, {
                method: "POST",
                headers: { "Authorization": `Bearer ${authToken}` },
                body: formData
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.detail || "Upload failed");

            fill.style.width = "100%";
            pct.textContent = "100%";
            setTimeout(() => {
                alert(`Upload complete! Analyzing footage for Jersey #${jerseyVal || 'Target'}.`);
                selectedVideoMatchId = data.match_id;
                loadModule("analysis");
            }, 500);
        } catch (err) {
            alert(err.message);
            btn.disabled = false;
        }
    });

    // Link Import Handler
    linkForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = document.getElementById("linkSubmitBtn");
        btn.disabled = true;
        btn.innerText = "Queueing link stream download...";

        const payload = {
            video_url: document.getElementById("linkUrl").value,
            title: document.getElementById("linkTitle").value,
            sport: document.getElementById("linkSport").value,
            match_date: document.getElementById("linkDate").value,
            opponent: document.getElementById("linkOpponent").value,
            notes: document.getElementById("linkNotes").value,
            jersey_number: parseInt(document.getElementById("linkJerseyNumber").value) || null
        };

        try {
            const res = await fetch(`${API_BASE}/matches/import-link`, {
                method: "POST",
                headers: getHeaders(),
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.detail || "Link import failed");

            alert("Video link accepted! Processing stream and detecting jersey numbers in background.");
            selectedVideoMatchId = data.match_id;
            loadModule("analysis");
        } catch (err) {
            alert(err.message);
            btn.disabled = false;
            btn.innerText = "Import Link & Analyze Jersey Number";
        }
    });
}

// ----------------- 4. VIDEO ANALYSIS & PLAYER SELECTION -----------------
async function renderAnalysis(container) {
    container.innerHTML = `<div style="text-align:center; padding: 2rem;">Loading match footage and detected players...</div>`;
    try {
        const listRes = await fetch(`${API_BASE}/matches`, { headers: getHeaders() });
        const listData = await listRes.json();
        const matches = listData.matches;

        if (!matches.length) {
            container.innerHTML = `
                <div class="panel" style="text-align:center; padding: 3rem;">
                    <h3>No Match Videos Uploaded Yet</h3>
                    <p style="color:var(--text-secondary); margin: 1rem 0;">Upload your match footage first to detect and track your player performance.</p>
                    <button class="btn btn-primary" onclick="loadModule('upload')">Upload Match Video</button>
                </div>
            `;
            return;
        }

        const activeMatchId = selectedVideoMatchId || matches[0].id;
        const detailRes = await fetch(`${API_BASE}/matches/${activeMatchId}`, { headers: getHeaders() });
        const detailData = await detailRes.json();
        const m = detailData.match;

        container.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 1.5rem;">
                <div style="display:flex; align-items:center; gap: 1rem;">
                    <label style="font-weight:600;">Select Match:</label>
                    <select id="analysisMatchSelect" class="form-control" style="width: auto;">
                        ${matches.map(mat => `
                            <option value="${mat.id}" ${mat.id === activeMatchId ? 'selected' : ''}>
                                ${mat.title} (${mat.sport} - ${mat.match_date})
                            </option>
                        `).join("")}
                    </select>
                </div>
                <div>
                    <span class="badge ${m.status === 'completed' ? 'badge-success' : 'badge-warning'}">
                        Status: ${m.status.toUpperCase()}
                    </span>
                </div>
            </div>

            <div class="panel">
                <div class="panel-header">
                    <h3 class="panel-title">1. Identify Your Player Candidate</h3>
                    <span style="font-size:0.85rem; color:var(--text-secondary)">Click thumbnail to lock player identity</span>
                </div>
                <p style="font-size:0.9rem; color:var(--text-secondary);">
                    Computer vision has scanned frame clusters, segmented jersey numbers, and isolated athletes. Select yourself or confirm your detected jersey number:
                </p>
                <div class="candidate-grid">
                    ${(m.candidates || []).map(c => `
                        <div class="candidate-card ${c.is_selected ? 'selected' : ''}" data-track="${c.track_id}" data-jersey="${c.detected_jersey_number || ''}">
                            <img src="${c.thumbnail_url}" class="candidate-thumb" onerror="this.src='/static/img/placeholder_player.jpg'">
                            <div style="font-weight:700; font-size:1.05rem; margin-bottom:0.25rem; color:var(--primary-cyan)">
                                Jersey #${c.detected_jersey_number || c.track_id}
                            </div>
                            <div style="font-size:0.8rem; color:var(--text-secondary); margin-bottom:0.5rem;">
                                <span class="jersey-swatch" style="background:${c.jersey_color_hex}"></span>
                                Track #${c.track_id} • ${(c.avg_confidence * 100).toFixed(0)}% Match
                            </div>
                            <button class="btn btn-secondary btn-block select-player-btn" data-track="${c.track_id}" data-jersey="${c.detected_jersey_number || ''}">
                                ${c.is_selected ? '✓ Tracking Locked' : `Track Jersey #${c.detected_jersey_number || c.track_id}`}
                            </button>
                        </div>
                    `).join("")}
                </div>
            </div>

            <div id="analysisResultsContainer">
                ${m.analysis ? renderAnalysisResultsHTML(m.analysis) : `
                    <div class="panel" style="text-align:center; padding: 2rem;">
                        <p style="color:var(--text-secondary);">
                            Select your player candidate above to run kinematic tracking, velocity graphs, and tactical sports analysis.
                        </p>
                    </div>
                `}
            </div>
        `;

        document.getElementById("analysisMatchSelect").addEventListener("change", (e) => {
            selectedVideoMatchId = e.target.value;
            renderAnalysis(container);
        });

        document.querySelectorAll(".select-player-btn, .candidate-card").forEach(el => {
            el.addEventListener("click", async (e) => {
                const trackId = parseInt(el.getAttribute("data-track"));
                const jerseyVal = parseInt(el.getAttribute("data-jersey")) || null;
                if (!trackId) return;
                
                el.innerText = "Analyzing...";
                try {
                    const selRes = await fetch(`${API_BASE}/analysis/select-player`, {
                        method: "POST",
                        headers: getHeaders(),
                        body: JSON.stringify({ match_id: activeMatchId, track_id: trackId, jersey_number: jerseyVal })
                    });
                    const selData = await selRes.json();
                    if (!selRes.ok) throw new Error(selData.detail || "Selection failed");

                    alert(`Player Track #${trackId} with Jersey #${jerseyVal || 'Target'} selected! Kinematics pipeline triggered.`);
                    // Poll for completion
                    setTimeout(() => renderAnalysis(container), 1500);
                } catch (err) {
                    alert(err.message);
                }
            });
        });

    } catch (err) {
        container.innerHTML = `<div style="color:red">Failed to load video analysis: ${err.message}</div>`;
    }
}

function renderAnalysisResultsHTML(a) {
    return `
        <div class="panel">
            <div class="panel-header">
                <h3 class="panel-title">Individual Tracking & Kinetic Analytics (Player #${a.selected_track_id})</h3>
                <span class="badge badge-success" style="font-size:0.9rem;">Overall Score: ${a.overall_score}/100</span>
            </div>

            <p style="font-size:1rem; line-height:1.5; margin-bottom:1.5rem; color:var(--text-primary);">
                <b>Executive Summary:</b> ${a.summary}
            </p>

            <div class="stats-grid" style="margin-bottom:1.5rem;">
                <div class="stat-card">
                    <span class="stat-label">Sprint Bursts</span>
                    <span class="stat-value" style="color:var(--primary-cyan)">${a.metrics?.sprint_bursts || 0}</span>
                    <span class="stat-sub">High acceleration intervals</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Est. Distance Covered</span>
                    <span class="stat-value">${a.metrics?.estimated_distance_m || 0} <small style="font-size:0.9rem;">m</small></span>
                    <span class="stat-sub">Footage pitch telemetry</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Peak Speed</span>
                    <span class="stat-value" style="color:var(--accent-green)">${a.metrics?.peak_speed_kmh || 0} <small style="font-size:0.9rem;">km/h</small></span>
                    <span class="stat-sub">Max velocity tracked</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Tactical Shape Rating</span>
                    <span class="stat-value">${a.positioning_score} <small style="font-size:0.9rem;">/100</small></span>
                    <span class="stat-sub">Positioning fidelity</span>
                </div>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:1.5rem; margin-bottom:1.5rem;">
                <div style="background:var(--bg-secondary); padding:1.25rem; border-radius:10px; border:1px solid var(--border-color);">
                    <h4 style="color:var(--accent-green); margin-bottom:0.75rem;">Verified Strengths</h4>
                    <ul style="list-style-type:none;">
                        ${a.strengths.map(s => `<li style="margin-bottom:0.5rem; font-size:0.9rem;">✓ <b>${s}</b></li>`).join("")}
                    </ul>
                </div>

                <div style="background:var(--bg-secondary); padding:1.25rem; border-radius:10px; border:1px solid var(--border-color);">
                    <h4 style="color:var(--accent-red); margin-bottom:0.75rem;">Tactical Mistakes & Flaws</h4>
                    <ul style="list-style-type:none;">
                        ${a.mistakes.map(m => `<li style="margin-bottom:0.5rem; font-size:0.9rem;">✕ <span style="color:var(--accent-red); font-weight:600;">[Fault]</span> ${m}</li>`).join("")}
                    </ul>
                </div>
            </div>

            <div style="background:var(--bg-secondary); padding:1.25rem; border-radius:10px; border:1px solid var(--border-color); margin-bottom:1.5rem;">
                <h4 style="color:var(--primary-cyan); margin-bottom:0.75rem;">Timestamped Game Events</h4>
                <div style="display:flex; flex-direction:column; gap:0.5rem;">
                    ${(a.timestamped_events || []).map(ev => `
                        <div style="display:flex; align-items:center; gap:1rem; font-size:0.88rem; padding:0.4rem 0; border-bottom:1px solid rgba(255,255,255,0.05)">
                            <span class="badge badge-info">${ev.time}</span>
                            <span style="flex-grow:1;">${ev.event}</span>
                            <span style="font-size:0.8rem; color:${ev.impact === 'Positive' ? 'var(--accent-green)' : 'var(--accent-amber)'}">${ev.impact}</span>
                        </div>
                    `).join("")}
                </div>
            </div>

            <div style="display:flex; gap:1rem;">
                <button class="btn btn-primary" onclick="loadModule('reports')">View & Download PDF Report</button>
                <button class="btn btn-secondary" onclick="loadModule('training')">Generate Customized Workout for Weaknesses</button>
            </div>
        </div>
    `;
}

// ----------------- 5. PERFORMANCE REPORTS MODULE -----------------
async function renderReports(container) {
    container.innerHTML = `<div style="text-align:center; padding: 2rem;">Loading generated performance reports...</div>`;
    try {
        const res = await fetch(`${API_BASE}/reports`, { headers: getHeaders() });
        const data = await res.json();
        const reports = data.reports;

        if (!reports.length) {
            container.innerHTML = `
                <div class="panel" style="text-align:center; padding: 3rem;">
                    <h3>No Performance Reports Available</h3>
                    <p style="color:var(--text-secondary); margin: 1rem 0;">Complete player tracking on any uploaded match video to generate PDF reports.</p>
                    <button class="btn btn-primary" onclick="loadModule('upload')">Upload Match</button>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="panel">
                <div class="panel-header">
                    <h3 class="panel-title">Athlete Match Performance Reports</h3>
                    <span style="font-size:0.85rem; color:var(--text-secondary)">Official PDF Exports</span>
                </div>
                <table class="custom-table">
                    <thead>
                        <tr>
                            <th>Match Title</th>
                            <th>Sport</th>
                            <th>Date</th>
                            <th>Overall Score</th>
                            <th>Summary Excerpt</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${reports.map(r => `
                            <tr>
                                <td><b>${r.match_title}</b></td>
                                <td>${r.sport}</td>
                                <td>${r.match_date}</td>
                                <td><span class="badge badge-success">${r.overall_score}/100</span></td>
                                <td style="max-width:300px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${r.summary}</td>
                                <td>
                                    <button class="btn btn-secondary" onclick="downloadPdfReport('${r.match_id}')">
                                        Download PDF
                                    </button>
                                </td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>
        `;
    } catch (err) {
        container.innerHTML = `<div style="color:red">Failed to load reports: ${err.message}</div>`;
    }
}

async function downloadPdfReport(matchId) {
    try {
        const res = await fetch(`${API_BASE}/reports/download/${matchId}`, {
            headers: { "Authorization": `Bearer ${authToken}` }
        });
        if (!res.ok) throw new Error("Could not download report PDF");

        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `SportIQ_Report_${matchId.slice(0, 8)}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
    } catch (err) {
        alert(err.message);
    }
}

// ----------------- 6. AI COACH MODULE -----------------
async function renderCoach(container) {
    container.innerHTML = `
        <div class="panel" style="max-width:960px; margin:0 auto; display:flex; flex-direction:column; height:calc(100vh - 160px);">
            <div class="panel-header" style="margin-bottom:0.5rem; flex-shrink:0;">
                <div>
                    <h3 class="panel-title" style="display:flex;align-items:center;gap:0.5rem;">
                        <span style="font-size:1.3rem;">🧠</span> SportIQ AI Sports Coach
                    </h3>
                    <p style="font-size:0.8rem; color:var(--text-secondary); margin:0;">
                        Personalised coaching powered by your real match telemetry &amp; performance data
                    </p>
                </div>
                <div style="display:flex;gap:0.5rem;align-items:center;">
                    <span id="coachDataBadge" style="font-size:0.7rem;padding:0.2rem 0.6rem;border-radius:12px;background:var(--bg-card);color:var(--text-secondary);">Loading…</span>
                    <button id="clearChatBtn" class="btn btn-secondary" style="font-size:0.8rem;padding:0.4rem 0.8rem;">🗑 Clear</button>
                </div>
            </div>

            <!-- Suggestion chips -->
            <div id="coachSuggestions" style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.6rem;flex-shrink:0;"></div>

            <!-- Chat messages -->
            <div class="chat-window" style="flex-grow:1;display:flex;flex-direction:column;min-height:0;">
                <div id="chatMessages" class="chat-messages" style="flex-grow:1;overflow-y:auto;padding:1rem;display:flex;flex-direction:column;gap:0.6rem;">
                    <div class="message-bubble message-coach">
                        Hey <strong>${currentUser?.full_name?.split(' ')[0] || 'Athlete'}</strong>! 👋 I'm your SportIQ AI Coach.<br>
                        I have access to your match analysis, performance scores, and training history.<br>
                        Ask me anything about your game — technique, tactics, fitness, or match review!
                    </div>
                </div>

                <!-- Typing indicator (hidden by default) -->
                <div id="typingIndicator" style="display:none;padding:0.4rem 1rem;">
                    <div class="message-bubble message-coach" style="display:inline-flex;align-items:center;gap:0.4rem;padding:0.5rem 1rem;">
                        <span class="typing-dot" style="animation:blink 1.2s infinite 0s">●</span>
                        <span class="typing-dot" style="animation:blink 1.2s infinite 0.4s">●</span>
                        <span class="typing-dot" style="animation:blink 1.2s infinite 0.8s">●</span>
                        <span style="font-size:0.8rem;color:var(--text-secondary);margin-left:0.3rem;">Coach is thinking…</span>
                    </div>
                </div>

                <!-- Input bar -->
                <form id="chatForm" class="chat-input-bar" style="flex-shrink:0;padding:0.75rem;border-top:1px solid var(--border);display:flex;gap:0.5rem;">
                    <input type="text" id="chatInput" class="form-control"
                           placeholder="Ask: How do I improve my positioning? / Best drill for stamina?" required
                           style="flex:1;">
                    <button type="submit" id="chatSendBtn" class="btn btn-primary" style="white-space:nowrap;">
                        ➤ Send
                    </button>
                </form>
            </div>
        </div>
        <style>
            @keyframes blink { 0%,80%,100%{opacity:0.2} 40%{opacity:1} }
            .typing-dot { font-size:0.5rem; color:var(--accent); }
            .message-bubble { border-radius:12px; padding:0.75rem 1rem; max-width:80%; line-height:1.5; }
            .message-user  { background:var(--accent); color:#fff; align-self:flex-end; border-bottom-right-radius:4px; }
            .message-coach { background:var(--bg-card); color:var(--text-primary); align-self:flex-start; border-bottom-left-radius:4px; }
            .suggestion-chip { background:var(--bg-card); border:1px solid var(--border); color:var(--text-secondary);
                               border-radius:20px; padding:0.3rem 0.8rem; font-size:0.78rem; cursor:pointer;
                               transition:background 0.2s; }
            .suggestion-chip:hover { background:var(--accent); color:#fff; border-color:var(--accent); }
        </style>
    `;

    const chatMessages     = document.getElementById("chatMessages");
    const typingIndicator  = document.getElementById("typingIndicator");
    const chatInput        = document.getElementById("chatInput");
    const coachDataBadge   = document.getElementById("coachDataBadge");
    const suggestionsDiv   = document.getElementById("coachSuggestions");

    // Load chat history
    try {
        const histRes  = await fetch(`${API_BASE}/coach/history`, { headers: getHeaders() });
        const histData = await histRes.json();
        if (histData.history && histData.history.length > 0) {
            chatMessages.innerHTML = "";
            histData.history.forEach(item => appendChatMessage(item.message, item.sender));
        }
    } catch {}

    // Load suggestion chips + data badge
    try {
        const sugRes  = await fetch(`${API_BASE}/coach/suggestions`, { headers: getHeaders() });
        const sugData = await sugRes.json();
        const chips   = sugData.suggestions || [];

        if (chips.length) {
            suggestionsDiv.innerHTML = chips.map(s =>
                `<button class="suggestion-chip" data-q="${s.replace(/"/g,'&quot;')}">${s}</button>`
            ).join("");
            suggestionsDiv.querySelectorAll(".suggestion-chip").forEach(btn => {
                btn.addEventListener("click", () => {
                    chatInput.value = btn.dataset.q;
                    chatInput.focus();
                });
            });
            coachDataBadge.textContent  = "✅ Match data loaded";
            coachDataBadge.style.color  = "var(--success, #22c55e)";
        } else {
            coachDataBadge.textContent = "⚠ No match data yet";
        }
    } catch {
        coachDataBadge.textContent = "⚠ No match data yet";
    }

    // Chat submit
    document.getElementById("chatForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const msg = chatInput.value.trim();
        if (!msg) return;

        appendChatMessage(msg, "user");
        chatInput.value = "";
        document.getElementById("chatSendBtn").disabled = true;
        typingIndicator.style.display = "block";
        chatMessages.scrollTop = chatMessages.scrollHeight;

        try {
            const res  = await fetch(`${API_BASE}/coach/chat`, {
                method: "POST",
                headers: getHeaders(),
                body: JSON.stringify({ message: msg })
            });
            const data = await res.json();
            typingIndicator.style.display = "none";

            if (res.ok) {
                appendChatMessage(data.reply, "coach");
                // Update badge if data was used
                if (data.has_data) {
                    coachDataBadge.textContent = "✅ Match data loaded";
                    coachDataBadge.style.color = "var(--success, #22c55e)";
                }
            } else {
                appendChatMessage(
                    "⚠ The coaching engine returned an error: " + (data.detail || "Unknown error"),
                    "coach"
                );
            }
        } catch (err) {
            typingIndicator.style.display = "none";
            appendChatMessage("🔌 Network error — make sure the SportIQ server is running.", "coach");
        } finally {
            document.getElementById("chatSendBtn").disabled = false;
        }
    });

    // Clear history
    document.getElementById("clearChatBtn").addEventListener("click", async () => {
        if (!confirm("Clear your entire coaching conversation history?")) return;
        await fetch(`${API_BASE}/coach/history`, { method: "DELETE", headers: getHeaders() });
        renderCoach(container);
    });
}

function appendChatMessage(text, sender) {
    const box = document.getElementById("chatMessages");
    if (!box) return;
    const div = document.createElement("div");
    div.className = `message-bubble ${sender === 'user' ? 'message-user' : 'message-coach'}`;
    // Render basic markdown: **bold**, newlines → <br>
    div.innerHTML = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\n/g, "<br>");
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
}

// ----------------- 7. TRAINING PLANNER MODULE -----------------
async function renderTraining(container) {
    container.innerHTML = `<div style="text-align:center; padding: 2rem;">Loading training plans...</div>`;
    try {
        const res = await fetch(`${API_BASE}/training`, { headers: getHeaders() });
        const data = await res.json();
        const plans = data.plans;

        container.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 1.5rem;">
                <div>
                    <h3 style="font-size:1.3rem;">Personalized Training Regimens</h3>
                    <p style="font-size:0.85rem; color:var(--text-secondary);">Directly driven by your verified match weaknesses</p>
                </div>
                <button id="generatePlanBtn" class="btn btn-primary">+ Generate New Targeted Plan</button>
            </div>

            <div style="display:flex; flex-direction:column; gap:1.5rem;">
                ${plans.length ? plans.map(p => `
                    <div class="panel">
                        <div class="panel-header">
                            <div>
                                <h4 style="font-size:1.15rem; color:var(--primary-cyan)">${p.title}</h4>
                                <span style="font-size:0.85rem; color:var(--text-secondary)">Target: <b>${p.target_weakness}</b> | Schedule: ${p.schedule_days} (${p.duration_weeks} Weeks)</span>
                            </div>
                            <span class="badge ${p.status === 'completed' ? 'badge-success' : 'badge-info'}">
                                ${p.status.toUpperCase()} (${p.progress_pct}%)
                            </span>
                        </div>

                        <div style="margin: 1rem 0;">
                            <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:0.4rem;">
                                <span>Plan Completion Progress</span>
                                <span>${p.progress_pct}%</span>
                            </div>
                            <div class="progress-bar-bg">
                                <div class="progress-bar-fill" style="width: ${p.progress_pct}%"></div>
                            </div>
                        </div>

                        <table class="custom-table" style="margin-top:1rem;">
                            <thead>
                                <tr>
                                    <th>Exercise / Drill</th>
                                    <th>Duration</th>
                                    <th>Sets / Reps</th>
                                    <th>Intensity</th>
                                    <th>Tactical Focus</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${(p.drills || []).map(d => `
                                    <tr>
                                        <td><b>${d.name}</b></td>
                                        <td>${d.duration_min} mins</td>
                                        <td>${d.sets} sets × ${d.reps}</td>
                                        <td><span class="badge ${d.intensity === 'High' || d.intensity === 'Maximal' ? 'badge-danger' : 'badge-info'}">${d.intensity}</span></td>
                                        <td>${d.focus}</td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>

                        <div style="display:flex; justify-content:space-between; margin-top:1.25rem;">
                            <button class="btn btn-secondary log-progress-btn" data-id="${p.id}" data-pct="${p.progress_pct}">
                                Log Completed Session (+25%)
                            </button>
                            <button class="btn btn-danger delete-plan-btn" data-id="${p.id}">
                                Delete Plan
                            </button>
                        </div>
                    </div>
                `).join("") : `
                    <div class="panel" style="text-align:center; padding: 3rem;">
                        <h3>No Active Training Plans</h3>
                        <p style="color:var(--text-secondary); margin: 1rem 0;">Click 'Generate New Targeted Plan' to produce high-intensity drills tailored to your sports profile.</p>
                    </div>
                `}
            </div>
        `;

        document.getElementById("generatePlanBtn")?.addEventListener("click", async () => {
            const btn = document.getElementById("generatePlanBtn");
            btn.disabled = true;
            btn.innerText = "Synthesizing drills...";
            try {
                const genRes = await fetch(`${API_BASE}/training/generate`, {
                    method: "POST",
                    headers: getHeaders(),
                    body: JSON.stringify({ sport: currentUser?.sport })
                });
                if (genRes.ok) {
                    renderTraining(container);
                } else {
                    alert("Failed to generate plan");
                    btn.disabled = false;
                }
            } catch (err) {
                alert(err.message);
                btn.disabled = false;
            }
        });

        document.querySelectorAll(".log-progress-btn").forEach(btn => {
            btn.addEventListener("click", async () => {
                const planId = btn.getAttribute("data-id");
                const currentPct = parseInt(btn.getAttribute("data-pct")) || 0;
                const newPct = Math.min(100, currentPct + 25);

                await fetch(`${API_BASE}/training/${planId}/progress`, {
                    method: "PUT",
                    headers: getHeaders(),
                    body: JSON.stringify({ progress_pct: newPct })
                });
                renderTraining(container);
            });
        });

        document.querySelectorAll(".delete-plan-btn").forEach(btn => {
            btn.addEventListener("click", async () => {
                if (!confirm("Delete this training plan?")) return;
                const planId = btn.getAttribute("data-id");
                await fetch(`${API_BASE}/training/${planId}`, {
                    method: "DELETE",
                    headers: getHeaders()
                });
                renderTraining(container);
            });
        });

    } catch (err) {
        container.innerHTML = `<div style="color:red">Failed to load training planner: ${err.message}</div>`;
    }
}

// ----------------- 8. MATCH HISTORY MODULE -----------------
async function renderHistory(container) {
    container.innerHTML = `<div style="text-align:center; padding: 2rem;">Loading match history...</div>`;
    try {
        const res = await fetch(`${API_BASE}/matches`, { headers: getHeaders() });
        const data = await res.json();
        const matches = data.matches;

        container.innerHTML = `
            <div class="panel">
                <div class="panel-header">
                    <h3 class="panel-title">Athlete Match Archive</h3>
                    <input type="text" id="historySearch" class="form-control" placeholder="Search matches..." style="max-width:250px;">
                </div>

                ${matches.length ? `
                    <table class="custom-table" id="historyTable">
                        <thead>
                            <tr>
                                <th>Title</th>
                                <th>Sport</th>
                                <th>Date</th>
                                <th>Opponent</th>
                                <th>Analysis Status</th>
                                <th>Score</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${matches.map(m => `
                                <tr>
                                    <td><b>${m.title}</b></td>
                                    <td>${m.sport}</td>
                                    <td>${m.match_date}</td>
                                    <td>${m.opponent || 'N/A'}</td>
                                    <td>
                                        <span class="badge ${m.status === 'completed' ? 'badge-success' : 'badge-warning'}">
                                            ${m.status}
                                        </span>
                                    </td>
                                    <td>${m.overall_score ? `<b style="color:var(--primary-cyan)">${m.overall_score}/100</b>` : 'Pending'}</td>
                                    <td>
                                        <div style="display:flex; gap:0.5rem;">
                                            <button class="btn btn-secondary review-match-btn" data-id="${m.id}" style="padding:0.4rem 0.8rem; font-size:0.8rem;">
                                                Analyze
                                            </button>
                                            <button class="btn btn-danger delete-match-btn" data-id="${m.id}" style="padding:0.4rem 0.8rem; font-size:0.8rem;">
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
                ` : `
                    <div style="text-align:center; padding: 2.5rem; color:var(--text-secondary);">
                        No matches recorded in your archive.
                    </div>
                `}
            </div>
        `;

        document.querySelectorAll(".review-match-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                selectedVideoMatchId = btn.getAttribute("data-id");
                loadModule("analysis");
            });
        });

        document.querySelectorAll(".delete-match-btn").forEach(btn => {
            btn.addEventListener("click", async () => {
                if (!confirm("Permanently delete this match video and associated analytics?")) return;
                const matchId = btn.getAttribute("data-id");
                await fetch(`${API_BASE}/matches/${matchId}`, {
                    method: "DELETE",
                    headers: getHeaders()
                });
                renderHistory(container);
            });
        });

        // Search filtering
        document.getElementById("historySearch")?.addEventListener("input", (e) => {
            const query = e.target.value.toLowerCase();
            document.querySelectorAll("#historyTable tbody tr").forEach(tr => {
                tr.style.display = tr.textContent.toLowerCase().includes(query) ? "" : "none";
            });
        });

    } catch (err) {
        container.innerHTML = `<div style="color:red">Failed to load match history: ${err.message}</div>`;
    }
}

// ----------------- 9. SETTINGS MODULE -----------------
function renderSettings(container) {
    container.innerHTML = `
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:1.5rem; max-width: 900px; margin: 0 auto;">
            <div class="panel">
                <div class="panel-header">
                    <h3 class="panel-title">Update Password</h3>
                </div>
                <form id="passwordForm">
                    <div class="form-group">
                        <label>Current Password</label>
                        <input type="password" id="oldPass" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label>New Password (min 6 characters)</label>
                        <input type="password" id="newPass" class="form-control" required>
                    </div>
                    <button type="submit" class="btn btn-primary" style="margin-top:1rem; width:100%;">
                        Update Password
                    </button>
                </form>
            </div>

            <div class="panel">
                <div class="panel-header">
                    <h3 class="panel-title">Preferences & Alerts</h3>
                </div>
                <form id="notificationsForm">
                    <div class="form-group" style="display:flex; align-items:center; gap:0.75rem; margin-bottom:1.5rem;">
                        <input type="checkbox" id="prefPush" checked style="width:18px; height:18px;">
                        <label for="prefPush" style="margin-bottom:0;">Enable AI Analysis Notifications</label>
                    </div>
                    <div class="form-group" style="display:flex; align-items:center; gap:0.75rem; margin-bottom:1.5rem;">
                        <input type="checkbox" id="prefEmail" checked style="width:18px; height:18px;">
                        <label for="prefEmail" style="margin-bottom:0;">Send Weekly Performance Digest</label>
                    </div>
                    <button type="submit" class="btn btn-primary" style="width:100%;">
                        Save Preferences
                    </button>
                </form>
            </div>
        </div>
    `;

    document.getElementById("passwordForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const old_password = document.getElementById("oldPass").value;
        const new_password = document.getElementById("newPass").value;

        try {
            const res = await fetch(`${API_BASE}/settings/password`, {
                method: "PUT",
                headers: getHeaders(),
                body: JSON.stringify({ old_password, new_password })
            });
            const data = await res.json();
            if (res.ok) {
                alert("Password updated successfully!");
                document.getElementById("oldPass").value = "";
                document.getElementById("newPass").value = "";
            } else {
                alert(data.detail || "Password update failed");
            }
        } catch (err) {
            alert(err.message);
        }
    });

    document.getElementById("notificationsForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const notifications_enabled = document.getElementById("prefPush").checked;
        const email_alerts = document.getElementById("prefEmail").checked;

        try {
            const res = await fetch(`${API_BASE}/settings/notifications`, {
                method: "PUT",
                headers: getHeaders(),
                body: JSON.stringify({ notifications_enabled, email_alerts })
            });
            if (res.ok) {
                alert("Preferences saved successfully!");
            }
        } catch (err) {
            alert(err.message);
        }
    });
}


// ----------------- COLLAPSIBLE SIDEBAR TOGGLE -----------------
(function setupCollapsibleSidebar() {
    const init = () => {
        const sidebar = document.getElementById("appSidebar");
        const toggleBtn = document.getElementById("sidebarToggleBtn");
        const closeBtn = document.getElementById("sidebarCloseBtn");
        const backdrop = document.getElementById("sidebarBackdrop");
        if (!sidebar || !toggleBtn) return;

        // Default to closed on small mobile screens
        if (window.innerWidth <= 768) {
            sidebar.classList.add("collapsed");
        }

        const setOpen = (open) => {
            if (open) {
                sidebar.classList.remove("collapsed");
                if (window.innerWidth <= 768 && backdrop) backdrop.classList.add("visible");
            } else {
                sidebar.classList.add("collapsed");
                if (backdrop) backdrop.classList.remove("visible");
            }
        };

        toggleBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const isCollapsed = sidebar.classList.contains("collapsed");
            setOpen(isCollapsed);
        });

        if (closeBtn) {
            closeBtn.addEventListener("click", () => setOpen(false));
        }

        if (backdrop) {
            backdrop.addEventListener("click", () => setOpen(false));
        }

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") setOpen(false);
        });

        document.querySelectorAll(".sidebar .nav-link").forEach((link) => {
            link.addEventListener("click", () => {
                if (window.innerWidth <= 768) setOpen(false);
            });
        });
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
