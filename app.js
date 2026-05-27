/**
 * HYDROFLOW — Core Application Logic (PWA)
 * Localized in Polish Language
 */

// ==========================================================================
// STATE MANAGEMENT & LOCAL STORAGE
// ==========================================================================

const DEFAULT_STATE = {
  profileSet: false,
  weight: 70,
  age: 28,
  activity: 'sedentary',
  dailyGoal: 2310, // ml
  
  todayHydration: 0, // ml
  todayEntries: [], // list of today's drink entries
  
  streak: 0, // active consecutive days hitting goal
  bestStreak: 0, // historical best streak
  
  lastActiveDate: '', // YYYY-MM-DD
  history: {}, // Key: YYYY-MM-DD, Value: { totalHydration, goal, reached }
  
  remindersEnabled: true,
  reminderInterval: 60, // minutes
  reminderStart: '08:00',
  reminderEnd: '22:00',
  
  lastDrinkTime: null // timestamp
};

let state = { ...DEFAULT_STATE };

// Helper: Get local date string YYYY-MM-DD
function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Load state from localStorage
function loadState() {
  const saved = localStorage.getItem('hydroflow_state');
  if (saved) {
    try {
      state = { ...DEFAULT_STATE, ...JSON.parse(saved) };
    } catch (e) {
      state = { ...DEFAULT_STATE };
    }
  }
}

// Save state to localStorage
function saveState() {
  localStorage.setItem('hydroflow_state', JSON.stringify(state));
}

// ==========================================================================
// CALCULATOR FORMULA
// ==========================================================================

function calculateDailyWaterGoal(weight, age, activity) {
  // Base weight adjustment
  let baseGoalLiters = weight * 0.033;
  let baseGoalMl = baseGoalLiters * 1000;
  
  // Age adjustment: if age > 55, multiply by 0.9
  if (age > 55) {
    baseGoalMl *= 0.9;
  }
  
  // Activity multiplier
  let multiplier = 1.0;
  if (activity === 'lightly_active') multiplier = 1.1;
  else if (activity === 'moderately_active') multiplier = 1.25;
  else if (activity === 'very_active') multiplier = 1.4;
  
  const finalGoal = baseGoalMl * multiplier;
  
  // Round to nearest 10ml
  return Math.round(finalGoal / 10) * 10;
}

// ==========================================================================
// WEB AUDIO SYNTHESIZER: "WATER DROPLET CHIME"
// ==========================================================================

function playWaterDropChime() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    
    // Node 1: Main Drop frequency sweep
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    osc.type = 'sine';
    // Frequency sweep: rapid rise from low to high to mimic drop impact splash
    osc.frequency.setValueAtTime(1000, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(2200, ctx.currentTime + 0.12);
    
    gainNode.gain.setValueAtTime(0.01, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
    
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    osc.start();
    osc.stop(ctx.currentTime + 0.3);

    // Node 2: Secondary soft bubbly echo
    setTimeout(() => {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1800, ctx.currentTime);
      osc2.frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + 0.08);
      
      gain2.gain.setValueAtTime(0.08, ctx.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start();
      osc2.stop(ctx.currentTime + 0.2);
    }, 110);
    
  } catch (e) {
    // Web audio block safe fallback
  }
}

// ==========================================================================
// DUAL-ENGINE NOTIFICATION DISPATCHER
// ==========================================================================

function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

function fireNotification(messageBody) {
  playWaterDropChime();
  
  // 1. Simulated In-App Push Banner
  const notifBanner = document.getElementById('simulated-notification');
  const notifText = document.getElementById('simulated-notification-text');
  
  if (notifBanner && notifText) {
    notifText.innerText = messageBody;
    notifBanner.classList.add('active');
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
      notifBanner.classList.remove('active');
    }, 5500);
  }
  
  // 2. Real Browser Web Push Notification
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification('HydroFlow 💧', {
        body: messageBody,
        icon: 'icon.png',
        badge: 'icon.png',
        silent: true // We play our synthesized splash instead!
      });
    } catch (err) {
      // Chrome Android might fail without service worker register wrapper, ignore
    }
  }
}

// ==========================================================================
// CHRONOS: DATE MONITORING & STREAKS
// ==========================================================================

