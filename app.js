// ==========================================================================
// CARBON EDUCATION PORTAL - INTERACTIVE LOGIC
// ==========================================================================

// Global state variables
let currentChart = null;
const visitedTabs = new Set(['energy']); // Track visited tabs for Eco Explorer badge
const activePledges = new Set();
let baseCommunitySavings = 245840; // Base count

// Everyday Activity Weights (in grams of CO2e)
const ACTIVITY_WEIGHTS = {
  car_1km: 170,
  bike_1km: 5,
  non_veg_meal: 7500,
  veg_meal: 300,
  air_travel: 110000,    // 500 km short-haul flight equivalent
  train_travel: 20000    // 500 km regional train equivalent
};

// Activity Labels for outcome description
const ACTIVITY_LABELS = {
  car_1km: "1 km by car",
  bike_1km: "1 km by bicycle",
  non_veg_meal: "Non-veg meal",
  veg_meal: "Vegetable meal",
  air_travel: "Air travel (500km)",
  train_travel: "Train travel (500km)"
};

// Calculator Emission Constants (kg CO2e per unit)
const CALC_FACTORS = {
  car: 0.17,        // kg CO2 per km
  ev: 0.045,        // kg CO2 per km
  transit: 0.035,   // kg CO2 per km
  power: {
    coal: 0.85,     // kg CO2 per kWh
    average: 0.40,  // kg CO2 per kWh
    renewable: 0.02 // kg CO2 per kWh
  },
  diet: {
    vegan: 2.7,        // kg CO2 per day
    vegetarian: 4.1,   // kg CO2 per day
    flexitarian: 6.0,  // kg CO2 per day
    meat: 8.8          // kg CO2 per day
  },
  flight: 850.0 // average kg CO2 per single flight cycle
};

// --- Initialization ---
document.addEventListener("DOMContentLoaded", () => {
  // Load saved pledges from localStorage
  loadPledges();

  // Initialize features
  initTabs();
  initScale();
  initCalculator();
  initCharts();
  initSimulator();
  initPledges();
  
  // Close mobile navigation menu on link click
  const navLinks = document.querySelectorAll(".nav-link-item");
  const navToggle = document.getElementById("nav-toggle");
  navLinks.forEach(link => {
    link.addEventListener("click", () => {
      if (navToggle) navToggle.checked = false;
    });
  });
  
  // Initial calculators and ticker refresh
  calculateCarbon();
  updateDigitalTicker();
  checkAchievements();
});

// ==========================================
// 1. TOP CONTRIBUTORS TAB SYSTEM
// ==========================================
function initTabs() {
  const tabBtns = document.querySelectorAll(".contributor-tab-btn");
  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const tabId = btn.dataset.tab;
      
      // Update active tab buttons
      tabBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      
      // Update active panels
      const panels = document.querySelectorAll(".contributor-panel");
      panels.forEach(p => p.classList.remove("active"));
      document.getElementById(`panel-${tabId}`).classList.add("active");
      
      // Track visited tabs for achievement
      visitedTabs.add(tabId);
      checkAchievements();
    });
  });
}

// ==========================================
// 2. INTERACTIVE CARBON BALANCE SCALE
// ==========================================
function initScale() {
  const leftSelect = document.getElementById("scaleLeftSelect");
  const rightSelect = document.getElementById("scaleRightSelect");
  
  if (leftSelect && rightSelect) {
    leftSelect.addEventListener("change", updateScale);
    rightSelect.addEventListener("change", updateScale);
  }
  
  updateScale();
}

