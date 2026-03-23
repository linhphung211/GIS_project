// =========================================================
// KHU VỰC 1: KHAI BÁO BIẾN TOÀN CỤC (GLOBAL)
// =========================================================
let map;
let layerControl;
let duLieuAQI_Global = null; // Biến này để lưu dữ liệu AQI dùng chung cho cả nhà
let duLieuPhuongXa_Global = null;
let hasUpdated = false;
let duLieuBieuDo_Global = null; // Biến chứa dữ liệu biểu đồ

// =========================================================
// KHU VỰC 2: HÀM KHỞI TẠO BẢN ĐỒ & MẶT NẠ
// =========================================================
async function run() {
    console.log("1. Khởi tạo bản đồ...");
    map = L.map('map').setView([21.02, 105.85], 12);

    const osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OSM'
    }).addTo(map);

    layerControl = L.control.layers({ "Bản đồ nền": osmLayer }).addTo(map);

    // Tạo mặt nạ che vùng ngoài Hà Nội
    map.createPane("maskPane");
    const maskPane = map.getPane("maskPane");
    maskPane.style.zIndex = 600; 
    maskPane.style.pointerEvents = "none";

    try {
        const boundary = await fetch("HaNoi.geojson").then(r => r.json());
        const world = turf.bboxPolygon([-180, -90, 180, 90]);
        const mask = turf.difference(world, boundary.features[0]);
        
        const bbox = turf.bbox(boundary.features[0]);
        const hanoiBounds = L.latLngBounds([bbox[1], bbox[0]], [bbox[3], bbox[2]]);
        map.setMinZoom(map.getBoundsZoom(hanoiBounds));
        map.setMaxBounds(hanoiBounds);

        const maskLayer = L.geoJSON(mask, {
            pane: "maskPane",
            style: { fillColor: "#f8f9fa", fillOpacity: 1, stroke: false }
        }).addTo(map);

        layerControl.addOverlay(maskLayer, "Che vùng ngoài");
    } catch (err) { console.error("Lỗi Mask:", err); }
}