function parseDateStr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function archivePreviousDays(lastDateStr, todayDateStr) {
  if (!lastDateStr) return;
  
  const lastDate = parseDateStr(lastDateStr);
  const todayDate = parseDateStr(todayDateStr);
  
  // Calculate difference in days
  const diffTime = Math.abs(todayDate - lastDate);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays <= 0) return;
  
  // Archive last active date totals
  state.history[lastDateStr] = {
    totalHydration: state.todayHydration,
    goal: state.dailyGoal,
    reached: state.todayHydration >= state.dailyGoal
  };
  
  // Fill missing empty intermediate days with zero values
  for (let i = 1; i < diffDays; i++) {
    const tempDate = new Date(lastDate);
    tempDate.setDate(tempDate.getDate() + i);
    const tempStr = getLocalDateString(tempDate);
    
    state.history[tempStr] = {
      totalHydration: 0,
      goal: state.dailyGoal,
      reached: false
    };
  }
  
  // Re-evaluate Active Streak
  recalculateStreaks(todayDateStr);
}

function recalculateStreaks(todayStr) {
  let activeStreak = 0;
  let maxStreak = state.bestStreak || 0;
  
  // Gather active tracking dates in descending chronological order
  const checkDate = parseDateStr(todayStr);
  
  // We check starting from yesterday (1 day ago) backwards
  let yesterday = new Date(checkDate);
  yesterday.setDate(yesterday.getDate() - 1);
  let checkStr = getLocalDateString(yesterday);
  
  while (state.history[checkStr]) {
    if (state.history[checkStr].reached) {
      activeStreak++;
      yesterday.setDate(yesterday.getDate() - 1);
      checkStr = getLocalDateString(yesterday);
    } else {
      break;
    }
  }
  
  state.streak = activeStreak;
  if (activeStreak > maxStreak) {
    maxStreak = activeStreak;
  }
  state.bestStreak = maxStreak;
}

// Midnight Watcher
function checkMidnightReset() {
  const currentStr = getLocalDateString();
  if (state.lastActiveDate !== currentStr) {
    // A day change occurred!
    archivePreviousDays(state.lastActiveDate, currentStr);
    
    // Clear today's variables
    state.lastActiveDate = currentStr;
    state.todayHydration = 0;
    state.todayEntries = [];
    state.lastDrinkTime = null;
    
    saveState();
    
    // Refresh screens
    updateDashboardUI();
    renderTimelineLog();
    renderStatsChart();
  }
}

// ==========================================================================
// DRINK MANAGEMENT UTILITIES
// ==========================================================================

function addDrink(amountMl, drinkTypeKey) {
  const amount = parseInt(amountMl, 10);
  if (isNaN(amount) || amount <= 0) return;
  
  let efficiency = 1.0;
  if (drinkTypeKey === 'coffee' || drinkTypeKey === 'tea') {
    efficiency = 0.8;
  }
  
  const hydrationAmount = Math.round(amount * efficiency);
  const now = new Date();
  const timeStr = now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
  
  const entry = {
    id: Date.now().toString(),
    time: timeStr,
    type: drinkTypeKey,
    amount: amount,
    hydrationAmount: hydrationAmount,
    efficiency: efficiency
  };
  
  state.todayEntries.unshift(entry); // Prepend to timeline
  state.todayHydration += hydrationAmount;
  state.lastDrinkTime = Date.now();
  
  // Recheck if today's goal was newly achieved to increment active streak badge visually
  const isGoalReached = state.todayHydration >= state.dailyGoal;
  const currentDayStr = getLocalDateString();
  
  // Re-eval streak status including today
  recalculateStreaks(currentDayStr);
  if (isGoalReached) {
    // If today is reached, add 1 to the calculated yesterday streak
    state.streak += 1;
    if (state.streak > state.bestStreak) {
      state.bestStreak = state.streak;
    }
  }
  
  saveState();
  playWaterDropChime();
  
  // Refresh UI
  updateDashboardUI();
  renderTimelineLog();
  
  // Add a nice mini-toast on progress
  if (isGoalReached && state.todayHydration - hydrationAmount < state.dailyGoal) {
    setTimeout(() => {
      fireNotification("Gratulacje! 🌟 Twój dzienny cel nawodnienia został osiągnięty!");
    }, 600);
  }
}