function updateScale() {
  const leftVal = document.getElementById("scaleLeftSelect").value;
  const rightVal = document.getElementById("scaleRightSelect").value;
  
  const leftWeight = ACTIVITY_WEIGHTS[leftVal];
  const rightWeight = ACTIVITY_WEIGHTS[rightVal];
  
  // Format text representation on pans
  document.getElementById("scaleLeftBadge").innerText = formatWeight(leftWeight);
  document.getElementById("scaleRightBadge").innerText = formatWeight(rightWeight);
  
  // Calculate tilt angle: proportional offset, max tilt is 12 degrees
  const beam = document.getElementById("scaleBeam");
  let angle = 0;
  
  if (leftWeight !== rightWeight) {
    const maxVal = Math.max(leftWeight, rightWeight);
    const minVal = Math.min(leftWeight, rightWeight);
    // Determine tilt direction and scale angle based on weight log-scale differences or ratio
    const diffRatio = (rightWeight - leftWeight) / maxVal;
    angle = diffRatio * 12; // ranges between -12 and 12 degrees
  }
  
  beam.style.transform = `rotate(${angle}deg)`;
  
  // Formulate description output text
  const outcomeText = document.getElementById("scaleOutcome");
  const leftLabel = ACTIVITY_LABELS[leftVal];
  const rightLabel = ACTIVITY_LABELS[rightVal];
  
  if (leftWeight === rightWeight) {
    outcomeText.innerHTML = `<strong>${leftLabel}</strong> and <strong>${rightLabel}</strong> have the exact same carbon impact!`;
  } else if (leftWeight > rightWeight) {
    const times = (leftWeight / rightWeight).toFixed(1);
    outcomeText.innerHTML = `<strong>${leftLabel}</strong> emits <strong>${times}x</strong> more greenhouse gases than <strong>${rightLabel}</strong>!`;
  } else {
    const times = (rightWeight / leftWeight).toFixed(1);
    outcomeText.innerHTML = `<strong>${rightLabel}</strong> emits <strong>${times}x</strong> more greenhouse gases than <strong>${leftLabel}</strong>!`;
  }
}

function formatWeight(g) {
  if (g >= 1000) {
    return (g / 1000).toFixed(1) + " kg";
  }
  return g + " g";
}

// ==========================================
// 3. ADVANCED CARBON ESTIMATOR & PLAN
// ==========================================
function initCalculator() {
  const inputs = [
    "inputCarKm", "inputEvKm", "inputTransitKm", "inputPowerKwh", 
    "inputEnergySource", "inputFlights"
  ];
  
  // Sliders value label indicators listener
  inputs.forEach(id => {
    const input = document.getElementById(id);
    if (!input) return;
    
    input.addEventListener("input", (e) => {
      // Update label value text
      if (id === "inputCarKm") document.getElementById("lblCarKm").innerText = e.target.value;
      if (id === "inputEvKm") document.getElementById("lblEvKm").innerText = e.target.value;
      if (id === "inputTransitKm") document.getElementById("lblTransitKm").innerText = e.target.value;
      if (id === "inputPowerKwh") document.getElementById("lblPowerKwh").innerText = e.target.value;
      if (id === "inputFlights") document.getElementById("lblFlights").innerText = e.target.value;
      
      calculateCarbon();
    });
  });
  
  // Listeners for energy dropdown & diet options
  document.getElementById("inputEnergySource").addEventListener("change", calculateCarbon);
  document.querySelectorAll('input[name="dietType"]').forEach(radio => {
    radio.addEventListener("change", calculateCarbon);
  });
  
  // Recommendations action plan compiler trigger
  document.getElementById("btnActionPlan").addEventListener("click", generateActionPlan);
}