// =========================================================
// KHU VỰC 3: HÀM TÌM AQI CHO MỘT ĐIỂM (Magic là ở đây nè :3)
// =========================================================
function layAQITaiDiem(featurePhuongXa, clickLatLng = null) {
    if (!duLieuAQI_Global) return "Đang tải...";

    // 🔥 Nếu có vị trí click, dùng nó
    let point;
    if (clickLatLng) {
        point = turf.point([clickLatLng.lng, clickLatLng.lat]);
    } 
    // Nếu không có click thì fallback về centroid
    else {
        point = turf.centroid(featurePhuongXa);
    }

    // Tìm ô AQI chứa điểm
    const timThay = duLieuAQI_Global.features.find(grid => 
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
// KHU VỰC 4: HÀM TẢI LỚP PHƯỜNG XÃ (Đã nâng cấp Popup)
// =========================================================
// =========================================================
// HÀM TẢI LỚP PHƯỜNG XÃ (Đã tích hợp TÌM KIẾM + HOVER ✨)
// =========================================================
// =========================================================
// HÀM TẢI LỚP PHƯỜNG XÃ (BẢN FULL OPTION - CHUẨN)
// =========================================================
function loadGeoJsonLayer(url, tenHienThi, styleOptions, tenPane) {
    console.log(`Đang tải lớp: ${tenHienThi}...`);

    // 1. Tạo Pane (Lớp xếp chồng) nếu chưa có
    if (tenPane && !map.getPane(tenPane)) {
        map.createPane(tenPane);
        map.getPane(tenPane).style.zIndex = 450; // Cao hơn nền một chút
    }

    fetch(url)
        .then(r => r.json())
        .then(data => {
            if (url.includes('phuongxa')) {
                console.log("✓ Đã nạp dữ liệu Phường Xã vào Global!");
                duLieuPhuongXa_Global = data;
            }
            let geoJsonLayer; // Khai báo trước để dùng trong sự kiện

            geoJsonLayer = L.geoJSON(data, {
                pane: tenPane,
                style: styleOptions, // Style mặc định (Tím)
                onEachFeature: (f, l) => {
                    // HIỆU ỨNG HOVER
                    l.on({
                        mouseover: function(e) {
                            var layer = e.target;
                            layer.setStyle({ weight: 3, color: '#FFD700', dashArray: '', fillOpacity: 0.5 });
                            if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) layer.bringToFront();
                        },
                        mouseout: function(e) { geoJsonLayer.resetStyle(e.target); },
                    });

                    l.on("click", function (e) {
                        let aqiTaiDiem = layAQITaiDiem(f, e.latlng);

                        L.popup()
                            .setLatLng(e.latlng)
                            .setContent(`
                                <div style="font-family:Arial;">
                                    <b>${f.properties.ten_xa || "Không rõ tên"}</b><br>
                                    AQI tại điểm vừa click:<br>
                                    ${aqiTaiDiem}
                                </div>
                            `)
                            .openOn(map);
                    });

                                        // --- A. TẠO POPUP (Kèm chỉ số AQI) ---
                    l.bindPopup(() => {
                        let html = `<div style="font-family: Arial; line-height: 1.6;">`;
                        html += `<h4 style="margin:0 0 5px; color:#0078d7; border-bottom:1px solid #ccc;">${tenHienThi}</h4>`;
                        
                        // Hiện các thông tin có trong file
                        for (let k in f.properties) {
                            html += `<b>${k}:</b> ${f.properties[k]}<br>`;
                        }
                        
                        // Tính toán AQI tại điểm đó (Gọi hàm tính AQI)
                        let aqiHienTai = layAQITaiDiem(f);
                        html += `<hr style="margin: 5px 0;">👉 <b>Chỉ số AQI:</b> ${aqiHienTai}`;
                        html += `</div>`;
                        return html;
                    });

                    // --- B. HIỆU ỨNG HOVER (Rê chuột) ---
                    l.on({
                        mouseover: function(e) {
                            var layer = e.target;
                            layer.setStyle({
                                weight: 3,           
                                color: '#FFD700',    // Màu Vàng Kim (Gold) 🏆
                                dashArray: '',       
                                fillOpacity: 0.5     
                            });
                            // Đưa lên trên cùng để không bị che
                            if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
                                layer.bringToFront();
                            }
                        },
                        mouseout: function(e) {
                            // Trả về màu cũ
                            geoJsonLayer.resetStyle(e.target);
                        },
                        click: function(e) {
                            // Click vào thì zoom tới
                            map.fitBounds(e.target.getBounds());
                        }
                    });

                    l.on({
                        click: function(e) {

                            // 1. Tính AQI đúng tại vị trí click
                            let aqiTaiDiem = layAQITaiDiem(f, e.latlng);

                            // 2. Tạo popup ngay tại vị trí click
                            L.popup()
                                .setLatLng(e.latlng)
                                .setContent(`
                                    <div style="font-family:Arial;">
                                        <b>${f.properties.ten_xa || "Không rõ tên"}</b><br>
                                        AQI tại điểm vừa click:<br>
                                        ${aqiTaiDiem}
                                    </div>
                                `)
                                .openOn(map);
                        }
                    });

                    // --- C. HIỆN TÊN XÃ TRÊN BẢN ĐỒ ---
                    // Dùng biến 'ten_xa' chuẩn trong file phuongxa.geojson
                    if (f.properties && f.properties.ten_xa) {
                        const c = turf.centroid(f).geometry.coordinates;
                        L.marker([c[1], c[0]], {
                            icon: L.divIcon({ 
                                className: "xa-label", 
                                html: f.properties.ten_xa, // <--- CHUẨN
                                iconSize: null 
                            }),
                            interactive: false, 
                            pane: tenPane
                        }).addTo(map);
                    }

                    // Label tên xã
                    if (f.properties && f.properties.ten_xa) {
                        const c = turf.centroid(f).geometry.coordinates;
                        L.marker([c[1], c[0]], {
                            icon: L.divIcon({ className: "xa-label", html: f.properties.ten_xa, iconSize: null }),
                            interactive: false,
                            pane: tenPane
                        }).addTo(map);
                    }
                }

            });

            // Thêm lớp vào bản đồ
            geoJsonLayer.addTo(map);
            layerControl.addOverlay(geoJsonLayer, tenHienThi);

            // =========================================================
            // D. TẠO THANH TÌM KIẾM (SEARCH BAR) 🔍
            // =========================================================
            // =========================================================
            // D. TẠO THANH TÌM KIẾM (SEARCH BAR) - ĐÃ SỬA GIAO DIỆN
            // =========================================================
            if (tenHienThi === 'Ranh Giới Phường Xã' || tenHienThi === 'Phường Xã') {
                
                if (window.searchControl) {
                    map.removeControl(window.searchControl);
                }

                console.log("Đang tạo thanh tìm kiếm theo 'ten_xa'...");

                window.searchControl = new L.Control.Search({
                    layer: geoJsonLayer,       
                    propertyName: 'ten_xa',    
                    marker: false, 
                    collapsed: false,    
                    textPlaceholder: '🔍 Tìm kiếm phường/xã...', 
                    
                    // --- SỬA ĐOẠN NÀY ĐỂ POPUP GỌN ĐẸP NHƯ CLICK ---
                    moveToLocation: function(latlng, title, map) {
                        var foundLayer = latlng.layer; // Lấy cái phường tìm thấy

                        if (foundLayer) {
                            // 1. Zoom đến phường đó
                            map.fitBounds(foundLayer.getBounds()); 
                            
                            // 2. Highlight màu vàng cho ngầu
                            foundLayer.fire('mouseover'); 

                            // 3. Tính tọa độ TÂM của phường (để cắm Popup vào giữa)
                            var center = foundLayer.getBounds().getCenter();

                            // 4. Tính toán AQI tại tâm phường (Giống hệt logic click)
                            // Lưu ý: foundLayer.feature chính là dữ liệu của phường đó
                            let aqiTaiTam = layAQITaiDiem(foundLayer.feature, center);

                            // 5. Tự tạo Popup "Gọn nhẹ" (Copy y chang giao diện Click)
                            L.popup()
                                .setLatLng(center)
                                .setContent(`
                                    <div style="font-family:Arial;">
                                        <b>${foundLayer.feature.properties.ten_xa || "Không rõ tên"}</b><br>
                                        AQI tại trung tâm:<br>
                                        ${aqiTaiTam}
                                    </div>
                                `)
                                .openOn(map);

                            // 6. Kích hoạt luôn cái Bảng Biểu Đồ (Slide Panel) cho xịn
                            // Gọi hàm tải dữ liệu biểu đồ
                            loadDuLieuBieuDo(foundLayer.feature.properties.fid || 0).then(() => {
                                // Gọi hàm hiện bảng
                                showChartPanel(foundLayer.feature, center, aqiTaiTam);
                            });
                        }
                    }
                    // ---------------------------------------------------
                });

                // Sự kiện tô màu xanh lá khi Enter tìm kiếm (Giữ nguyên)
                window.searchControl.on('search:locationfound', function(e) {
                    e.layer.setStyle({fillColor: '#3f0', color: '#0f0'}); 
                });

                map.addControl(window.searchControl);
                console.log("✓ Đã thêm thanh tìm kiếm!");
            }
                        
                        console.log(`✓ Đã tải xong lớp: ${tenHienThi}`);
                    })
                    .catch(err => console.error(`Lỗi tải ${tenHienThi}:`, err));
            }