function deleteDrinkEntry(entryId) {
  const index = state.todayEntries.findIndex(e => e.id === entryId);
  if (index === -1) return;
  
  const entry = state.todayEntries[index];
  const itemRow = document.querySelector(`[data-id="${entryId}"]`);
  
  if (itemRow) {
    itemRow.classList.add('removing');
    // Wait for the slide-out CSS transition before removal
    setTimeout(() => {
      state.todayHydration -= entry.hydrationAmount;
      if (state.todayHydration < 0) state.todayHydration = 0;
      
      state.todayEntries.splice(index, 1);
      
      const currentDayStr = getLocalDateString();
      recalculateStreaks(currentDayStr);
      if (state.todayHydration >= state.dailyGoal) {
        state.streak += 1;
      }
      
      saveState();
      
      // Update UI elements
      updateDashboardUI();
      renderTimelineLog();
    }, 400);
  }
}

function clearTodayLog() {
  if (confirm("Czy na pewno chcesz usunąć wszystkie dzisiejsze wpisy napojów?")) {
    state.todayEntries = [];
    state.todayHydration = 0;
    state.lastDrinkTime = null;
    
    const currentDayStr = getLocalDateString();
    recalculateStreaks(currentDayStr);
    
    saveState();
    updateDashboardUI();
    renderTimelineLog();
  }
}


// ==========================================================================
// DOM RENDER & INTERACTIVE ACTIONS
// ==========================================================================

const PL_WEEKDAYS = ['N', 'Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So'];
const PL_DRINK_NAMES = {
  water: { name: 'Woda', icon: '💧' },
  coffee: { name: 'Kawa', icon: '☕' },
  tea: { name: 'Herbata', icon: '🍵' },
  juice: { name: 'Sok', icon: '🥤' },
  other: { name: 'Inny', icon: '🍹' }
};

// 1. Onboarding UI binds
function setupOnboardingScreen() {
  const weightInput = document.getElementById('weight-input');
  const weightBadge = document.getElementById('weight-badge');
  const ageInput = document.getElementById('age-input');
  const liveGoalVal = document.getElementById('live-goal-val');
  const activityOptions = document.querySelectorAll('.activity-option');
  
  let selectedActivity = 'sedentary';
  
  function updateLiveGoal() {
    const w = parseInt(weightInput.value, 10);
    const a = parseInt(ageInput.value, 10) || 28;
    const g = calculateDailyWaterGoal(w, a, selectedActivity);
    liveGoalVal.innerText = `${g.toLocaleString('pl-PL')} ml`;
    return g;
  }
  
  weightInput.addEventListener('input', () => {
    weightBadge.innerText = `${weightInput.value} kg`;
    updateLiveGoal();
  });
  
  document.getElementById('btn-age-minus').addEventListener('click', () => {
    let val = parseInt(ageInput.value, 10) || 28;
    if (val > 1) {
      ageInput.value = val - 1;
      updateLiveGoal();
    }
  });
  
  document.getElementById('btn-age-plus').addEventListener('click', () => {
    let val = parseInt(ageInput.value, 10) || 28;
    if (val < 120) {
      ageInput.value = val + 1;
      updateLiveGoal();
    }
  });
  
  ageInput.addEventListener('input', updateLiveGoal);
  
  activityOptions.forEach(opt => {
    opt.addEventListener('click', () => {
      activityOptions.forEach(o => o.classList.remove('active'));
      opt.classList.add('active');
      selectedActivity = opt.getAttribute('data-activity');
      updateLiveGoal();
    });
  });
  
  // Submit Onboarding
  document.getElementById('onboarding-form').addEventListener('submit', (e) => {
    e.preventDefault();
    
    state.weight = parseInt(weightInput.value, 10);
    state.age = parseInt(ageInput.value, 10) || 28;
    state.activity = selectedActivity;
    state.dailyGoal = updateLiveGoal();
    state.profileSet = true;
    state.lastActiveDate = getLocalDateString();
    
    saveState();
    
    // Play splash and navigate to Home Screen
    playWaterDropChime();
    navigateToScreen('screen-home');
    document.getElementById('tab-home').click();
    
    // Proactively request notification permission on submit
    requestNotificationPermission();
  });
  
  // Populate form if profile is already known
  if (state.profileSet) {
    weightInput.value = state.weight;
    weightBadge.innerText = `${state.weight} kg`;
    ageInput.value = state.age;
    
    activityOptions.forEach(o => {
      if (o.getAttribute('data-activity') === state.activity) {
        o.classList.add('active');
        selectedActivity = state.activity;
      } else {
        o.classList.remove('active');
      }
    });
    
    updateLiveGoal();
  }
}