function calculateCarbon() {
  // Read form outputs
  const carKm = parseFloat(document.getElementById("inputCarKm").value) || 0;
  const evKm = parseFloat(document.getElementById("inputEvKm").value) || 0;
  const transitKm = parseFloat(document.getElementById("inputTransitKm").value) || 0;
  const powerKwh = parseFloat(document.getElementById("inputPowerKwh").value) || 0;
  const powerSource = document.getElementById("inputEnergySource").value;
  const flights = parseFloat(document.getElementById("inputFlights").value) || 0;
  const diet = document.querySelector('input[name="dietType"]:checked')?.value || "flexitarian";
  
  // Mathematical conversions to annual footprint (kg CO2e / Year)
  const carYear = carKm * CALC_FACTORS.car * 52;
  const evYear = evKm * CALC_FACTORS.ev * 52;
  const transitYear = transitKm * CALC_FACTORS.transit * 52;
  
  const powerFactor = CALC_FACTORS.power[powerSource];
  const powerYear = powerKwh * 12 * powerFactor;
  
  const dietYear = CALC_FACTORS.diet[diet] * 365;
  const flightsYear = flights * CALC_FACTORS.flight;
  
  const totalAnnualKg = carYear + evYear + transitYear + powerYear + dietYear + flightsYear;
  const totalAnnualTons = totalAnnualKg / 1000;
  
  // Render Metric Tons Score
  document.getElementById("scoreVal").innerText = totalAnnualTons.toFixed(1);
  
  // Comparison daily benchmark (Sustainable Target = 5.5 kg CO2e / day)
  const dailyKg = totalAnnualKg / 365;
  const sustainableLimit = 5.5;
  const ratioPercent = Math.round((dailyKg / sustainableLimit) * 100);
  
  document.getElementById("ratioText").innerText = `${ratioPercent}% of Sustainable Target`;
  
  // Update gauge bar fill
  const ratioBar = document.getElementById("ratioBar");
  // Limit bar width to max 100%
  const widthPercent = Math.min(100, (dailyKg / (sustainableLimit * 2)) * 100);
  ratioBar.style.width = `${widthPercent}%`;
  
  // Adjust gauge bar visual color
  if (dailyKg <= sustainableLimit) {
    ratioBar.style.background = "linear-gradient(135deg, #a5d6a7 0%, #2e7d32 100%)";
  } else {
    ratioBar.style.background = "linear-gradient(135deg, #8d6e63 0%, #6d4c41 100%)";
  }
  
  // Update Hero Circular Progress Tracker
  document.getElementById("trackerText").innerText = dailyKg.toFixed(1);
  const fillCircle = document.getElementById("trackerFillCircle");
  // Circumference of r=90 circle is 2 * PI * 90 = 565.48
  // Max scale visually at 25 kg/day (completely full)
  const maxScale = 20.0;
  const offset = 565.48 - (Math.min(maxScale, dailyKg) / maxScale * 565.48);
  fillCircle.style.strokeDashoffset = offset;
  
  // Update Equivalents
  // Phone charge estimate: 0.0083 kg CO2
  // Tree annual sequestration: 22 kg CO2
  document.getElementById("equivPhones").innerText = Math.round(totalAnnualKg / 0.0083).toLocaleString();
  document.getElementById("equivTrees").innerText = Math.round(totalAnnualKg / 22).toLocaleString();
  
  // Track Analyst achievement badge
  checkAchievements();
}

