import { state } from './state.js';

// =========================================================
// HÀM VẼ BIỂU ĐỒ (CHART.JS) 🎨
// =========================================================
export function veBieuDoPanel() {
    if (!state.duLieuBieuDo_Global || state.duLieuBieuDo_Global.length === 0) return;

    const ctx = document.getElementById("panelChart").getContext("2d");

    // Xóa chart cũ
    if (window.chartInstance) window.chartInstance.destroy();

    const labels = state.duLieuBieuDo_Global.map(x => x.date);
    const values = state.duLieuBieuDo_Global.map(x => x.aqi);

    window.chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                data: values,
                borderColor: "#FFD700",
                backgroundColor: "rgba(255, 215, 0, 0.25)",
                tension: 0.35,
                fill: true,

                pointRadius: 5,
                pointHoverRadius: 7,
                hitRadius: 12,
                pointBackgroundColor: "#FFD700",
                pointBorderColor: "#fff",
                pointBorderWidth: 2
            }]
        },
        options: {
            interaction: {
                mode: 'index',
                intersect: true
            },
            plugins: {
                tooltip: {
                    callbacks: {
                        label: ctx => `AQI: ${Math.round(ctx.raw)}`
                    }
                },
                legend: { display: false }
            },
            scales: {
                x: {
                    offset: true,         // 🔥 Fix điểm đầu tiên
                    ticks: {
                        autoSkip: false,   // Đảm bảo không bỏ tick đầu
                        maxRotation: 45,
                        minRotation: 45
                    },
                    grid: { display: false }
                },
                y: {
                    grid: { display: false }
                }
            }
        }
    });
}

export function showChartPanel(feature, latlng, aqiHtml) {
    document.getElementById("panelTitle").innerHTML =
        "AQI trung bình 7 ngày của xã/phường: " + (feature.properties.ten_xa || "");

    const panel = document.getElementById("chartPanel");
    panel.classList.remove("hidden");

    // Nếu dữ liệu biểu đồ đã có -> vẽ ngay
    if (state.duLieuBieuDo_Global && state.duLieuBieuDo_Global.length) {
        veBieuDoPanel();
    }
}

export function hideChartPanel() {
    document.getElementById("chartPanel").classList.add("hidden");

    if (window.chartInstance) {
        window.chartInstance.destroy();
        window.chartInstance = null;
    }
}
