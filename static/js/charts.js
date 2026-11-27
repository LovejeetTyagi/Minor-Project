(function () {
  const el = document.getElementById("chart-data");
  if (!el || typeof Chart === "undefined") return;

  let data;
  try {
    data = JSON.parse(el.textContent);
  } catch (_err) {
    return;
  }

  const css = getComputedStyle(document.documentElement);
  const textColor = css.getPropertyValue("--text").trim() || "#222";
  const borderColor = css.getPropertyValue("--border").trim() || "#ddd";
  const brandColor = css.getPropertyValue("--brand").trim() || "#d6336c";

  Chart.defaults.color = textColor;
  Chart.defaults.borderColor = borderColor;
  Chart.defaults.font.family = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

  const palette = [brandColor, "#4263eb", "#2b8a3e", "#d97706"];
  const common = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { boxWidth: 12, padding: 14 } },
    },
  };

  if (data.page === "models" && data.metrics && Array.isArray(data.metrics.models)) {
    const models = data.metrics.models;
    const metricsCanvas = document.getElementById("metricsChart");
    if (metricsCanvas) {
      new Chart(metricsCanvas, {
        type: "bar",
        data: {
          labels: ["Accuracy", "Precision", "Recall", "F1", "ROC-AUC"],
          datasets: models.map((m, i) => ({
            label: m.name,
            backgroundColor: palette[i % palette.length],
            borderRadius: 5,
            data: [m.accuracy, m.precision, m.recall, m.f1, m.roc_auc].map(
              (v) => +(Number(v) * 100).toFixed(1)
            ),
          })),
        },
        options: {
          ...common,
          scales: {
            y: {
              min: 50,
              max: 100,
              title: { display: true, text: "Score (%)" },
              ticks: { callback: (val) => `${val}%` },
            },
          },
          plugins: {
            ...common.plugins,
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y}%`,
              },
            },
          },
        },
      });
    }

    const rocCanvas = document.getElementById("rocChart");
    if (rocCanvas) {
      const rocSets = models
        .filter((m) => m.roc && Array.isArray(m.roc.fpr) && Array.isArray(m.roc.tpr))
        .map((m, i) => ({
          label: `${m.name} (AUC ${Number(m.roc_auc).toFixed(2)})`,
          data: m.roc.fpr.map((x, k) => ({ x, y: m.roc.tpr[k] })),
          borderColor: palette[i % palette.length],
          backgroundColor: palette[i % palette.length],
          pointRadius: 0,
          borderWidth: 2.2,
          tension: 0.1,
        }));

      rocSets.push({
        label: "Random baseline",
        data: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
        borderColor: textColor,
        borderDash: [6, 5],
        pointRadius: 0,
        borderWidth: 1,
      });

      new Chart(rocCanvas, {
        type: "line",
        data: { datasets: rocSets },
        options: {
          ...common,
          scales: {
            x: {
              type: "linear",
              min: 0,
              max: 1,
              title: { display: true, text: "False positive rate" },
            },
            y: {
              type: "linear",
              min: 0,
              max: 1,
              title: { display: true, text: "True positive rate" },
            },
          },
        },
      });
    }
  }

  if (data.page === "history" && data.stats) {
    const stats = data.stats;
    const riskCanvas = document.getElementById("riskChart");
    if (riskCanvas && stats.counts) {
      new Chart(riskCanvas, {
        type: "doughnut",
        data: {
          labels: ["Low", "Moderate", "High"],
          datasets: [{
            data: [stats.counts.Low || 0, stats.counts.Moderate || 0, stats.counts.High || 0],
            backgroundColor: ["#2b8a3e", "#d97706", "#c92a2a"],
            borderWidth: 2,
            borderColor: css.getPropertyValue("--surface").trim() || "#fff",
          }],
        },
        options: {
          ...common,
          cutout: "62%",
        },
      });
    }

    const trendCanvas = document.getElementById("trendChart");
    if (trendCanvas && Array.isArray(stats.recent)) {
      new Chart(trendCanvas, {
        type: "line",
        data: {
          labels: stats.recent.map((_, i) => `#${i + 1}`),
          datasets: [{
            label: "Risk score (%)",
            data: stats.recent,
            borderColor: brandColor,
            backgroundColor: brandColor,
            tension: 0.25,
            pointRadius: 3,
          }],
        },
        options: {
          ...common,
          scales: {
            y: {
              min: 0,
              max: 100,
              ticks: { callback: (val) => `${val}%` },
            },
          },
          plugins: {
            ...common.plugins,
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y}%`,
              },
            },
          },
        },
      });
    }
  }
})();