function generateActionPlan() {
  const carKm = parseFloat(document.getElementById("inputCarKm").value) || 0;
  const powerKwh = parseFloat(document.getElementById("inputPowerKwh").value) || 0;
  const powerSource = document.getElementById("inputEnergySource").value;
  const flights = parseFloat(document.getElementById("inputFlights").value) || 0;
  const diet = document.querySelector('input[name="dietType"]:checked')?.value || "flexitarian";
  
  const container = document.getElementById("actionPlanContainer");
  const tipsGrid = document.getElementById("planTipsGrid");
  
  // Compile tips list based on heaviest emission drivers
  const recommendations = [];
  
  if (carKm > 100) {
    recommendations.push({
      icon: "fa-car",
      title: "Transition to EV/Public Transit",
      desc: "Weekly car driving exceeds 100 km. Switching to an EV or riding trains/buses for long commutes cuts transit footprint by 75%+."
    });
  }
  
  if (flights > 2) {
    recommendations.push({
      icon: "fa-plane",
      title: "Reduce Flights or Offset",
      desc: "Aviation burns jet fuel high up. Consider local train routes, reducing business flights, or contributing to certified carbon offset programs."
    });
  }
  
  if (diet === "meat" || diet === "flexitarian") {
    recommendations.push({
      icon: "fa-apple-whole",
      title: "Adopt More Plant-Based Meals",
      desc: "Meat production (especially beef/pork) generates massive methane. Try meatless Mondays or vegetarian options twice a week."
    });
  }
  
  if (powerKwh > 300 && powerSource !== "renewable") {
    recommendations.push({
      icon: "fa-solar-panel",
      title: "Inquire about Green Energy Tariffs",
      desc: "High power consumption on standard grids. Contact utility providers to switch to a 100% renewable plan or install home solar panels."
    });
  }
  
  // Standard high value tips
  recommendations.push({
    icon: "fa-lightbulb",
    title: "Switch Home Lights to LEDs",
    desc: "Energy-efficient LED bulbs consume up to 85% less electricity than incandescent ones and have longer lifetimes."
  });
  
  recommendations.push({
    icon: "fa-plug",
    title: "Unplug Standby Vampires",
    desc: "Unplugging idle TVs, speakers, and chargers prevents phantom power draw, shrinking home electricity bills."
  });
  
  // Populate grid HTML
  tipsGrid.innerHTML = "";
  recommendations.forEach(tip => {
    tipsGrid.innerHTML += `
      <div class="plan-tip-card">
        <i class="fa-solid ${tip.icon}"></i>
        <div class="plan-tip-details">
          <h4>${tip.title}</h4>
          <p>${tip.desc}</p>
        </div>
      </div>
    `;
  });
  
  // Smoothly show action plan card
  container.style.display = "grid";
  container.scrollIntoView({ behavior: "smooth" });
}

// ==========================================
// 4. CHART.JS INTERACTIVE VISUALIZATIONS
// ==========================================
function initCharts() {
  const tabs = document.querySelectorAll("[data-chart]");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      
      const chartType = tab.dataset.chart;
      renderChart(chartType);
    });
  });
  
  // Initial render
  renderChart("sectors");
}

function renderChart(type) {
  const ctx = document.getElementById("analyticsChart");
  if (!ctx) return;
  
  if (currentChart) {
    currentChart.destroy();
  }
  
  // Default dark theme styling defaults
  Chart.defaults.color = "#8ea897";
  Chart.defaults.font.family = "Inter";
  
  let config = {};
  
  if (type === "sectors") {
    // Emissions by Sector (Doughnut Chart)
    config = {
      type: "doughnut",
      data: {
        labels: ["Energy Production", "Industry", "Agriculture & Food", "Transportation", "Buildings"],
        datasets: [{
          data: [34, 24, 18, 16, 6],
          backgroundColor: ["#2e7d32", "#6d4c41", "#a5d6a7", "#1b5e20", "#e8f5e9"],
          borderWidth: 2,
          borderColor: "#0c1811",
          hoverOffset: 12
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: { padding: 15 }
          }
        },
        cutout: "65%"
      }
    };
  } else if (type === "countries") {
    // Emissions by Country Per Capita (Bar Chart)
    config = {
      type: "bar",
      data: {
        labels: ["USA", "China", "EU", "Global Avg", "India"],
        datasets: [{
          label: "CO₂ emissions per capita (Tons/Year)",
          data: [14.9, 8.0, 5.8, 4.7, 1.9],
          backgroundColor: ["#6d4c41", "#8d6e63", "#a5d6a7", "#2e7d32", "#e8f5e9"],
          borderRadius: 6,
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: "rgba(255, 255, 255, 0.05)" }
          },
          x: {
            grid: { display: false }
          }
        },
        plugins: {
          legend: { display: false }
        }
      }
    };
  } else if (type === "history") {
    // Historical Atmospheric CO2 Growth (Line Chart)
    config = {
      type: "line",
      data: {
        labels: ["1950", "1970", "1990", "2010", "2025"],
        datasets: [{
          label: "Atmospheric CO₂ Concentration (ppm)",
          data: [310, 325, 354, 390, 424],
          borderColor: "#a5d6a7",
          backgroundColor: "rgba(165, 214, 167, 0.1)",
          fill: true,
          tension: 0.3,
          borderWidth: 3,
          pointBackgroundColor: "#2e7d32"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            min: 280,
            grid: { color: "rgba(255, 255, 255, 0.05)" }
          },
          x: {
            grid: { display: false }
          }
        },
        plugins: {
          legend: { display: false }
        }
      }
    };
  }
  
  currentChart = new Chart(ctx, config);
}