// 2. Dashboard Screen UI updater
function updateDashboardUI() {
  const percent = state.dailyGoal > 0 ? Math.min(100, Math.round((state.todayHydration / state.dailyGoal) * 100)) : 0;
  
  // Update percentage inside progress circle under the person icon
  document.getElementById('dash-percent-val').innerText = `${percent}%`;
  
  // Circular progress stroke calculation (r=88, perimeter=552.92)
  const circleFill = document.getElementById('progress-circle-fill');
  if (circleFill) {
    const offset = 552.92 - (percent / 100) * 552.92;
    circleFill.style.strokeDashoffset = offset;
  }
  
  // Format liters values (Polish decimal separator)
  const consumedL = (state.todayHydration / 1000).toFixed(1).replace('.', ',');
  const goalL = (state.dailyGoal / 1000).toFixed(1).replace('.', ',');
  const remainingL = Math.max(0, (state.dailyGoal - state.todayHydration) / 1000).toFixed(1).replace('.', ',');
  
  document.getElementById('dash-volume-consumed').innerText = consumedL;
  document.getElementById('dash-volume-goal').innerText = `${goalL}L`;
  
  // Dynamic motivational text generator
  let motivationText = '';
  if (percent === 0) {
    motivationText = `Zacznij dzisiejszy dzień! Zostało ${goalL}L na dziś.`;
  } else if (percent > 0 && percent < 100) {
    motivationText = `Świetnie Ci idzie! Zostało tylko ${remainingL}L na dziś.`;
  } else {
    motivationText = `Cel osiągnięty! 🎉 Jesteś w pełni nawodniony(-a)!`;
  }
  document.getElementById('dash-motivation-text').innerText = motivationText;
  
  // Update Fire Streak Badge in the top-right
  const streakText = `${state.streak} ${state.streak === 1 ? 'DZIEŃ' : 'DNI'}`;
  document.getElementById('dash-streak-val-badge').innerText = streakText;
  
  // Set live header date in Polish
  const plMonths = [
    'Stycznia', 'Lutego', 'Marca', 'Kwietnia', 'Maja', 'Czerwca',
    'Lipca', 'Sierpnia', 'Września', 'Października', 'Listopada', 'Grudnia'
  ];
  const now = new Date();
  const dateStr = `${now.getDate()} ${plMonths[now.getMonth()]}`;
  document.getElementById('header-today-date').innerText = dateStr;
  
  // Sync in-app reminder content preview
  document.getElementById('notif-preview-ml').innerText = state.todayHydration;
}

// 3. Render Timeline Drinks Log
function renderTimelineLog() {
  const container = document.getElementById('log-entries-list');
  const emptyState = document.getElementById('log-empty-state');
  
  // Setup Log Overview Card Header
  document.getElementById('log-summary-title').innerText = `Wypito dziś: ${state.todayHydration} ml`;
  document.getElementById('log-summary-sub').innerText = `Cel: ${state.dailyGoal} ml (nawodnienie uwzględnia sprawność)`;
  
  if (state.todayEntries.length === 0) {
    container.innerHTML = '';
    emptyState.style.display = 'flex';
    return;
  }
  
  emptyState.style.display = 'none';
  
  let html = '';
  state.todayEntries.forEach(entry => {
    const meta = PL_DRINK_NAMES[entry.type] || PL_DRINK_NAMES.other;
    const efficiencyPercent = Math.round(entry.efficiency * 100);
    
    let subDetail = `${entry.amount} ml`;
    if (entry.efficiency < 1.0) {
      subDetail = `${entry.amount} ml (efektywne nawodnienie: ${entry.hydrationAmount} ml — ${efficiencyPercent}%)`;
    }
    
    html += `
      <div class="log-item-row" data-id="${entry.id}">
        <div class="log-item-icon">${meta.icon}</div>
        <div class="log-item-meta">
          <h4 class="log-item-title">${meta.name}</h4>
          <p class="log-item-sub">${subDetail}</p>
        </div>
        <span class="log-item-time">${entry.time}</span>
        <button class="btn-delete-log-item" onclick="deleteDrinkEntry('${entry.id}')" title="Usuń wpis">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    `;
  });
  
  container.innerHTML = html;
}

