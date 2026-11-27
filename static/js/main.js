document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("predict-form");
  const button = document.getElementById("submit-btn");

  const resetSubmitButton = () => {
    if (!button) return;
    button.disabled = false;
    if (button.dataset.defaultLabel) {
      button.textContent = button.dataset.defaultLabel;
    }
  };

  if (button && !button.dataset.defaultLabel) {
    button.dataset.defaultLabel = button.textContent.trim();
  }

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) resetSubmitButton();
  });

  if (form && button) {
    form.addEventListener("submit", (event) => {
      if (!form.checkValidity()) {
        event.preventDefault();
        form.reportValidity();
        resetSubmitButton();
        return;
      }
      button.disabled = true;
      button.textContent = "Predicting...";
    });
  }

  // Sample presets for faster demos and testing
  const presets = {
    low: {
      age: "38", sex: "0", cp: "2", trestbps: "118", chol: "185",
      fbs: "0", restecg: "0", thalach: "172", exang: "0",
      oldpeak: "0.0", slope: "0", ca: "0", thal: "2",
    },
    high: {
      age: "63", sex: "1", cp: "3", trestbps: "155", chol: "285",
      fbs: "1", restecg: "1", thalach: "118", exang: "1",
      oldpeak: "2.6", slope: "1", ca: "2", thal: "3",
    },
  };

  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!form) return;
      const values = presets[btn.dataset.preset];
      if (!values) return;
      Object.entries(values).forEach(([name, val]) => {
        const el = form.elements.namedItem(name);
        if (el) el.value = val;
      });
    });
  });

  const clearBtn = document.getElementById("clear-inputs-btn");
  if (clearBtn && form) {
    clearBtn.addEventListener("click", () => {
      Array.from(form.elements).forEach((el) => {
        if (el.name) el.value = "";
      });
      resetSubmitButton();
    });
  }

  // Hero BPM pace switcher
  const cardioStage = document.querySelector(".cardio-stage");
  const bpmReadout = document.getElementById("hero-bpm-readout");
  const bpmChips = Array.from(document.querySelectorAll(".bpm-chip"));

  if (cardioStage && bpmChips.length) {
    bpmChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        const bpm = Number(chip.dataset.bpm) || 68;
        const secondsPerBeat = Math.max(0.35, Math.min(1.4, 60 / bpm));
        const ecgDuration = Math.max(0.95, Math.min(3.2, secondsPerBeat * 2.5));

        cardioStage.style.setProperty("--beat-duration", `${secondsPerBeat.toFixed(2)}s`);
        cardioStage.style.setProperty("--ecg-duration", `${ecgDuration.toFixed(2)}s`);
        if (bpmReadout) bpmReadout.textContent = `${bpm} BPM`;

        bpmChips.forEach((btn) => btn.classList.toggle("is-active", btn === chip));
      });
    });
  }

  // Result page heart rate comparison toggle
  const resultCard = document.querySelector(".result-cardio");
  const togglePaceBtn = document.getElementById("toggle-result-pace");
  const resultBpmLabel = document.getElementById("result-bpm-label");

  if (resultCard && togglePaceBtn && resultBpmLabel) {
    const patientHr = Number(resultCard.dataset.hr) || 72;
    const patientBeat = resultCard.dataset.beatSec || "0.83";
    const patientEcg = resultCard.dataset.ecgSec || "2.08";
    let comparingRest = false;

    togglePaceBtn.addEventListener("click", () => {
      comparingRest = !comparingRest;
      togglePaceBtn.setAttribute("aria-pressed", String(comparingRest));

      if (comparingRest) {
        const restBeat = (60 / 72).toFixed(2);
        const restEcg = (Number(restBeat) * 2.5).toFixed(2);
        resultCard.style.setProperty("--beat-duration", `${restBeat}s`);
        resultCard.style.setProperty("--ecg-duration", `${restEcg}s`);
        resultBpmLabel.textContent = "72 BPM";
        togglePaceBtn.textContent = `Back to ${patientHr} BPM`;
      } else {
        resultCard.style.setProperty("--beat-duration", `${patientBeat}s`);
        resultCard.style.setProperty("--ecg-duration", `${patientEcg}s`);
        resultBpmLabel.textContent = `${patientHr} BPM`;
        togglePaceBtn.textContent = "Compare 72 BPM";
      }
    });
  }

  // What-if risk simulator on result.html
  const whatifForm = document.getElementById("whatif-form");
  if (whatifForm) {
    const scoreEl = document.getElementById("whatif-score");
    const deltaEl = document.getElementById("whatif-delta");
    const badgeEl = document.getElementById("whatif-badge");
    const errorEl = document.getElementById("whatif-error");
    const resetBtn = document.getElementById("whatif-reset");
    const simInputs = Array.from(whatifForm.querySelectorAll("[data-sim-field]"));
    const baseScoreText = document.getElementById("whatif-base-score")?.textContent || "0";
    const basePercent = Number(baseScoreText.replace("%", "")) || 0;

    const initialValues = {};
    whatifForm.querySelectorAll('input[type="hidden"]').forEach((hidden) => {
      initialValues[hidden.name] = Number(hidden.value);
    });

    const syncHiddenInputs = () => {
      simInputs.forEach((inp) => {
        const hidden = whatifForm.querySelector(
          `input[type="hidden"][name="${inp.dataset.simField}"]`
        );
        if (hidden) hidden.value = inp.value;
      });
    };

    const showError = (msg) => {
      if (!errorEl) return;
      errorEl.textContent = msg;
      errorEl.hidden = false;
    };

    const clearError = () => {
      if (!errorEl) return;
      errorEl.textContent = "";
      errorEl.hidden = true;
    };

    const runSimulation = async () => {
      clearError();
      syncHiddenInputs();

      const payload = {};
      whatifForm.querySelectorAll('input[type="hidden"]').forEach((hidden) => {
        const num = Number(hidden.value);
        payload[hidden.name] = Number.isFinite(num) && hidden.value.trim() !== "" ? num : hidden.value;
      });

      try {
        const res = await fetch("/api/predict?log=0", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          const firstFieldError = data.errors ? Object.values(data.errors)[0] : null;
          showError(firstFieldError || data.error || "Please check the simulated values.");
          return;
        }

        const simPct = +(Number(data.model_probability_score) * 100).toFixed(1);
        const diff = +(simPct - basePercent).toFixed(1);
        const sign = diff > 0 ? "+" : "";

        if (scoreEl) scoreEl.textContent = `${simPct}%`;
        if (deltaEl) deltaEl.textContent = `(${sign}${diff} pts vs original)`;
        if (badgeEl) {
          const riskSlug = String(data.risk_level || "").toLowerCase();
          badgeEl.textContent = data.risk_level;
          badgeEl.className = `risk-badge small risk-${riskSlug}-bg`;
        }
      } catch (_err) {
        showError("Could not reach /api/predict. Check that the server is running.");
      }
    };

    whatifForm.addEventListener("submit", (event) => {
      event.preventDefault();
      runSimulation();
    });

    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        simInputs.forEach((inp) => {
          const orig = initialValues[inp.dataset.simField];
          if (orig !== undefined) inp.value = orig;
        });
        runSimulation();
      });
    }
  }

  // Batch CSV sample template & results export
  const downloadSampleBtn = document.getElementById("download-sample-csv");
  if (downloadSampleBtn) {
    downloadSampleBtn.addEventListener("click", () => {
      const sampleCsv = [
        "age,sex,cp,trestbps,chol,fbs,restecg,thalach,exang,oldpeak,slope,ca,thal",
        "38,0,2,118,185,0,0,172,0,0.0,0,0,2",
        "63,1,3,155,285,1,1,118,1,2.6,1,2,3",
      ].join("\n");

      const blob = new Blob([sampleCsv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "sample-patients.csv";
      link.click();
      URL.revokeObjectURL(url);
    });
  }

  const exportBatchBtn = document.getElementById("export-batch-csv");
  const batchTable = document.getElementById("batch-results-table");
  if (exportBatchBtn && batchTable) {
    exportBatchBtn.addEventListener("click", () => {
      let features = [];
      try {
        features = JSON.parse(batchTable.dataset.features || "[]");
      } catch (_err) {
        features = [];
      }

      const headers = [...features, "risk_level", "probability_percent"];
      const escapeCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const lines = [headers.map(escapeCsv).join(",")];

      batchTable.querySelectorAll('tbody tr[data-valid="1"]').forEach((tr) => {
        let rowVals = [];
        try {
          rowVals = JSON.parse(tr.dataset.values || "[]");
        } catch (_err) {
          rowVals = [];
        }
        lines.push([...rowVals, tr.dataset.risk || "", tr.dataset.percent || ""].map(escapeCsv).join(","));
      });

      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "batch-predictions.csv";
      link.click();
      URL.revokeObjectURL(url);
    });
  }

  // History risk + source filtering, input drawer, CSV export & two-step clear
  const historyItems = Array.from(document.querySelectorAll(".history li[data-risk]"));
  const riskFilterButtons = Array.from(document.querySelectorAll("[data-risk-filter]"));
  const sourceFilterButtons = Array.from(document.querySelectorAll("[data-source-filter]"));

  if (historyItems.length) {
    let activeRisk = "ALL";
    let activeSource = "ALL";

    const applyHistoryFilters = () => {
      historyItems.forEach((li) => {
        const riskMatch = activeRisk === "ALL" || li.dataset.risk === activeRisk;
        const sourceMatch = activeSource === "ALL" || li.dataset.source === activeSource;
        li.style.display = riskMatch && sourceMatch ? "" : "none";
      });
    };

    riskFilterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeRisk = btn.dataset.riskFilter;
        riskFilterButtons.forEach((b) => b.classList.toggle("active", b === btn));
        applyHistoryFilters();
      });
    });

    sourceFilterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSource = btn.dataset.sourceFilter;
        sourceFilterButtons.forEach((b) => b.classList.toggle("active", b === btn));
        applyHistoryFilters();
      });
    });

    historyItems.forEach((li) => {
      const toggleBtn = li.querySelector(".history-toggle");
      const panel = li.querySelector(".history-inputs");
      if (!toggleBtn || !panel) return;

      toggleBtn.addEventListener("click", () => {
        const isOpen = !panel.hidden;
        panel.hidden = isOpen;
        toggleBtn.setAttribute("aria-expanded", String(!isOpen));
        toggleBtn.textContent = isOpen ? "Inputs" : "Hide inputs";
      });
    });
  }

  const exportCsvBtn = document.getElementById("export-csv-btn");
  if (exportCsvBtn && historyItems.length) {
    exportCsvBtn.addEventListener("click", () => {
      const headers = ["Risk", "Probability (%)", "Summary", "Timestamp (UTC)", "Source"];
      const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
      const lines = [headers.map(escapeCsv).join(",")];

      historyItems.forEach((li) => {
        if (li.style.display === "none") return;
        lines.push([
          li.dataset.risk || "",
          li.dataset.percent || "",
          li.dataset.summary || "",
          li.dataset.created || "",
          li.dataset.source || "",
        ].map(escapeCsv).join(","));
      });

      const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "prediction-history.csv";
      link.click();
      URL.revokeObjectURL(url);
    });
  }

  const askClearBtn = document.getElementById("ask-clear-history");
  const confirmClearBox = document.getElementById("confirm-clear-box");
  const cancelClearBtn = document.getElementById("cancel-clear-history");
  if (askClearBtn && confirmClearBox) {
    askClearBtn.addEventListener("click", () => {
      confirmClearBox.hidden = false;
      askClearBtn.hidden = true;
    });
  }
  if (cancelClearBtn && confirmClearBox && askClearBtn) {
    cancelClearBtn.addEventListener("click", () => {
      confirmClearBox.hidden = true;
      askClearBtn.hidden = false;
    });
  }
});