// ==========================================
// 5. CARBON REDUCTION SIMULATOR
// ==========================================
function initSimulator() {
  const sliders = ["simTransit", "simSolar", "simFood"];
  
  sliders.forEach(id => {
    const slider = document.getElementById(id);
    if (!slider) return;
    
    slider.addEventListener("input", (e) => {
      document.getElementById(`lbl${id.charAt(0).toUpperCase() + id.slice(1)}`).innerText = e.target.value;
      runSimulation();
    });
  });
  
  runSimulation();
}

function runSimulation() {
  const transitVal = parseFloat(document.getElementById("simTransit").value) || 0;
  const solarVal = parseFloat(document.getElementById("simSolar").value) || 10;
  const foodVal = parseFloat(document.getElementById("simFood").value) || 0;
  
  // Math logic: Base projected temperature warming is 2.7°C
  // Max public transit adoption shifts by 0.3°C (100% adoption)
  // Max clean grid shift by 0.5°C (10% to 100% share)
  // Max food waste mitigation shifts by 0.4°C (100% reduction)
  // Reaching optimal limits results in exactly 1.5°C Paris Agreement limit
  const transitSavings = (transitVal / 100) * 0.3;
  const solarSavings = ((solarVal - 10) / 90) * 0.5;
  const foodSavings = (foodVal / 100) * 0.4;
  
  const projectedTemp = 2.7 - transitSavings - solarSavings - foodSavings;
  
  // Render Temperature Projection
  document.getElementById("simTempVal").innerText = `${projectedTemp.toFixed(1)}°C`;
  
  // Update Simulated Gauge Ring Fill
  const simFill = document.getElementById("simFillCircle");
  // Circumference of r=54 circle is 2 * PI * 54 = 339.29
  // Sustainable limit temperature scale from 1.5°C (Full Green) to 2.7°C (Empty Warning)
  const tempScaleRange = 1.2;
  const tempOffset = ((projectedTemp - 1.5) / tempScaleRange) * 339.29;
  simFill.style.strokeDashoffset = Math.max(0, Math.min(339.29, tempOffset));
  
  // Set stroke color dynamically
  if (projectedTemp <= 1.6) {
    simFill.style.stroke = "#2e7d32"; // Sustainable Green
  } else if (projectedTemp <= 2.1) {
    simFill.style.stroke = "#ffb300"; // Moderate Warning Gold
  } else {
    simFill.style.stroke = "#6d4c41"; // High Risk Brown
  }
  
  // Update Simulator Outcome Text
  const title = document.getElementById("simOutcomeTitle");
  const desc = document.getElementById("simOutcomeDesc");
  
  if (projectedTemp <= 1.6) {
    title.innerText = "Optimal Scenario reached! (1.5°C)";
    desc.innerText = "Paris Agreement goal attained! Critical ecosystem thresholds are protected, avoiding severe sea level rises and keeping glacier melts under control.";
  } else if (projectedTemp <= 2.1) {
    title.innerText = "Moderate Climate Warming (2.0°C)";
    desc.innerText = "Global temperature growth is restricted near 2.0°C. Severe climate fluctuations will still occur, but the most catastrophic events are avoided.";
  } else {
    title.innerText = "High Threat Scenario";
    desc.innerText = "Projections exceed 2.4°C warming. Destructive heat waves, massive deforestation, water shortages, and rising sea levels threaten coastal communities.";
  }
  
  // Track Future Saver achievement badge
  checkAchievements();
}

