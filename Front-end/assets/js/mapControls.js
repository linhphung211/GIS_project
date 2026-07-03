import { state } from './state.js';
import { getColorAQI, tinhtoanViTri, layAQITaiDiem } from './utils.js';
import { showChartPanel, hideChartPanel } from './chart.js';
import { loadDuLieuBieuDo } from './api.js';

// =========================================================
// HÀM TẠO CHÚ THÍCH (LEGEND)
// =========================================================
export function addLegend() {
    if (!state.map) return;

    const legend = L.control({ position: 'bottomright' });
    legend.onAdd = function () {
        const div = L.DomUtil.create('div', 'info legend');
        div.style.cssText = "background:white; padding:10px; border-radius:5px; box-shadow:0 0 10px rgba(0,0,0,0.2); font-family:Arial;";

        const grades = [0, 50, 100, 150, 200, 300];
        const labels = ['Tốt', 'Trung bình', 'Kém', 'Xấu', 'Rất xấu', 'Nguy hại'];

        let content = '<b style="display:block; margin-bottom:5px;">Chú thích AQI</b>';
        for (let i = 0; i < grades.length; i++) {
            content += `<div style="display:flex; align-items:center; margin-bottom:3px;">
                <span style="background:${getColorAQI(grades[i] + 1)}; width:20px; height:20px; display:inline-block; margin-right:5px; border-radius:3px;"></span>
                <span>${grades[i]}${grades[i + 1] ? ' - ' + grades[i + 1] : '+'} (${labels[i]})</span>
            </div>`;
        }
        div.innerHTML = content;
        return div;
    };
    legend.addTo(state.map);
}

// =========================================================
// HÀM TẠO NÚT ĐỊNH VỊ
// =========================================================
export function addLocateControl() {
    if (!state.map) return;

    const locateControl = L.control({ position: 'bottomright' });

    locateControl.onAdd = function (map) {
        const div = L.DomUtil.create('div', 'leaflet-control-locate');
        div.style.cssText = "background:white; width:40px; height:40px; border-radius:50%; box-shadow:0 2px 6px rgba(0,0,0,0.3); cursor:pointer; display:flex; justify-content:center; align-items:center; margin-bottom:10px;";
        div.innerHTML = '<div style="width:20px; height:20px; border:2px solid #666; border-radius:50%; position:relative;"><div style="position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:6px; height:6px; background:#666; border-radius:50%;"></div></div>';
        div.title = "Xem vị trí của tôi";

        div.onclick = function (e) {
            L.DomEvent.stopPropagation(e);
            console.log("📡 Đang tìm vệ tinh...");
            map.locate({ setView: true, maxZoom: 16, timeout: 10000 });
        };
        return div;
    };

    locateControl.addTo(state.map);

    // KHI TÌM THẤY:
    state.map.on('locationfound', async function (e) {
        console.log("📍 Tìm thấy tại:", e.latlng);

        // KIỂM TRA ĐỊNH VỊ NGOÀI HÀ NỘI
        if (typeof turf !== 'undefined' && window.HaNoiBoundary) {
            const pt = turf.point([e.latlng.lng, e.latlng.lat]);
            if (!turf.booleanPointInPolygon(pt, window.HaNoiBoundary)) {
                alert("Lỗi: Vị trí của bạn đang nằm ngoài bản đồ Hà Nội!");
                return;
            }
        }

        // Xóa marker cũ
        if (window.userMarker) state.map.removeLayer(window.userMarker);
        if (window.userCircle) state.map.removeLayer(window.userCircle);

        // Vẽ vòng tròn
        window.userCircle = L.circle(e.latlng, { radius: e.accuracy / 2, color: 'blue', weight: 1, fillOpacity: 0.05 }).addTo(state.map);

        try {
            let danhSach = [];

            if (!state.duLieuPhuongXa_Global) {
                console.warn("⚠️ Chưa load xong dữ liệu phường/xã");
            }
            else if (state.duLieuPhuongXa_Global.features && Array.isArray(state.duLieuPhuongXa_Global.features)) {
                danhSach = state.duLieuPhuongXa_Global.features;
            }
            else if (Array.isArray(state.duLieuPhuongXa_Global)) {
                danhSach = state.duLieuPhuongXa_Global;
            }
            else if (state.duLieuPhuongXa_Global.type === "Feature") {
                danhSach = [state.duLieuPhuongXa_Global];
            }
            else {
                console.error("⚠️ Cấu trúc dữ liệu phường/xã không hợp lệ:", state.duLieuPhuongXa_Global);
                danhSach = [];
            }

            if (danhSach.length === 0) {
                alert("⚠️ Chưa thể xác định phường/xã. Hãy thử lại sau.");
            }

            const point = turf.point([e.latlng.lng, e.latlng.lat]);
            const phuongHienTai = danhSach.find(f => turf.booleanPointInPolygon(point, f));

            let noiDungPopup = await tinhtoanViTri(e.latlng);

            window.userMarker = L.marker(e.latlng, {
                icon: L.divIcon({
                    className: 'my-location',
                    html: '<div style="width:16px; height:16px; background:#2196F3; border:3px solid white; border-radius:50%; box-shadow:0 0 10px rgba(0,0,0,0.5);"></div>',
                    iconSize: [22, 22]
                })
            })
                .addTo(state.map)
                .bindPopup(noiDungPopup);

            if (phuongHienTai) {
                window.userMarker.feature = phuongHienTai;
            }

            window.userMarker.openPopup();

        } catch (err) {
            alert("Lỗi tính toán vị trí: " + err.message);
            console.error(err);
        }
    });

    state.map.on('locationerror', function (e) {
        console.warn(e);
    });

    // --- Đồng bộ popup với chartPanel ---
    state.map.on("popupopen", async function (e) {
        const feature = e.popup.customFeature || (e.popup._source && e.popup._source.feature);
        if (!feature) return;

        const latlng = e.popup.getLatLng();
        const aqiHtml = layAQITaiDiem(feature, latlng);

        await loadDuLieuBieuDo(feature.properties.id);
        
        setTimeout(() => {
            showChartPanel(feature, latlng, aqiHtml);
        }, 50);
    });

    state.map.on("popupclose", function () {
        hideChartPanel();
    });
}

