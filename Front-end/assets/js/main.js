import { state, setMap, setLayerControl } from './state.js';
import { loadAQI, loadGeoJsonLayer } from './api.js';
import { addLegend, addLocateControl, initCustomGeocoder } from './mapControls.js';
import { tinhtoanViTri } from './utils.js';

// =========================================================
// HÀM KHỞI TẠO BẢN ĐỒ & MẶT NẠ
// =========================================================
async function run() {
    console.log("1. Khởi tạo bản đồ...");
    const map = L.map('map').setView([21.02, 105.85], 11);
    setMap(map);

    const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OSM'
    }).addTo(map);

    const geoserverWMS = L.tileLayer.wms('http://localhost:8080/geoserver/lbs/wms', {
        layers: 'lbs:ha_noi',
        format: 'image/png',
        transparent: true,
        opacity: 0.8,
        attribution: "GeoServer WMS"
    }).addTo(map);

    const layerControl = L.control.layers({ 
        "Bản đồ nền (OSM)": osmLayer 
    }).addTo(map);
    setLayerControl(layerControl);

    // Tạo mặt nạ che vùng ngoài Hà Nội
    map.createPane("maskPane");
    const maskPane = map.getPane("maskPane");
    maskPane.style.zIndex = 600;
    maskPane.style.pointerEvents = "none";

    try {
        const boundary = await fetch("assets/HaNoi.geojson").then(r => r.json());
        window.HaNoiBoundary = boundary.features[0]; // Lưu lại ranh giới Hà Nội để check

        const world = turf.bboxPolygon([-180, -90, 180, 90]);
        const mask = turf.difference(world, boundary.features[0]);

        const maskLayer = L.geoJSON(mask, {
            pane: "maskPane",
            style: { fillColor: "#f8f9fa", fillOpacity: 1, stroke: false }
        }).addTo(map);

        layerControl.addOverlay(maskLayer, "Che vùng ngoài");
    } catch (err) { console.error("Lỗi Mask:", err); }

    // =========================================================
    // GLOBAL MAP CLICK HANDLER
    // =========================================================
    map.on("click", async function (e) {
        if (typeof turf !== 'undefined' && window.HaNoiBoundary) {
            const pt = turf.point([e.latlng.lng, e.latlng.lat]);
            if (!turf.booleanPointInPolygon(pt, window.HaNoiBoundary)) {
                L.popup()
                    .setLatLng(e.latlng)
                    .setContent('<div style="text-align:center; padding: 10px; color: #d32f2f;"><b>Lỗi:</b> Vị trí này nằm ngoài Hà Nội!</div>')
                    .openOn(map);
                return;
            }
        }

        let popup = L.popup()
            .setLatLng(e.latlng)
            .setContent('<div style="text-align:center; padding: 10px;">Đang tìm địa chỉ... ⏳</div>')
            .openOn(map);

        let noiDungPopup = await tinhtoanViTri(e.latlng);
        popup.setContent(noiDungPopup);

        if (typeof turf !== 'undefined' && state.duLieuPhuongXa_Global) {
            let danhSach = [];
            if (state.duLieuPhuongXa_Global.features && Array.isArray(state.duLieuPhuongXa_Global.features)) {
                danhSach = state.duLieuPhuongXa_Global.features;
            } else if (Array.isArray(state.duLieuPhuongXa_Global)) {
                danhSach = state.duLieuPhuongXa_Global;
            } else if (state.duLieuPhuongXa_Global.type === "Feature") {
                danhSach = [state.duLieuPhuongXa_Global];
            }

            const pt = turf.point([e.latlng.lng, e.latlng.lat]);
            const phuongTimThay = danhSach.find(f => turf.booleanPointInPolygon(pt, f));

            if (phuongTimThay) {
                const layer = L.geoJSON(phuongTimThay);
                map.flyToBounds(layer.getBounds(), { duration: 0.8, maxZoom: 15 });

                popup.customFeature = phuongTimThay;
                map.fire("popupopen", { popup: popup });
            }
        }
    });
}

// =========================================================
// CHẠY TOÀN BỘ CÁC MODULE
// =========================================================
(async () => {
    // 1. Khởi tạo Map
    await run();

    // 2. Tải AQI TRƯỚC
    await loadAQI();

    // 3. Tải Phường Xã SAU
    loadGeoJsonLayer(
        'http://127.0.0.1:5000/api/map/phuongxa',
        'Ranh Giới Phường Xã',
        { color: '#800080', weight: 1, fillOpacity: 0.1, color: 'black' },
        'nen_pane'
    );

    // 4. Thêm chú thích
    addLegend();

    addLocateControl();

    // 5. Khởi tạo thanh tìm kiếm
    initCustomGeocoder();
})();