// =========================================================
// HÀM VẼ BIỂU ĐỒ (CHART.JS) 🎨
// =========================================================
function veBieuDoPanel() {
    if (!duLieuBieuDo_Global || duLieuBieuDo_Global.length === 0) return;

    const ctx = document.getElementById("panelChart").getContext("2d");

    // Xóa chart cũ
    if (window.chartInstance) window.chartInstance.destroy();

    const labels = duLieuBieuDo_Global.map(x => x.date);
    const values = duLieuBieuDo_Global.map(x => x.aqi);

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

function showChartPanel(feature, latlng, aqiHtml) {
    document.getElementById("panelTitle").innerHTML =
        "AQI trung bình 7 ngày của xã/phường: " + (feature.properties.ten_xa || "");

    // Panel không hiển thị AQI hiện tại ở đây nữa, tùy bạn muốn show hay hide
    // document.getElementById("panelAQI").innerHTML = `AQI hiện tại: ${aqiHtml}`;

    const panel = document.getElementById("chartPanel");
    panel.classList.remove("hidden");

    // Nếu dữ liệu biểu đồ đã có -> vẽ ngay
    if (duLieuBieuDo_Global && duLieuBieuDo_Global.length) {
        veBieuDoPanel();
    }
}

function hideChartPanel() {
    document.getElementById("chartPanel").classList.add("hidden");

    if (window.chartInstance) {
        window.chartInstance.destroy();
        window.chartInstance = null;
    }
}

// =========================================================
// KHU VỰC 5: HÀM TẢI AQI & MÀU SẮC
// =========================================================
function getColorAQI(aqi) {
    var d = Number(aqi);
    if (isNaN(d) || !aqi) return '#808080'; 
    if (d > 300) return '#7e0023'; 
    if (d > 200) return '#8f3f97'; 
    if (d > 150) return '#ff0000'; 
    if (d > 100) return '#ff7e00'; 
    if (d > 50)  return '#ffff00'; 
    return '#00e400';              
}

async function loadAQI() {
    try {
        const response = await fetch('http://127.0.0.1:5000/api/map/aqi_data'); // Tên file ngắn gọn
        // const response = await fetch('AQIGrid_v6_1764992101.geojson');
        const data = await response.json();
        // QUAN TRỌNG: Lưu dữ liệu ra biến Global để lớp Phường Xã dùng ké
        duLieuAQI_Global = data; 

        const aqiLayer = L.geoJSON(data, {
            style: function(feature) {
                let val = feature.properties.aqi || feature.properties.AQI;
                return { color: "none", fillColor: getColorAQI(val), fillOpacity: 0.6 };
            },
            onEachFeature: function(feature, layer) {
                let val = feature.properties.aqi || feature.properties.AQI;
                layer.bindPopup(`
        <div style="text-align:center">
            AQI Grid:<br>
            <b style="
                color:${getColorAQI(val)}; 
                font-size: 1.5em;
                text-shadow: -1px 0 black, 0 1px black, 1px 0 black, 0 -1px black;
            ">${val}</b>
        </div>
    `);
            }
        });

        aqiLayer.addTo(map);
        if(layerControl) layerControl.addOverlay(aqiLayer, "Lớp màu AQI");
        console.log("✓ Đã tải xong AQI và lưu vào Global!");

    } catch (e) { console.error("Lỗi AQI:", e); }
}

function addLegend() {
    const legend = L.control({position: 'bottomright'}); 
    legend.onAdd = function () {
        const div = L.DomUtil.create('div', 'info legend');
        // Style cho bảng đẹp
        div.style.cssText = "background:white; padding:10px; border-radius:5px; box-shadow:0 0 10px rgba(0,0,0,0.2); font-family:Arial;";
        
        const grades = [0, 50, 100, 150, 200, 300];
        const labels = ['Tốt', 'Trung bình', 'Kém', 'Xấu', 'Rất xấu', 'Nguy hại'];
        
        let content = '<b style="display:block; margin-bottom:5px;">Chú thích AQI</b>';
        for (let i = 0; i < grades.length; i++) {
            content += `<div style="display:flex; align-items:center; margin-bottom:3px;">
                <span style="background:${getColorAQI(grades[i]+1)}; width:20px; height:20px; display:inline-block; margin-right:5px; border-radius:3px;"></span>
                <span>${grades[i]}${grades[i+1]?' - '+grades[i+1]:'+'} (${labels[i]})</span>
            </div>`;
        }
        div.innerHTML = content;
        return div;
    };
    legend.addTo(map);
}

// =========================================================
// HÀM TẠO NÚT ĐỊNH VỊ (PHIÊN BẢN CHỐNG SẬP)
// =========================================================
function addLocateControl() {
    const locateControl = L.control({ position: 'bottomright' });

    locateControl.onAdd = function (map) {
        const div = L.DomUtil.create('div', 'leaflet-control-locate');
        // Style nút tròn trắng
        div.style.cssText = "background:white; width:40px; height:40px; border-radius:50%; box-shadow:0 2px 6px rgba(0,0,0,0.3); cursor:pointer; display:flex; justify-content:center; align-items:center; margin-bottom:10px;";
        div.innerHTML = '<div style="width:20px; height:20px; border:2px solid #666; border-radius:50%; position:relative;"><div style="position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:6px; height:6px; background:#666; border-radius:50%;"></div></div>';
        div.title = "Xem vị trí của tôi";

        div.onclick = function(e) {
            L.DomEvent.stopPropagation(e);
            console.log("📡 Đang tìm vệ tinh...");
            // Tăng timeout lên 10 giây để đỡ bị báo lỗi oan
            map.locate({setView: true, maxZoom: 16, timeout: 10000}); 
        };
        return div;
    };

    locateControl.addTo(map);

    // KHI TÌM THẤY:
    map.on('locationfound', function(e) {
        console.log("📍 Tìm thấy tại:", e.latlng);

        // Xóa marker cũ
        if (window.userMarker) map.removeLayer(window.userMarker);
        if (window.userCircle) map.removeLayer(window.userCircle);

        // Vẽ vòng tròn
        window.userCircle = L.circle(e.latlng, { radius: e.accuracy / 2, color: 'blue', weight: 1, fillOpacity: 0.05 }).addTo(map);

        // --- ĐOẠN NÀY HAY BỊ LỖI NÈ -> BỌC TRY CATCH VÀO ---
        try {
            
            // 1. Chuẩn hóa danh sách phường/xã
            let danhSach = [];

            if (!duLieuPhuongXa_Global) {
                console.warn("⚠️ Chưa load xong dữ liệu phường/xã");
            } 
            else if (duLieuPhuongXa_Global.features && Array.isArray(duLieuPhuongXa_Global.features)) {
                danhSach = duLieuPhuongXa_Global.features;
            } 
            else if (Array.isArray(duLieuPhuongXa_Global)) {
                danhSach = duLieuPhuongXa_Global;
            } 
            else if (duLieuPhuongXa_Global.type === "Feature") {
                danhSach = [duLieuPhuongXa_Global];
            } 
            else {
                console.error("⚠️ Cấu trúc dữ liệu phường/xã không hợp lệ:", duLieuPhuongXa_Global);
                danhSach = [];
            }

            // 2. Nếu vẫn chưa có dữ liệu -> báo lỗi mềm, không crash
            if (danhSach.length === 0) {
                alert("⚠️ Chưa thể xác định phường/xã. Hãy thử lại sau.");
            }

            // 3. Tìm phường/xã chứa vị trí hiện tại
            const point = turf.point([e.latlng.lng, e.latlng.lat]);
            const phuongHienTai = danhSach.find(f => turf.booleanPointInPolygon(point, f));

            // 2. Tính nội dung popup
            let noiDungPopup = tinhtoanViTri(e.latlng);

            // 3. Tạo marker
            window.userMarker = L.marker(e.latlng, {
                icon: L.divIcon({
                    className: 'my-location',
                    html: '<div style="width:16px; height:16px; background:#2196F3; border:3px solid white; border-radius:50%; box-shadow:0 0 10px rgba(0,0,0,0.5);"></div>',
                    iconSize: [22, 22]
                })
            })
            .addTo(map)
            .bindPopup(noiDungPopup);

            // 4. GÁN FEATURE CHO POPUP (❗ QUAN TRỌNG)
            if (phuongHienTai) {
                window.userMarker.feature = phuongHienTai;
            }

            // 5. Mở popup
            window.userMarker.openPopup();
            
        } catch (err) {
            alert("Lỗi tính toán vị trí: " + err.message); // Hiện lỗi ra cho anh xem
            console.error(err);
        }
    });

    // KHI CÓ LỖI ĐỊNH VỊ:
    map.on('locationerror', function(e) {
        console.warn(e);
        // Nếu zoom được rồi thì thôi không báo lỗi nữa cho đỡ phiền
        // alert("⚠️ Không định vị được: " + e.message);
    });

    // --- Đồng bộ popup với chartPanel ---
    map.on("popupopen", async function (e) {
        const layer = e.popup._source;
        if (!layer || !layer.feature) return;

        const feature = layer.feature;

        // Tính AQI tại điểm popup
        const latlng = e.popup.getLatLng();
        const aqiHtml = layAQITaiDiem(feature, latlng);

        // Tải dữ liệu chart
        await loadDuLieuBieuDo(feature.properties.id);
        // Hiện panel
        setTimeout(() => {
            showChartPanel(feature, latlng, aqiHtml);
        }, 50);
    });

// Khi popup đóng -> ẩn chartPanel
map.on("popupclose", function () {
    hideChartPanel();
});

}



// HÀM TÍNH TOÁN (ĐÃ GIA CỐ CHẮC CHẮN)
function tinhtoanViTri(latlng) {
    // 1. Kiểm tra thư viện Turf
    if (typeof turf === 'undefined') return "Lỗi: Chưa cài thư viện Turf.js!";

    const diemHienTai = turf.point([latlng.lng, latlng.lat]);
    let tenPhuong = "Chưa xác định";
    
    // 2. Kiểm tra dữ liệu
    if (!duLieuPhuongXa_Global) {
        return "Đang tải dữ liệu bản đồ... (Đợi xíu)";
    } 

    try {
        // --- XỬ LÝ DỮ LIỆU ĐA DẠNG ---
        let danhSachFeatures = [];

        // Trường hợp 1: Chuẩn GeoJSON (Có .features)
        if (duLieuPhuongXa_Global.features && Array.isArray(duLieuPhuongXa_Global.features)) {
            danhSachFeatures = duLieuPhuongXa_Global.features;
        } 
        // Trường hợp 2: Nó chính là một cái Mảng (Array) chứa các phường
        else if (Array.isArray(duLieuPhuongXa_Global)) {
            danhSachFeatures = duLieuPhuongXa_Global;
        }
        // Trường hợp 3: Nó là một Phường lẻ loi (Feature)
        else if (duLieuPhuongXa_Global.type === "Feature") {
            danhSachFeatures = [duLieuPhuongXa_Global];
        }
        // Trường hợp 4: Không hiểu là cái gì -> In ra Console để soi
        else {
            console.log("🔴 Cấu trúc lạ:", duLieuPhuongXa_Global);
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

    // 3. Tìm AQI (Giữ nguyên)
    // 3. Tìm AQI (Phiên bản soi mói)
    let chiSoAQI = "N/A";
    
    if (duLieuAQI_Global) {
        // Đảm bảo cấu trúc danh sách
        let listAQI = duLieuAQI_Global.features || (Array.isArray(duLieuAQI_Global) ? duLieuAQI_Global : []);
        
        // Tìm ô lưới chứa điểm hiện tại
        const aqiTimThay = listAQI.find(grid => 
            turf.booleanPointInPolygon(diemHienTai, grid)
        );

        if (aqiTimThay) {
            // --- SOI DỮ LIỆU ---
            console.log("🔥 TÌM THẤY Ô AQI TẠI ĐÔNG NGẠC!");
            console.log("Dữ liệu ô này là:", aqiTimThay.properties);
            // -------------------

            // Lấy thử đủ các kiểu tên biến có thể xảy ra
            let val = aqiTimThay.properties.aqi || aqiTimThay.properties.AQI || aqiTimThay.properties.grid_code || 0;
            
            // Nếu vẫn bằng 0 thì thử lấy biến MEAN xem sao (phòng hờ)
            if (val === 0 && aqiTimThay.properties.MEAN) val = aqiTimThay.properties.MEAN;

            // Tô màu
            chiSoAQI = `<b style="color:${getColorAQI(val)}; text-shadow: 1px 1px 0 #000; font-size:1.2em;">${val}</b>`;
        } else {
            console.log("❄️ Không tìm thấy ô lưới AQI nào phủ lên điểm này!");
            chiSoAQI = `<span style="color:gray;">Không có số liệu vùng này</span>`;
        }
    }

    // Trả về HTML Popup
    return `
        <div style="text-align:center; font-family:Arial; min-width: 180px;">
            <h4 style="margin:0 0 8px 0; color:#2196F3; font-weight:bold;">📍 Vị trí của bạn</h4>
            <div style="background:#f0f8ff; padding:8px; border-radius:4px; margin-bottom:8px; border:1px solid #cceeff;">
                <b>${tenPhuong}</b>
            </div>
            <div style="font-size:0.9em; color:#555;">
                AQI Hiện tại: ${chiSoAQI}
            </div>
        </div>
    `;
}

async function loadDuLieuBieuDo(communeId) {
    try {
        const url = `http://127.0.0.1:5000/api/map/commune/${communeId}/7days`;
        const response = await fetch(url);

        if (!response.ok) throw new Error("API lỗi: " + response.status);

        duLieuBieuDo_Global = await response.json();

        console.log("✓ Đã tải dữ liệu 7 ngày:", duLieuBieuDo_Global);

    } catch (e) {
        console.error("Lỗi tải biểu đồ:", e);
        duLieuBieuDo_Global = []; // tránh lỗi biểu đồ
    }
}
// =========================================================
// KHU VỰC 6: CHẠY TOÀN BỘ (SẮP XẾP LẠI THỨ TỰ)
// =========================================================
(async () => {
    // 1. Khởi tạo Map
    await run();  
    
    // 2. Tải AQI TRƯỚC (Để lấy dữ liệu Global)
    await loadAQI(); 

    // 3. Tải Phường Xã SAU (Để dùng được dữ liệu AQI vừa tải)
    loadGeoJsonLayer(
    'http://127.0.0.1:5000/api/map/phuongxa', // URL API thay vì file cục bộ
    'Ranh Giới Phường Xã', // <--- Sửa thành tên này là KHỚP LỆNH ngay!
    { color: '#800080', weight: 1, fillOpacity: 0.1, color: 'black' },
    'nen_pane'
);

    // 4. Thêm chú thích
    addLegend();

    addLocateControl();
})();