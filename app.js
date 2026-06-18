// --- Carbon Calculation Constants (Daily Estimates based on Research) ---
const CALC_FACTORS = {
  diet: {
    vegan: 2.7,        // kg CO2e per day
    vegetarian: 4.1,   // kg CO2e per day
    flexitarian: 6.0,  // kg CO2e per day
    'meat-heavy': 8.8  // kg CO2e per day
  },
  transport: {
    car: 0.17,         // kg CO2e per km
    transit: 0.035     // kg CO2e per km
  },
  energy: {
    'coal-gas': 8.2,     // kg CO2e per day (fossil heavy)
    'grid-average': 5.0, // kg CO2e per day (national average)
    'renewable': 1.5     // kg CO2e per day (clean energy base)
  }
};

// --- Educational Descriptions for Contributor Sectors ---
const SECTOR_DESCRIPTIONS = {
  transport: {
    title: "Transportation (Avg. ~30%)",
    desc: "Passenger cars, flights, and freight shipping are major drivers of emissions. Burning one liter of petrol releases about 2.3 kg of CO₂. Shifting to walking, cycling, or public transport directly mitigates this.",
    color: "#06b6d4"
  },
  diet: {
    title: "Diet & Agriculture (Avg. ~25%)",
    desc: "Food emissions come from land clearing, livestock methane (beef/lamb have the highest impact), transport, and refrigeration. Eating plant-based meals even once a week can reduce food emissions by over 15%.",
    color: "#f43f5e"
  },
  energy: {
    title: "Home Utilities & Heating (Avg. ~35%)",
    desc: "Powering electronics, lighting, and HVAC systems using coal or gas grids emits significant greenhouse gases. Turning thermostats down by 1°C and switching to green electricity tariffs are effective steps.",
    color: "#f59e0b"
  },
  goods: {
    title: "Consumer Goods & Waste (Avg. ~10%)",
    desc: "Every manufactured product carries 'embodied carbon' from raw material extraction, factory processes, and global transport. Minimizing single-use plastics and buying second-hand clothing helps lower this hidden footprint.",
    color: "#8b5cf6"
  }
};

// --- Global variables for Chart instances ---
let contributorsChart = null;
let savingsChart = null;

// --- Initialize App on DOM Load ---
document.addEventListener('DOMContentLoaded', () => {
  initContributorsChart();
  initCalculatorListeners();
  initActionsListeners();
  initContributorCardClicks();
  
  // Initial runs to populate UI
  calculateEstimator();
  calculateSavings();
});

// ==========================================
// 1. MAJOR CONTRIBUTORS SECTION
// ==========================================
function initContributorsChart() {
  const ctx = document.getElementById('emissionContributorsChart');
  if (!ctx) return;

  // Custom Chart.js defaults for sleek styling
  Chart.defaults.color = '#9ca3af';
  Chart.defaults.font.family = 'Inter';

  contributorsChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Home Energy', 'Transportation', 'Diet & Food', 'Goods & Materials'],
      datasets: [{
        data: [35, 30, 25, 10],
        backgroundColor: [
          '#f59e0b', // Home Energy (Yellow)
          '#06b6d4', // Transportation (Cyan)
          '#f43f5e', // Diet & Food (Rose)
          '#8b5cf6'  // Goods & Materials (Purple)
        ],
        borderWidth: 2,
        borderColor: '#111827',
        hoverOffset: 15
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            padding: 20,
            boxWidth: 12,
            font: {
              size: 12,
              weight: '500'
            }
          }
        }
      },
      cutout: '70%',
      onClick: (event, activeElements) => {
        if (activeElements.length > 0) {
          const index = activeElements[0].index;
          const label = contributorsChart.data.labels[index];
          displaySectorDetail(label);
        }
      }
    }
  });
}

function displaySectorDetail(label) {
  let key = 'transport';
  if (label.includes('Energy')) key = 'energy';
  else if (label.includes('Diet')) key = 'diet';
  else if (label.includes('Goods')) key = 'goods';

  const detailTitle = document.getElementById('detailTitle');
  const detailDesc = document.getElementById('detailDesc');
  const data = SECTOR_DESCRIPTIONS[key];

  if (detailTitle && detailDesc && data) {
    detailTitle.innerHTML = `<span style="color: ${data.color}"><i class="fa-solid fa-circle"></i></span> ${data.title}`;
    detailDesc.innerText = data.desc;

    // Highlight corresponding card in the list
    document.querySelectorAll('.contributor-item-card').forEach(card => {
      card.classList.toggle('active', card.dataset.category === key);
    });
  }
}

function initContributorCardClicks() {
  document.querySelectorAll('.contributor-item-card').forEach(card => {
    card.addEventListener('click', () => {
      const category = card.dataset.category;
      let label = 'Transportation';
      if (category === 'energy') label = 'Home Energy';
      else if (category === 'diet') label = 'Diet & Food';
      else if (category === 'goods') label = 'Goods & Materials';

      // Update detail display
      displaySectorDetail(label);

      // Programmatically hover/highlight the sector in chart
      if (contributorsChart) {
        const index = contributorsChart.data.labels.indexOf(label);
        contributorsChart.setActiveElements([{ datasetIndex: 0, index }]);
        contributorsChart.update();
      }
    });
  });
}

// ==========================================
// 2. QUICK CARBON ESTIMATOR
// ==========================================
function initCalculatorListeners() {
  // Range sliders live values update
  const sliders = ['calc-car', 'calc-transit'];
  sliders.forEach(id => {
    const slider = document.getElementById(id);
    const valueSpan = document.getElementById(`val-${id}`);
    
    if (slider && valueSpan) {
      slider.addEventListener('input', (e) => {
        valueSpan.innerText = e.target.value;
        calculateEstimator();
      });
    }
  });

  // Radios and dropdown changes
  const calcForm = document.getElementById('quickCalcForm');
  if (calcForm) {
    calcForm.addEventListener('change', calculateEstimator);
  }
}