// ==========================================
// 6. PLEDGE SYSTEM & DOCK DIGITAL TICKER
// ==========================================
function initPledges() {
  const pledges = document.querySelectorAll(".pledge-cb");
  
  pledges.forEach(cb => {
    cb.addEventListener("change", () => {
      const pledgeId = cb.id;
      if (cb.checked) {
        activePledges.add(pledgeId);
      } else {
        activePledges.delete(pledgeId);
      }
      
      savePledges();
      updateDigitalTicker();
      checkAchievements();
    });
  });
}

function savePledges() {
  localStorage.setItem("userPledges", JSON.stringify(Array.from(activePledges)));
}

function loadPledges() {
  const saved = localStorage.getItem("userPledges");
  if (saved) {
    const list = JSON.parse(saved);
    list.forEach(id => {
      activePledges.add(id);
      const cb = document.getElementById(id);
      if (cb) cb.checked = true;
    });
  }
}

function updateDigitalTicker() {
  let userPledgeSavings = 0;
  
  // Calculate total kilograms saved from checked pledges
  activePledges.forEach(id => {
    const cb = document.getElementById(id);
    if (cb) {
      userPledgeSavings += parseFloat(cb.dataset.co2) || 0;
    }
  });
  
  const finalTotal = baseCommunitySavings + userPledgeSavings;
  const digitsString = finalTotal.toString();
  
  // Render digital ticker block characters
  const tickerContainer = document.getElementById("tickerContainer");
  if (!tickerContainer) return;
  
  tickerContainer.innerHTML = "";
  
  // Formulate string digits with comma indicators
  let charArray = digitsString.split("");
  
  // Inject visual commas if digits length matches
  let lengthDiff = charArray.length;
  let elementListHTML = "";
  
  for (let i = 0; i < charArray.length; i++) {
    // Add digit block
    elementListHTML += `<span class="ticker-digit">${charArray[i]}</span>`;
    
    // Add comma blocks where appropriate (for digits representation)
    let reversedPos = charArray.length - 1 - i;
    if (reversedPos > 0 && reversedPos % 3 === 0) {
      elementListHTML += `<span class="ticker-comma">,</span>`;
    }
  }
  
  tickerContainer.innerHTML = elementListHTML;
}

// ==========================================
// 7. GAMIFIED BADGES & CHALLENGES
// ==========================================
function checkAchievements() {
  // Achievement Badge 1: Concept Explorer (Clicks at least 3 tabs)
  const badgeExplore = document.getElementById("badge-explore");
  if (badgeExplore) {
    if (visitedTabs.size >= 3) {
      unlockBadge(badgeExplore, "Eco Explorer");
    }
  }
  
  // Achievement Badge 2: Carbon Analyst (Calculated Annual footprint)
  const badgeCalc = document.getElementById("badge-calc");
  if (badgeCalc) {
    // If user interacts with calculator (changes from default settings or clicks button)
    const annualTons = parseFloat(document.getElementById("scoreVal").innerText) || 0;
    if (annualTons > 0) {
      unlockBadge(badgeCalc, "Carbon Analyst");
    }
  }
  
  // Achievement Badge 3: Active Pledger (Checks at least 2 pledges)
  const badgePledge = document.getElementById("badge-pledge");
  if (badgePledge) {
    if (activePledges.size >= 2) {
      unlockBadge(badgePledge, "Active Pledger");
    } else {
      lockBadge(badgePledge);
    }
  }
  
  // Achievement Badge 4: Future Saver (Runs Simulator resulting in <= 1.6°C warming)
  const badgeSim = document.getElementById("badge-sim");
  if (badgeSim) {
    const currentSimTemp = parseFloat(document.getElementById("simTempVal").innerText) || 2.7;
    if (currentSimTemp <= 1.6) {
      unlockBadge(badgeSim, "Future Saver");
    }
  }
}

function unlockBadge(element, name) {
  if (!element.classList.contains("unlocked")) {
    element.classList.add("unlocked");
    element.querySelector(".badge-status").innerText = "Unlocked";
  }
}

function lockBadge(element) {
  if (element.classList.contains("unlocked")) {
    element.classList.remove("unlocked");
    element.querySelector(".badge-status").innerText = "Locked";
  }
}
