// --- CONFIGURATION ---
const USE_BACKEND = false; // Toggle to true when your Route B backend server is ready!
const BACKEND_URL = 'https://api.yourlabplatform.com/run-simulation';

// Local Simulation Constants (Used only if USE_BACKEND = false)
const R_GAS = 8.314;
const E_A = 51500;       
const BASE_A = 9.5e7;    
const C_PEROXIDE_STOCK = 0.1; 
const C_IODIDE_STOCK = 0.1;
const C_THIO_STOCK = 0.005; 

// --- STATE MANAGEMENT ---
let timerInterval = null;
let trialCount = 0;

// --- DOM INTERACTION ELEMENT MAP ---
const ui = {
    v_peroxide: document.getElementById('v_peroxide'),
    v_iodide: document.getElementById('v_iodide'),
    v_thio: document.getElementById('v_thio'),
    temp: document.getElementById('temp'),
    mixBtn: document.getElementById('mix_btn'),
    resetBtn: document.getElementById('reset_btn'),
    liquid: document.getElementById('liquid_mesh'),
    stopwatch: document.getElementById('stopwatch'),
    log: document.getElementById('log'),
    tableBody: document.getElementById('table_body')
};

// Sync slider handles with screen text labels
['v_peroxide', 'v_iodide', 'v_thio', 'temp'].forEach(id => {
    const input = document.getElementById(id);
    const display = document.getElementById(`${id}_val`);
    input.addEventListener('input', () => {
        display.innerText = input.value + (id === 'temp' ? ' °C' : ' mL');
    });
});

// --- HELPER MATH FUNCTIONS ---
function randomNormal(mean, stdDev) {
    let u = 0, v = 0;
    while(u === 0) u = Math.random(); 
    while(v === 0) v = Math.random();
    let num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    return num * stdDev + mean;
}

// Local Math Fallback Engine
function runLocalKineticsEngine(v_perox, v_iod, v_thio, tempC) {
    const TOTAL_VOLUME = 150; 
    const c_peroxide = (C_PEROXIDE_STOCK * v_perox) / TOTAL_VOLUME;
    const c_iodide = (C_IODIDE_STOCK * v_iod) / TOTAL_VOLUME;
    const c_thio = (C_THIO_STOCK * v_thio) / TOTAL_VOLUME;

    const k = BASE_A * Math.exp(-E_A / (R_GAS * (tempC + 273.15)));
    const reaction_rate = k * c_peroxide * c_iodide;

    let idealTime = c_thio / (2 * reaction_rate);
    let experimentalTime = randomNormal(idealTime, idealTime * 0.025);
    return experimentalTime < 0.2 ? 0.2 : experimentalTime;
}

// --- MAIN CONTROLLER LOGIC ---
ui.mixBtn.addEventListener('click', async () => {
    // Lock UI during chemical processing
    ui.mixBtn.disabled = true;
    [ui.v_peroxide, ui.v_iodide, ui.v_thio, ui.temp].forEach(el => el.disabled = true);
    
    const inputData = {
        v_peroxide: parseFloat(ui.v_peroxide.value),
        v_iodide: parseFloat(ui.v_iodide.value),
        v_thio: parseFloat(ui.v_thio.value),
        temp: parseFloat(ui.temp.value)
    };

    let targetTimeSeconds = 0;
    ui.log.innerText = "Processing mixture components...";

    // --- ROUTE B INTERACTION LAYER ---
    if (USE_BACKEND) {
        try {
            // Post data safely to your server database environment
            const response = await fetch(BACKEND_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(inputData)
            });
            const data = await response.json();
            targetTimeSeconds = data.calculatedTime; 
        } catch (error) {
            ui.log.innerText = "Server communication error. Falling back to sandbox loop.";
            targetTimeSeconds = runLocalKineticsEngine(inputData.v_peroxide, inputData.v_iodide, inputData.v_thio, inputData.temp);
        }
    } else {
        // Run completely on local fallback sandbox
        targetTimeSeconds = runLocalKineticsEngine(inputData.v_peroxide, inputData.v_iodide, inputData.v_thio, inputData.temp);
    }

    // --- ANIMATION STEP TIMELINE ---
    let startTime = performance.now();
    ui.log.innerText = "Solutions mixed. Watching beaker carefully...";

    timerInterval = setInterval(() => {
        let elapsed = (performance.now() - startTime) / 1000;
        
        if (elapsed >= targetTimeSeconds) {
            clearInterval(timerInterval);
            ui.stopwatch.innerText = targetTimeSeconds.toFixed(2) + 's';
            ui.liquid.classList.add('reacted');
            ui.log.innerText = `Reaction complete! Precipitate color shift hit at ${targetTimeSeconds.toFixed(2)}s.`;
            
            // Log results instantly into the student's notebook interface
            logToVirtualNotebook(inputData, targetTimeSeconds);
        } else {
            ui.stopwatch.innerText = elapsed.toFixed(2) + 's';
        }
    }, 30);
});

// Appends data directly onto UI Table
function logToVirtualNotebook(data, timeFinished) {
    trialCount++;
    const row = document.createElement('tr');
    row.innerHTML = `
        <td><b>${trialCount}</b></td>
        <td>${data.v_peroxide}</td>
        <td>${data.v_iodide}</td>
        <td>${data.temp} °C</td>
        <td>${timeFinished.toFixed(2)}s</td>
    `;
    ui.tableBody.appendChild(row);
}

// Reset UI state handler
ui.resetBtn.addEventListener('click', () => {
    clearInterval(timerInterval);
    ui.stopwatch.innerText = '0.00s';
    ui.liquid.classList.remove('reacted');
    ui.mixBtn.disabled = false;
    [ui.v_peroxide, ui.v_iodide, ui.v_thio, ui.temp].forEach(el => el.disabled = false);
    ui.log.innerText = "Lab reset. Adjust elements and mix.";
});