function calculateEstimator() {
  // Get inputs
  const dietVal = document.querySelector('input[name="calc-diet"]:checked')?.value || 'flexitarian';
  const carKm = parseFloat(document.getElementById('calc-car')?.value) || 0;
  const transitKm = parseFloat(document.getElementById('calc-transit')?.value) || 0;
  const energyVal = document.getElementById('calc-energy')?.value || 'grid-average';

  // Math conversions
  const dietEmissions = CALC_FACTORS.diet[dietVal];
  const carEmissions = (carKm * CALC_FACTORS.transport.car) / 7; // convert weekly km to daily emissions
  const transitEmissions = (transitKm * CALC_FACTORS.transport.transit) / 7; // convert weekly km to daily emissions
  const energyEmissions = CALC_FACTORS.energy[energyVal];

  const totalDaily = dietEmissions + carEmissions + transitEmissions + energyEmissions;

  // Render results
  const resultVal = document.getElementById('calcResultVal');
  if (resultVal) {
    resultVal.innerText = totalDaily.toFixed(1);
  }

  // Calculate comparison to target (5.5 kg CO2e / day)
  const targetVal = 5.5;
  const percentOfTarget = Math.round((totalDaily / targetVal) * 100);
  
  const targetLabel = document.getElementById('targetCompareLabel');
  const fillBar = document.getElementById('calcComparisonFill');

  if (targetLabel && fillBar) {
    targetLabel.innerText = `${percentOfTarget}% of Sustainable Target`;
    
    // Scale visual bar representation (max out visually at 100% for bar container size)
    let fillWidth = Math.min(100, (totalDaily / (targetVal * 2)) * 100); // 100% width on bar = 2x target level
    fillBar.style.width = `${fillWidth}%`;
    
    // Color code based on target limit
    if (totalDaily > targetVal) {
      fillBar.style.background = 'linear-gradient(135deg, #f97316, #f43f5e)'; // Red/Orange warning
    } else {
      fillBar.style.background = 'linear-gradient(135deg, #10b981, #06b6d4)'; // Green sustainable
    }
  }

  // Visual Equivalents:
  // 1 phone charge is roughly 0.0083 kg CO2
  // 1 mature tree absorbs ~0.06 kg CO2 per day (22kg/year)
  const equivPhones = document.getElementById('equivPhones');
  const equivTrees = document.getElementById('equivTrees');

  if (equivPhones) {
    equivPhones.innerText = Math.round(totalDaily / 0.0083).toLocaleString();
  }
  if (equivTrees) {
    equivTrees.innerText = (totalDaily / 0.06).toFixed(1);
  }
}

// ==========================================
// 3. SIMPLE EVERYDAY ACTIONS
// ==========================================
function initActionsListeners() {
  const checkboxes = document.querySelectorAll('.action-cb');
  checkboxes.forEach(cb => {
    cb.addEventListener('change', calculateSavings);
  });

  // Render initial empty savings chart
  initSavingsChart();
}

function calculateSavings() {
  const checkboxes = document.querySelectorAll('.action-cb:checked');
  let totalSavings = 0;
  
  const activeActions = [];
  const savingsValues = [];

  checkboxes.forEach(cb => {
    const value = parseFloat(cb.dataset.savings);
    const label = cb.dataset.label;
    totalSavings += value;
    
    activeActions.push(cb.closest('.action-check-card').querySelector('h4').innerText);
    savingsValues.push(value);
  });

  // Render daily savings
  const totalSavingsText = document.getElementById('totalSavingsVal');
  if (totalSavingsText) {
    totalSavingsText.innerText = totalSavings.toFixed(1);
  }

  // Render annual calculations
  const annualSavings = totalSavings * 365;
  const yearlySavingsText = document.getElementById('yearlySavingsVal');
  if (yearlySavingsText) {
    yearlySavingsText.innerText = `${Math.round(annualSavings).toLocaleString()} kg CO₂e`;
  }

  // 1 mature tree absorbs ~22kg CO2 per year
  const treesEquivVal = Math.round(annualSavings / 22);
  const annualTreesText = document.getElementById('annualTreesVal');
  if (annualTreesText) {
    annualTreesText.innerText = treesEquivVal;
  }

  // Update Chart
  updateSavingsChart(activeActions, savingsValues);
}

function initSavingsChart() {
  const ctx = document.getElementById('savingsImpactChart');
  if (!ctx) return;

  savingsChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['No actions chosen'],
      datasets: [{
        label: 'Emissions Saved (kg CO₂e)',
        data: [0],
        backgroundColor: 'rgba(16, 185, 129, 0.4)',
        borderColor: '#10b981',
        borderWidth: 1.5,
        borderRadius: 4
      }]
    },
    options: {
      indexAxis: 'y', // Horizontal bar chart
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          beginAtZero: true,
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          title: {
            display: true,
            text: 'kg CO₂e Saved'
          }
        },
        y: {
          grid: { display: false }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

function updateSavingsChart(labels, data) {
  if (!savingsChart) return;

  if (labels.length === 0) {
    savingsChart.data.labels = ['No actions chosen'];
    savingsChart.data.datasets[0].data = [0];
  } else {
    // Trim labels for chart presentation
    const trimmedLabels = labels.map(label => {
      return label.length > 25 ? label.substring(0, 22) + '...' : label;
    });
    savingsChart.data.labels = trimmedLabels;
    savingsChart.data.datasets[0].data = data;
  }

  savingsChart.update();
}