// =========================================================
// HÀM KHỞI TẠO THANH TÌM KIẾM TÙY CHỈNH (GEOCODING)
// =========================================================
export function initCustomGeocoder() {
    const input = document.getElementById("custom-search-input");
    const clearBtn = document.getElementById("custom-search-clear");
    const resultsContainer = document.getElementById("custom-search-results");
    let timeoutId;

    if (!input) return;

    input.addEventListener("input", function (e) {
        const query = e.target.value.trim();

        if (query.length > 0) {
            clearBtn.classList.remove("hidden");
        } else {
            clearBtn.classList.add("hidden");
            resultsContainer.classList.add("hidden");
            resultsContainer.innerHTML = "";
            return;
        }

        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
            performGeocodingSearch(query);
        }, 500);
    });

    clearBtn.addEventListener("click", function () {
        input.value = "";
        clearBtn.classList.add("hidden");
        resultsContainer.classList.add("hidden");
        resultsContainer.innerHTML = "";
        input.focus();
    });

    async function performGeocodingSearch(query) {
        try {
            const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&countrycodes=vn&limit=5`;
            const response = await fetch(url, {
                headers: { 'Accept-Language': 'vi' }
            });
            const data = await response.json();

            resultsContainer.innerHTML = "";

            if (data && data.length > 0) {
                resultsContainer.classList.remove("hidden");
                data.forEach(item => {
                    const resultEl = document.createElement("div");
                    resultEl.className = "search-result-item";

                    const title = item.name || item.display_name.split(',')[0];
                    const address = item.display_name;

                    resultEl.innerHTML = `
                        <div class="result-title">${title}</div>
                        <div class="result-address">${address}</div>
                    `;

                    resultEl.addEventListener("click", async () => {
                        const lat = parseFloat(item.lat);
                        const lon = parseFloat(item.lon);

                        if (typeof turf !== 'undefined' && window.HaNoiBoundary) {
                            const pt = turf.point([lon, lat]);
                            if (!turf.booleanPointInPolygon(pt, window.HaNoiBoundary)) {
                                alert("Lỗi: Vị trí tìm kiếm nằm ngoài bản đồ Hà Nội!");
                                return;
                            }
                        }

                        resultsContainer.classList.add("hidden");

                        state.map.flyTo([lat, lon], 15, { duration: 1.5 });

                        setTimeout(async () => {
                            let noiDungPopup = await tinhtoanViTri({ lat, lng: lon });

                            let popup = L.popup()
                                .setLatLng([lat, lon])
                                .setContent(noiDungPopup)
                                .openOn(state.map);

                            if (typeof turf !== 'undefined' && state.duLieuPhuongXa_Global) {
                                let danhSach = [];
                                if (state.duLieuPhuongXa_Global.features && Array.isArray(state.duLieuPhuongXa_Global.features)) {
                                    danhSach = state.duLieuPhuongXa_Global.features;
                                } else if (Array.isArray(state.duLieuPhuongXa_Global)) {
                                    danhSach = state.duLieuPhuongXa_Global;
                                } else if (state.duLieuPhuongXa_Global.type === "Feature") {
                                    danhSach = [state.duLieuPhuongXa_Global];
                                }

                                const pt = turf.point([lon, lat]);
                                const phuongTimThay = danhSach.find(f => turf.booleanPointInPolygon(pt, f));

                                if (phuongTimThay) {
                                    popup.customFeature = phuongTimThay;
                                }
                                state.map.fire("popupopen", { popup: popup });
                            }
                        }, 1600);
                    });

                    resultsContainer.appendChild(resultEl);
                });
            } else {
                resultsContainer.classList.remove("hidden");
                resultsContainer.innerHTML = '<div class="search-result-item"><div class="result-title" style="color: #d32f2f;">Không tìm thấy kết quả</div></div>';
            }
        } catch (e) {
            console.error("Lỗi tìm kiếm:", e);
        }
    }
}