// ---- Global CVD mortality estimate ticker ----
  const cvdCounterEl = document.getElementById("cvd-death-counter");
  const cvdLabelEl = document.getElementById("cvd-counter-label");
  const cvdModeBtns = Array.from(document.querySelectorAll("[data-cvd-mode]"));

  if (cvdCounterEl && cvdLabelEl) {
    // WHO benchmark: ~17,900,000 deaths/year -> ~0.5676 deaths/second
    const DEATHS_PER_SECOND = 17900000 / (365.25 * 24 * 3600);
    const sessionStartMs = Date.now();
    let mode = "session";

    const updateCvdCounter = () => {
      const now = new Date();
      let elapsedSeconds = 0;

      if (mode === "today") {
        const utcMidnightMs = Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate()
        );
        elapsedSeconds = Math.max(0, (now.getTime() - utcMidnightMs) / 1000);
        cvdLabelEl.textContent = "estimated global CVD deaths today (UTC)";
      } else {
        elapsedSeconds = Math.max(0, (now.getTime() - sessionStartMs) / 1000);
        cvdLabelEl.textContent = "estimated global CVD deaths since you opened this page";
      }

      const estimated = Math.floor(elapsedSeconds * DEATHS_PER_SECOND);
      cvdCounterEl.textContent = estimated.toLocaleString("en-IN");
    };

    cvdModeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.cvdMode;
        cvdModeBtns.forEach((b) => b.classList.toggle("active", b === btn));
        updateCvdCounter();
      });
    });

    updateCvdCounter();
    setInterval(updateCvdCounter, 250);
  }



  (function () {
  const toggleBtn = document.getElementById("theme-toggle");
  if (!toggleBtn) return;

  function applyTheme(theme) {
    const nextTheme = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", nextTheme);
    try {
      localStorage.setItem("hc-theme", nextTheme);
    } catch (e) {}

    const isDark = nextTheme === "dark";
    toggleBtn.setAttribute("aria-pressed", String(isDark));
    toggleBtn.textContent = isDark ? "Light mode" : "Dark mode";
  }

  const currentTheme =
    document.documentElement.getAttribute("data-theme") || "light";
  applyTheme(currentTheme);

  toggleBtn.addEventListener("click", function () {
    const active = document.documentElement.getAttribute("data-theme");
    applyTheme(active === "dark" ? "light" : "dark");
  });
})();