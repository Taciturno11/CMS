const state = {
  screens: [],
  registeredAgent: null,
};

const els = {
  cmsUrl: document.querySelector("#cmsUrl"),
  deviceId: document.querySelector("#deviceId"),
  enrollmentCode: document.querySelector("#enrollmentCode"),
  agentSummary: document.querySelector("#agentSummary"),
  screensList: document.querySelector("#screensList"),
  emptyScreens: document.querySelector("#emptyScreens"),
  requestOutput: document.querySelector("#requestOutput"),
  responseOutput: document.querySelector("#responseOutput"),
};

function generateDeviceId() {
  return crypto.randomUUID();
}

function generateEnrollmentCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const part = () => Array.from({ length: 4 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  return `SIM-${part()}`;
}

function getCmsUrl() {
  return els.cmsUrl.value.trim().replace(/\/$/, "");
}

function resetAgentData() {
  els.deviceId.value = generateDeviceId();
  els.enrollmentCode.value = generateEnrollmentCode();
  renderAgentSummary();
}

function createDefaultScreens() {
  state.screens = [];
  renderScreens();
}

function addScreen() {
  const index = state.screens.length;
  state.screens.push({
    output: `HDMI-${index + 1}`,
    resolution: "1920x1080",
    x: index * 1920,
    y: 0,
  });
  renderScreens();
}

function removeScreen(index) {
  state.screens.splice(index, 1);
  renderScreens();
}

function updateScreen(index, key, value) {
  state.screens[index] = {
    ...state.screens[index],
    [key]: key === "x" || key === "y" ? Number(value) : value,
  };
}

function renderScreens() {
  els.emptyScreens.classList.toggle("hidden", state.screens.length > 0);

  els.screensList.innerHTML = state.screens
    .map(
      (screen, index) => `
        <div class="screen-row">
          <label>
            Salida
            <input value="${screen.output}" data-index="${index}" data-key="output" />
          </label>
          <label>
            Resolucion
            <select data-index="${index}" data-key="resolution">
              <option value="1920x1080" ${screen.resolution === "1920x1080" ? "selected" : ""}>1920x1080</option>
              <option value="1280x720" ${screen.resolution === "1280x720" ? "selected" : ""}>1280x720</option>
              <option value="3840x2160" ${screen.resolution === "3840x2160" ? "selected" : ""}>3840x2160</option>
            </select>
          </label>
          <label>
            X
            <input type="number" value="${screen.x}" data-index="${index}" data-key="x" />
          </label>
          <label>
            Y
            <input type="number" value="${screen.y}" data-index="${index}" data-key="y" />
          </label>
          <button class="btn danger" data-remove="${index}">Quitar</button>
        </div>
      `,
    )
    .join("");

  els.screensList.querySelectorAll("[data-key]").forEach((input) => {
    input.addEventListener("input", (event) => {
      const target = event.currentTarget;
      updateScreen(Number(target.dataset.index), target.dataset.key, target.value);
    });
  });

  els.screensList.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", (event) => {
      removeScreen(Number(event.currentTarget.dataset.remove));
    });
  });
}

function renderAgentSummary() {
  if (!state.registeredAgent) {
    els.agentSummary.textContent = "Todavia no registraste ningun agente.";
    return;
  }

  els.agentSummary.textContent = `${state.registeredAgent.enrollment_code} / ${state.registeredAgent.device_id}`;
}

async function request(path, options = {}) {
  const method = options.method || "GET";
  const requestBody = options.body ? JSON.parse(options.body) : null;
  els.requestOutput.textContent = JSON.stringify(
    {
      method,
      url: `${getCmsUrl()}${path}`,
      body: requestBody,
    },
    null,
    2,
  );

  try {
    const response = await fetch(`${getCmsUrl()}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const text = await response.text();
    const payload = text ? JSON.parse(text) : null;
    els.responseOutput.textContent = JSON.stringify({ status: response.status, body: payload }, null, 2);
    return { ok: response.ok, payload };
  } catch (error) {
    const payload = { message: error instanceof Error ? error.message : String(error) };
    els.responseOutput.textContent = JSON.stringify({ status: "NETWORK_ERROR", body: payload }, null, 2);
    return { ok: false, payload };
  }
}

async function checkCms() {
  try {
    await request("/api/devices");
  } catch (error) {
    els.responseOutput.textContent = JSON.stringify({ message: error instanceof Error ? error.message : String(error) }, null, 2);
  }
}

async function registerAgent() {
  const result = await request("/device/register", {
    method: "POST",
    body: JSON.stringify({
      device: {
        device_id: els.deviceId.value.trim(),
        enrollment_code: els.enrollmentCode.value.trim(),
      },
    }),
  });
  if (result.ok) {
    state.registeredAgent = {
      device_id: els.deviceId.value.trim(),
      enrollment_code: els.enrollmentCode.value.trim(),
    };
  }
  renderAgentSummary();
}

async function activateAgent() {
  await request("/api/devices/activate", {
    method: "POST",
    body: JSON.stringify({
      enrollment_code: els.enrollmentCode.value.trim(),
      client_id: "cliente-brasa-norte",
      location_id: "sede-miraflores",
      business_model: "menu_digital",
      mode: "individual",
      name: "Agente simulado",
    }),
  });
}

async function sendScreens() {
  await request("/device/capabilities", {
    method: "POST",
    body: JSON.stringify({
      device_id: els.deviceId.value.trim(),
      screens: state.screens,
    }),
  });
}

async function getConfig() {
  await request(`/device/config?device_id=${encodeURIComponent(els.deviceId.value.trim())}`);
}

document.querySelector("#openAgentFormBtn").addEventListener("click", () => {
  document.querySelector("#agentForm").classList.toggle("hidden");
});
document.querySelector("#generateBtn").addEventListener("click", resetAgentData);
els.deviceId.addEventListener("input", renderAgentSummary);
els.enrollmentCode.addEventListener("input", renderAgentSummary);
document.querySelector("#addScreenBtn").addEventListener("click", addScreen);
document.querySelector("#registerBtn").addEventListener("click", () => void registerAgent());
document.querySelector("#activateBtn").addEventListener("click", () => void activateAgent());
document.querySelector("#sendScreensBtn").addEventListener("click", () => void sendScreens());
document.querySelector("#getConfigBtn").addEventListener("click", () => void getConfig());
document.querySelector("#clearBtn").addEventListener("click", () => {
  els.requestOutput.textContent = "Sin request todavia.";
  els.responseOutput.textContent = "Sin response todavia.";
});

resetAgentData();
createDefaultScreens();
void checkCms();
