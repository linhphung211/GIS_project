import { state } from './state.js';

// =========================================================
// HÀM TẢI AQI & MÀU SẮC
// =========================================================
export function getColorAQI(aqi) {
    var d = Number(aqi);
    if (isNaN(d) || !aqi) return '#808080';
    if (d > 300) return '#7e0023';
    if (d > 200) return '#8f3f97';
    if (d > 150) return '#ff0000';
    if (d > 100) return '#ff7e00';
    if (d > 50) return '#ffff00';
    return '#00e400';
}

// =========================================================
// HÀM TÌM AQI CHO MỘT ĐIỂM
// =========================================================
export function layAQITaiDiem(featurePhuongXa, clickLatLng = null) {
    if (!state.duLieuAQI_Global) return "Đang tải...";

    // Nếu có vị trí click, dùng nó
    let point;
    if (clickLatLng) {
        point = turf.point([clickLatLng.lng, clickLatLng.lat]);
    }
    // Nếu không có click thì fallback về centroid
    else {
        point = turf.centroid(featurePhuongXa);
    }

    // Tìm ô AQI chứa điểm
    const timThay = state.duLieuAQI_Global.features.find(grid =>
        turf.booleanPointInPolygon(point, grid)
    );

    if (timThay && timThay.properties) {
        let val = timThay.properties.aqi || timThay.properties.AQI || 0;
        return `<b style="
            color:${getColorAQI(val)};
            font-size:1.4em;
            text-shadow:-1px 0 black,0 1px black,1px 0 black,0 -1px black;
        ">${val}</b>`;
    }

    return "Không có số liệu";
}

// =========================================================
// HÀM TÍNH TOÁN VỊ TRÍ, AQI ĐỂ HIỂN THỊ POPUP
// =========================================================
export async function tinhtoanViTri(latlng) {
    // 1. Kiểm tra thư viện Turf
    if (typeof turf === 'undefined') return "Lỗi: Chưa cài thư viện Turf.js!";

    const diemHienTai = turf.point([latlng.lng, latlng.lat]);
    let tenPhuong = "Chưa xác định";
    let diaChiOSM = "";

    // --- Reverse Geocoding bằng Nominatim (OSM) ---
    try {
        const urlReverse = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latlng.lat}&lon=${latlng.lng}`;
        const response = await fetch(urlReverse, {
            headers: { 'Accept-Language': 'vi' }
        });
        if (response.ok) {
            const data = await response.json();
            if (data && data.display_name) {
                diaChiOSM = data.display_name;
            }
        }
    } catch (e) {
        console.error("Lỗi Reverse Geocoding:", e);
    }

    // 2. Kiểm tra dữ liệu
    if (!state.duLieuPhuongXa_Global) {
        return `
        <div style="text-align:center; font-family:Arial; min-width: 180px;">
            ${diaChiOSM ? `<div style="font-size:0.85em; color:#333; margin-bottom:8px; padding: 4px; border-bottom: 1px dashed #ccc; text-align: left;"><b>Địa chỉ:</b> ${diaChiOSM}</div>` : ''}
            <div style="font-size:0.9em; color:#555;">Đang tải dữ liệu không khí... (Đợi xíu)</div>
        </div>`;
    }

    try {
        // --- XỬ LÝ DỮ LIỆU ĐA DẠNG ---
        let danhSachFeatures = [];

        // Trường hợp 1: Chuẩn GeoJSON (Có .features)
        if (state.duLieuPhuongXa_Global.features && Array.isArray(state.duLieuPhuongXa_Global.features)) {
            danhSachFeatures = state.duLieuPhuongXa_Global.features;
        }
        // Trường hợp 2: Nó chính là một cái Mảng (Array) chứa các phường
        else if (Array.isArray(state.duLieuPhuongXa_Global)) {
            danhSachFeatures = state.duLieuPhuongXa_Global;
        }
        // Trường hợp 3: Nó là một Phường lẻ loi (Feature)
        else if (state.duLieuPhuongXa_Global.type === "Feature") {
            danhSachFeatures = [state.duLieuPhuongXa_Global];
        }
        // Trường hợp 4: Không hiểu là cái gì -> In ra Console để soi
        else {
            console.log("🔴 Cấu trúc lạ:", state.duLieuPhuongXa_Global);
            return "Cấu trúc file lạ (Xem Console F12)";
        }

        // --- BẮT ĐẦU TÌM KIẾM ---
        const phuongTimThay = danhSachFeatures.find(f =>
            turf.booleanPointInPolygon(diemHienTai, f)
        );

        if (phuongTimThay) {
            // Lấy tên (ưu tiên ten_xa)
            tenPhuong = phuongTimThay.properties.ten_xa || phuongTimThay.properties.Name || "Không có tên";
        } else {
            tenPhuong = "Ngoài vùng bản đồ (Hoặc sai tọa độ)";
        }

    } catch (err) {
        console.error("Lỗi khi quét phường:", err);
        tenPhuong = "Lỗi tính toán: " + err.message;
    }

    // 3. Tìm AQI
    let chiSoAQI = "N/A";

    if (state.duLieuAQI_Global) {
        // Đảm bảo cấu trúc danh sách
        let listAQI = state.duLieuAQI_Global.features || (Array.isArray(state.duLieuAQI_Global) ? state.duLieuAQI_Global : []);

        // Tìm ô lưới chứa điểm hiện tại
        const aqiTimThay = listAQI.find(grid =>
            turf.booleanPointInPolygon(diemHienTai, grid)
        );

        if (aqiTimThay) {
            // Lấy thử đủ các kiểu tên biến có thể xảy ra
            let val = aqiTimThay.properties.aqi || aqiTimThay.properties.AQI || aqiTimThay.properties.grid_code || 0;

            // Nếu vẫn bằng 0 thì thử lấy biến MEAN xem sao (phòng hờ)
            if (val === 0 && aqiTimThay.properties.MEAN) val = aqiTimThay.properties.MEAN;

            // Tô màu
            chiSoAQI = `<b style="color:${getColorAQI(val)}; text-shadow: 1px 1px 0 #000; font-size:1.2em;">${val}</b>`;
        } else {
            chiSoAQI = `<span style="color:gray;">Không có số liệu vùng này</span>`;
        }
    }

    // Trả về HTML Popup
    return `
        <div style="text-align:center; font-family:Arial; min-width: 180px;">
            <div style="background:#f0f8ff; padding:8px; border-radius:4px; margin-bottom:8px; border:1px solid #cceeff;">
                <b>Khu vực: ${tenPhuong}</b>
            </div>
            ${diaChiOSM ? `<div style="font-size:0.85em; color:#333; margin-bottom:8px; padding: 4px; border-bottom: 1px dashed #ccc; text-align: left;"><b>Địa chỉ OSM:</b> ${diaChiOSM}</div>` : ''}
            <div style="font-size:0.9em; color:#555;">
                AQI Hiện tại: ${chiSoAQI}
            </div>
        </div>
    `;
}