// 4. Render trailing 7-day stats bars
function renderStatsChart() {
  const container = document.getElementById('stats-bars-container');
  if (!container) return;
  
  // Calculate trailing 7 days
  const last7Days = [];
  const today = new Date();
  
  for (let i = 6; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    const dateStr = getLocalDateString(date);
    
    let total = 0;
    let goal = state.dailyGoal;
    let reached = false;
    
    if (dateStr === getLocalDateString()) {
      total = state.todayHydration;
      goal = state.dailyGoal;
      reached = total >= goal;
    } else if (state.history[dateStr]) {
      total = state.history[dateStr].totalHydration;
      goal = state.history[dateStr].goal;
      reached = state.history[dateStr].reached;
    }
    
    last7Days.push({
      dateStr: dateStr,
      dayName: PL_WEEKDAYS[date.getDay()],
      total: total,
      goal: goal,
      reached: reached
    });
  }
  
  // Calculate average
  const sum = last7Days.reduce((acc, curr) => acc + curr.total, 0);
  const avg = Math.round(sum / 7);
  document.getElementById('stats-avg-val').innerText = `${avg.toLocaleString('pl-PL')} ml`;
  document.getElementById('stats-streak-val').innerText = `${state.bestStreak} ${state.bestStreak === 1 ? 'dzień' : 'dni'} 🔥`;
  
  // Generate SVG/HTML pillars
  let html = '';
  last7Days.forEach((day, index) => {
    const percent = day.goal > 0 ? Math.min(120, Math.round((day.total / day.goal) * 100)) : 0;
    const isToday = index === 6;
    
    const pillarClass = day.reached ? 'reached-goal' : 'below-goal';
    const activeClass = isToday ? 'active' : '';
    
    html += `
      <div class="chart-bar-col ${activeClass}">
        <div class="chart-bar-pillar ${pillarClass}" style="height: ${percent}%">
          <div class="chart-tooltip">
            ${day.total} ml / ${day.goal} ml (${percent}%)
          </div>
        </div>
        <span class="chart-bar-lbl">${isToday ? 'Dziś' : day.dayName}</span>
      </div>
    `;
  });
  
  container.innerHTML = html;
}

// 5. Global screen navigation coordinator
function navigateToScreen(screenId) {
  document.querySelectorAll('.app-screen').forEach(scr => {
    scr.classList.remove('active');
  });
  
  const target = document.getElementById(screenId);
  if (target) {
    target.classList.add('active');
    
    // Hook chart animations specifically on Stats Tab navigation trigger
    if (screenId === 'screen-stats') {
      setTimeout(renderStatsChart, 50);
    }
  }
}

