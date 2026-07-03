import { state, setDuLieuAQI, setDuLieuPhuongXa, setDuLieuBieuDo } from './state.js';

// =========================================================
// HÀM TẢI LỚP PHƯỜNG XÃ
// =========================================================
export function loadGeoJsonLayer(url, tenHienThi, styleOptions, tenPane) {
    console.log(`Đang tải lớp dữ liệu ngầm: ${tenHienThi}...`);

    fetch(url)
        .then(r => r.json())
        .then(data => {
            if (url.includes('phuongxa')) {
                console.log("✓ Đã nạp dữ liệu Phường Xã vào Global để xử lý ngầm (đã tắt hiển thị để giảm lag)!");
                setDuLieuPhuongXa(data);
            }
        })
        .catch(err => console.error(`Lỗi tải ngầm ${tenHienThi}:`, err));
}

// =========================================================
// HÀM TẢI AQI
// =========================================================
export async function loadAQI() {
    try {
        const response = await fetch('http://127.0.0.1:5000/api/map/aqi_data');
        const data = await response.json();
        
        setDuLieuAQI(data);

        // Cắt và lấy tọa độ điểm trung tâm để vẽ Bản đồ nhiệt (Heatmap)
        let heatPoints = [];
        if (typeof turf !== 'undefined' && window.HaNoiBoundary) {
            try {
                data.features.forEach(f => {
                    let center = turf.centroid(f);
                    if (turf.booleanPointInPolygon(center, window.HaNoiBoundary)) {
                        let val = f.properties.aqi || f.properties.AQI || 0;
                        heatPoints.push([center.geometry.coordinates[1], center.geometry.coordinates[0], val]);
                    }
                });
            } catch (err) {
                console.error("Lỗi khi lọc điểm Heatmap:", err);
            }
        } else {
            data.features.forEach(f => {
                let center = turf.centroid(f);
                let val = f.properties.aqi || f.properties.AQI || 0;
                heatPoints.push([center.geometry.coordinates[1], center.geometry.coordinates[0], val]);
            });
        }

        // Tạo lớp Heatmap thực thụ
        const aqiLayer = L.heatLayer(heatPoints, {
            radius: 30,       // Bán kính lan tỏa
            blur: 20,         // Độ nhòe
            maxZoom: 14,
            max: 350,         // Dùng max 350 để căn chuẩn dải màu
            gradient: {
                0.14: '#00e400', // 50 (Tốt)
                0.28: '#ffff00', // 100 (Trung bình)
                0.42: '#ff7e00', // 150 (Kém)
                0.57: '#ff0000', // 200 (Xấu)
                0.65: '#8f3f97', // >200 (Rất xấu)
                0.85: '#7e0023'  // 300+ (Nguy hại)
            }
        });

        if (state.map) {
            aqiLayer.addTo(state.map);
            if (state.layerControl) {
                state.layerControl.addOverlay(aqiLayer, "Lớp màu AQI");
            }
        }
        console.log("✓ Đã tải xong AQI và lưu vào Global!");

    } catch (e) { console.error("Lỗi AQI:", e); }
}

// =========================================================
// HÀM TẢI DỮ LIỆU BIỂU ĐỒ 7 NGÀY
// =========================================================
export async function loadDuLieuBieuDo(communeId) {
    try {
        const url = `http://127.0.0.1:5000/api/map/commune/${communeId}/7days`;
        const response = await fetch(url);

        if (!response.ok) throw new Error("API lỗi: " + response.status);

        const data = await response.json();
        setDuLieuBieuDo(data);

        console.log("✓ Đã tải dữ liệu 7 ngày:", state.duLieuBieuDo_Global);

    } catch (e) {
        console.error("Lỗi tải biểu đồ:", e);
        setDuLieuBieuDo([]); // tránh lỗi biểu đồ
    }
}