// ==========================================================================
// CORE INITIALIZERS & BINDINGS
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
  
  // Load local database
  loadState();
  
  // Run Chronos checks
  const currentStr = getLocalDateString();
  if (!state.lastActiveDate) {
    state.lastActiveDate = currentStr;
  } else {
    checkMidnightReset();
  }
  saveState();
  
  // Dynamic status bar clock sync
  function updateStatusBarClock() {
    const clock = document.getElementById('status-clock');
    if (clock) {
      const now = new Date();
      clock.innerText = now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
    }
  }
  updateStatusBarClock();
  setInterval(updateStatusBarClock, 15000);
  
  // Onboarding VS Home navigation decision
  if (state.profileSet) {
    navigateToScreen('screen-home');
  } else {
    navigateToScreen('screen-onboarding');
  }
  
  // Set up screen-specific binders
  setupOnboardingScreen();
  updateDashboardUI();
  renderTimelineLog();
  
  // Setup Bottom Tab Bar Navigation Binds
  const tabs = document.querySelectorAll('.nav-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      if (!state.profileSet) return; // Prevent navigation prior to onboarding completion
      
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      const targetScreen = tab.getAttribute('data-target');
      navigateToScreen(targetScreen);
    });
  });
  
  // recalc setup in dashboard header
  document.getElementById('btn-recalculate-profile').addEventListener('click', () => {
    navigateToScreen('screen-onboarding');
  });
  
  // Drink pills selection carousel binds
  const drinkPills = document.querySelectorAll('.drink-pill-card');
  let selectedDrinkType = 'water';
  
  drinkPills.forEach(pill => {
    pill.addEventListener('click', () => {
      drinkPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      selectedDrinkType = pill.getAttribute('data-drink');
      
      // Update efficiency info text
      const name = PL_DRINK_NAMES[selectedDrinkType].name;
      const efficiency = parseFloat(pill.getAttribute('data-efficiency'));
      const tip = document.getElementById('efficiency-tip');
      
      if (efficiency < 1.0) {
        tip.innerText = `${name} nawadnia w ${Math.round(efficiency * 100)}% (z 100 ml otrzymasz ${Math.round(100 * efficiency)} ml nawodnienia).`;
      } else {
        tip.innerText = `${name} nawadnia w 100% (współczynnik 1.0).`;
      }
    });
  });
  
  // Quick adds binds
  document.querySelectorAll('.quick-add-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const amount = btn.getAttribute('data-amount');
      addDrink(amount, selectedDrinkType);
    });
  });
  
  // Custom amount modal binders
  const customModal = document.getElementById('custom-amount-modal');
  const customAmountInput = document.getElementById('custom-amount-input');
  
  document.getElementById('btn-custom-add-trigger').addEventListener('click', () => {
    customModal.classList.add('active');
    customAmountInput.focus();
  });
  
  const closeModal = () => {
    customModal.classList.remove('active');
  };
  
  document.getElementById('btn-close-modal').addEventListener('click', closeModal);
  document.getElementById('btn-cancel-modal').addEventListener('click', closeModal);
  
  // Preset buttons in custom modal
  document.querySelectorAll('.btn-preset-ml').forEach(pBtn => {
    pBtn.addEventListener('click', () => {
      customAmountInput.value = pBtn.getAttribute('data-val');
    });
  });
  
  document.getElementById('btn-confirm-custom-add').addEventListener('click', () => {
    const val = customAmountInput.value;
    addDrink(val, selectedDrinkType);
    closeModal();
  });
  
  // Clear log bind
  document.getElementById('btn-clear-today-log').addEventListener('click', clearTodayLog);
  
  // ==========================================================================
  // REMINDERS CONFIGURATION & SCHEDULER BINDS
  // ==========================================================================
  
  const reminderToggle = document.getElementById('reminder-toggle');
  const reminderConfig = document.getElementById('reminder-config-panel');
  const intervalBtns = document.querySelectorAll('.interval-btn');
  const customIntervalForm = document.getElementById('custom-interval-form');
  const customIntervalInput = document.getElementById('custom-interval-input');
  
  const startPicker = document.getElementById('reminder-start-time');
  const endPicker = document.getElementById('reminder-end-time');
  
  // Toggle bind
  reminderToggle.addEventListener('change', () => {
    state.remindersEnabled = reminderToggle.checked;
    reminderConfig.style.display = state.remindersEnabled ? 'block' : 'none';
    saveState();
  });
  
  // Init toggle state display
  reminderToggle.checked = state.remindersEnabled;
  reminderConfig.style.display = state.remindersEnabled ? 'block' : 'none';
  
  // Interval selection binds
  function selectIntervalBtn(minutes) {
    intervalBtns.forEach(btn => {
      if (parseInt(btn.getAttribute('data-minutes'), 10) === minutes) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
    
    // Check if it's an custom value (not in static keys)
    const matchesStatic = [30, 60, 90, 120].includes(minutes);
    const customBtn = document.getElementById('btn-custom-interval-trigger');
    
    if (!matchesStatic) {
      customBtn.classList.add('active');
      customBtn.innerText = `co ${minutes} min`;
    } else {
      customBtn.innerText = `Własny...`;
    }
  }
  
  intervalBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const minAttr = btn.getAttribute('data-minutes');
      if (minAttr) {
        state.reminderInterval = parseInt(minAttr, 10);
        customIntervalForm.style.display = 'none';
        selectIntervalBtn(state.reminderInterval);
        saveState();
      } else {
        // Toggle custom input form
        customIntervalForm.style.display = customIntervalForm.style.display === 'none' ? 'block' : 'none';
        customIntervalInput.focus();
      }
    });
  });
  
  document.getElementById('btn-save-custom-interval').addEventListener('click', () => {
    const val = parseInt(customIntervalInput.value, 10);
    if (!isNaN(val) && val >= 5 && val <= 720) {
      state.reminderInterval = val;
      customIntervalForm.style.display = 'none';
      selectIntervalBtn(val);
      saveState();
    } else {
      alert("Wpisz wartość między 5 a 720 minut.");
    }
  });
  
  // Time limits picker binds
  startPicker.value = state.reminderStart;
  endPicker.value = state.reminderEnd;
  
  startPicker.addEventListener('change', () => {
    state.reminderStart = startPicker.value;
    saveState();
  });
  
  endPicker.addEventListener('change', () => {
    state.reminderEnd = endPicker.value;
    saveState();
  });
  
  // Select active interval buttons on load
  selectIntervalBtn(state.reminderInterval);
  
  // Test reminder alert bind
  document.getElementById('btn-test-notification').addEventListener('click', () => {
    // Standard test text
    fireNotification(`Czas na nawodnienie! 💧 Wypito dzisiaj już ${state.todayHydration} ml.`);
  });
  
  // ==========================================================================
  // IN-BACKGROUND REMINDERS MONITOR LOOP
  // ==========================================================================
  
  function checkReminderScheduler() {
    if (!state.remindersEnabled || !state.profileSet) return;
    
    const now = new Date();
    const currentStr = now.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
    
    // 1. Time Limits Guard: check boundary interval
    if (currentStr < state.reminderStart || currentStr > state.reminderEnd) {
      return;
    }
    
    // 2. Frequency Guard: check time elapsed since last drink
    const lastDrink = state.lastDrinkTime || state.todayEntries[0]?.id || null;
    if (!lastDrink) {
      // No drinks added yet today, check elapsed time since start boundaries
      const startToday = new Date();
      const [sh, sm] = state.reminderStart.split(':').map(Number);
      startToday.setHours(sh, sm, 0, 0);
      
      const elapsedMinutes = (now - startToday) / (1000 * 60);
      if (elapsedMinutes >= state.reminderInterval && elapsedMinutes % state.reminderInterval < 2) {
        // Triggers alert if matched perfectly
        fireNotification(`Czas na pierwszą szklankę wody dzisiaj! 💧 Cel: ${state.dailyGoal} ml.`);
      }
      return;
    }
    
    const elapsedMs = now.getTime() - lastDrink;
    const elapsedMinutes = Math.floor(elapsedMs / (1000 * 60));
    
    if (elapsedMinutes > 0 && elapsedMinutes % state.reminderInterval === 0) {
      // Match perfect frequency tick! Only alert once per min loop
      const sec = now.getSeconds();
      if (sec < 10) {
        fireNotification(`Minęło ${elapsedMinutes} min od ostatniego napoju! 💧 Wypito dzisiaj już ${state.todayHydration} ml.`);
      }
    }
  }
  
  // Loop checks for alerts every 10 seconds
  setInterval(checkReminderScheduler, 10000);
  // Loop checking midnight transitions every 15 seconds
  setInterval(checkMidnightReset, 15000);
  
  
  // ==========================================================================
  // PROGRESSIVE WEB APP (PWA) INSTALLER ENGINE
  // ==========================================================================
  
  let deferredPrompt;
  const pwaInstallPromo = document.getElementById('pwa-install-promo');
  const pwaInstallBtn = document.getElementById('pwa-install-btn');
  
  window.addEventListener('beforeinstallprompt', (e) => {
    // Prevent default Chrome mobile installation banner
    e.preventDefault();
    deferredPrompt = e;
    
    // Display our custom desktop installation drawer
    if (pwaInstallPromo) {
      pwaInstallPromo.style.display = 'block';
    }
  });
  
  if (pwaInstallBtn) {
    pwaInstallBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      
      // Trigger native phone installer
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      if (outcome === 'accepted') {
        if (pwaInstallPromo) {
          pwaInstallPromo.style.display = 'none';
        }
      }
      deferredPrompt = null;
    });
  }
  
  // Register service worker if available in browser
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => {
        // Registration successful
      })
      .catch((err) => {
        // Failed registration
      });
  }
  
});
