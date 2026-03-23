# """
# Pipeline V4 – WAQI-only Interpolation
# -------------------------------------
# - Không dùng CAMS
# - Lấy AQI trực tiếp từ WAQI
# - Nội suy IDW -> Grid mịn
# - Xuất GeoJSON (không dùng rasterio)
# """

# import os
# import time
# import logging
# import numpy as np
# import requests
# import geopandas as gpd
# from shapely.geometry import box
# import json
# from scipy.spatial import cKDTree
# from datetime import datetime
# from sqlalchemy import create_engine

# # =============================== CONFIG =====================================

# BOUNDING_BOX = [21.375, 105.285352, 20.564283, 106.1]  # north, west, south, east
# OUT_DIR = "output"
# # OUT_DIR = r"D:\GISProject\api_data_process\output"
# os.makedirs(OUT_DIR, exist_ok=True)

# # os.makedirs(OUT_DIR, exist_ok=True)

# WAQI_TOKEN = "30abbb5da7af0f3d04d196d6e360a93f9e5ab525"
# POSTGIS_CONN = "postgresql://postgres:123456789@localhost:5433/aqi_db"

# API_KEY = "c856a4bc-6288-40a5-9548-4a092919dc39"
# BASE = "https://api.airvisual.com/v2"

# # Danh sách city có AQI thực (đã kiểm chứng từ IQAir)
# HANOI_CITIES = [
#     "Hanoi",
#     "Hoan Kiem",
#     "Hai Ba Trung",
#     "Phường Phú Thượng",
#     "Tay Ho",
#     "Thanh Xuan",
#     "Thach That",
#     "Trau Quy"
# ]


# TARGET_RES_DEG = 0.01   # ~1km grid. Bạn có thể giảm xuống 0.005 để mịn hơn.

# logging.basicConfig(level=logging.INFO)
# logger = logging.getLogger("pipeline_v4")

# # =============================== HELPERS ====================================

# def safe_get(url, retries=5, delay=60):
#     for _ in range(retries):
#         try:
#             res = requests.get(url).json()
#         except:
#             time.sleep(delay)
#             continue

#         if res.get("status") == "success":
#             return res

#         # Too many requests → chờ thêm
#         if "Too Many" in str(res):
#             time.sleep(delay)
#             continue

#         # city_not_found → bỏ qua
#         return res

#     return res

# def fetch_iqair_stations():
#     stations = []

#     for city in HANOI_CITIES:
#         url = f"{BASE}/city?city={city}&state=Hanoi&country=Vietnam&key={API_KEY}"
#         resp = safe_get(url)

#         if resp.get("status") != "success":
#             # logger.warning(f"City '{city}' failed: {resp}")
#             continue

#         data = resp["data"]
#         coords = data["location"]["coordinates"]
#         pol = data["current"]["pollution"]

#         stations.append({
#             "city": city,
#             "lat": float(coords[1]),
#             "lon": float(coords[0]),
#             "aqi": float(pol["aqius"])
#         })

#     if not stations:
#         raise RuntimeError("Không có dữ liệu trạm IQAir!")

#     gdf = gpd.GeoDataFrame(
#         stations,
#         geometry=gpd.points_from_xy(
#             [s["lon"] for s in stations],
#             [s["lat"] for s in stations]
#         ),
#         crs="EPSG:4326"
#     )

#     return gdf


# def make_target_grid(bbox, res_deg):
#     """Tạo lưới mục tiêu."""
#     north, west, south, east = bbox
#     xs = np.arange(west, east + res_deg, res_deg)
#     ys = np.arange(north, south - res_deg, -res_deg)
#     return xs, ys


# def idw_interpolate(points, values, grid_x, grid_y, power=2, k=6):
#     """Nội suy IDW từ điểm → grid."""
#     tree = cKDTree(points)
#     gx, gy = np.meshgrid(grid_x, grid_y)
#     pts = np.vstack((gx.ravel(), gy.ravel())).T

#     dists, idxs = tree.query(pts, k=min(k, len(values)))
#     if idxs.ndim == 1:
#         idxs = idxs[:, None]
#         dists = dists[:, None]

#     weights = 1 / (dists**power + 1e-12)
#     interp = np.sum(weights * values[idxs], axis=1) / np.sum(weights, axis=1)
#     return interp.reshape(gx.shape)

# def grid_to_geodataframe(aqi_grid, lons, lats):
#     """Chuyển grid AQI → GeoDataFrame (không cần ghi file)."""
#     nlat, nlon = aqi_grid.shape
#     lon_res = lons[1] - lons[0]
#     lat_res = lats[0] - lats[1]

#     records = []
#     from shapely.geometry import Polygon

#     for i in range(nlat):
#         for j in range(nlon):
#             val = aqi_grid[i, j]
#             if np.isnan(val):
#                 continue

#             center_lon = float(lons[j])
#             center_lat = float(lats[i])

#             minx = center_lon - lon_res/2
#             maxx = center_lon + lon_res/2
#             maxy = center_lat + lat_res/2
#             miny = center_lat - lat_res/2

#             geom = Polygon([
#                 (minx, miny),
#                 (minx, maxy),
#                 (maxx, maxy),
#                 (maxx, miny),
#                 (minx, miny),
#             ])

#             records.append({"aqi": int(round(val)), "geometry": geom})

#     return gpd.GeoDataFrame(records, crs="EPSG:4326")


# def save_geojson_to_postgis(geojson_path):
#     engine = create_engine(POSTGIS_CONN)
    
#     gdf = gpd.read_file(geojson_path)
#     gdf = gdf.rename(columns={"AQI": "aqi"})   # đúng tên cột
#     gdf.to_postgis(
#         "aqi_grid_point",
#         engine,
#         if_exists="replace",    # mỗi lần chạy sẽ cập nhật
#         index=False
#     )
#     print("Da luu AQI vector vao bang aqi_grid.")

# # =============================== MAIN =======================================

# def run_pipeline():

#     # 1. Lấy trạm WAQI AQI
#     stations = fetch_iqair_stations()
#     if stations.empty:
#         raise RuntimeError("Không có trạm WAQI nào!")
    
#     logger.info(f"WAQI stations count = {len(stations)}")

#     pts = np.array([[g.x, g.y] for g in stations.geometry])
#     vals = stations["aqi"].values.astype(float)

#     # 2. Tạo grid mịn
#     lons, lats = make_target_grid(BOUNDING_BOX, TARGET_RES_DEG)
#     logger.info(f"Grid: {len(lats)} x {len(lons)}")

#     # 3. Nội suy IDW AQI
#     aqi_grid = idw_interpolate(pts, vals, lons, lats)

#     # ---- Không xuất file ----
#     gdf = grid_to_geodataframe(aqi_grid, lons, lats)

#     # ---- Lưu trực tiếp vào PostGIS ----
#     engine = create_engine(POSTGIS_CONN)
#     gdf.to_postgis(
#         "aqi_grid_point",
#         engine,
#         if_exists="replace",
#         index=False
#     )

#     logger.info("DONE: Saved grid to PostGIS")
#     return True

# if __name__ == "__main__":
#     print(run_pipeline())


import os
import time
import logging
import numpy as np
import requests
import geopandas as gpd
from shapely.geometry import Polygon
from scipy.spatial import cKDTree
from sqlalchemy import create_engine

# =============================== CONFIG =====================================

# North, West, South, East (Đã điều chỉnh phù hợp với API WAQI: lat, lon, lat, lon)
BOUNDING_BOX = [21.375, 105.285352, 20.564283, 106.1]
OUT_DIR = "output"
os.makedirs(OUT_DIR, exist_ok=True)

# TOKEN WAQI CỦA BẠN
WAQI_TOKEN = "30abbb5da7af0f3d04d196d6e360a93f9e5ab525"
POSTGIS_CONN = "postgresql://postgres:postgres@localhost:5432/app_db"

TARGET_RES_DEG = 0.01   # ~1km grid
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("pipeline_v4_waqi")

# =============================== HELPERS ====================================

def fetch_waqi_stations(bbox):
    """
    Lấy toàn bộ trạm trong Bounding Box từ WAQI.
    API: /map/bounds/?latlng=south,west,north,east&token=...
    """
    north, west, south, east = bbox
    # WAQI yêu cầu format: south,west,north,east
    url = f"https://api.waqi.info/map/bounds/?latlng={south},{west},{north},{east}&token={WAQI_TOKEN}"
    
    try:
        res = requests.get(url).json()
        if res.get("status") != "ok":
            logger.error(f"WAQI API Error: {res}")
            return gpd.GeoDataFrame()

        data = res["data"]
        stations = []
        for item in data:
            try:
                # WAQI trả về AQI là chuỗi "-" nếu không có dữ liệu
                aqi_val = item["aqi"]
                if aqi_val == "-": continue
                
                stations.append({
                    "station_name": item.get("station", {}).get("name", "Unknown"),
                    "lat": float(item["lat"]),
                    "lon": float(item["lon"]),
                    "aqi": float(aqi_val)
                })
            except (ValueError, KeyError):
                continue

        if not stations:
            return gpd.GeoDataFrame()

        gdf = gpd.GeoDataFrame(
            stations,
            geometry=gpd.points_from_xy(
                [s["lon"] for s in stations],
                [s["lat"] for s in stations]
            ),
            crs="EPSG:4326"
        )
        return gdf
    except Exception as e:
        logger.error(f"Failed to fetch WAQI: {e}")
        return gpd.GeoDataFrame()

def make_target_grid(bbox, res_deg):
    north, west, south, east = bbox
    xs = np.arange(west, east + res_deg, res_deg)
    ys = np.arange(north, south - res_deg, -res_deg)
    return xs, ys

def idw_interpolate(points, values, grid_x, grid_y, power=2, k=6):
    tree = cKDTree(points)
    gx, gy = np.meshgrid(grid_x, grid_y)
    pts = np.vstack((gx.ravel(), gy.ravel())).T

    # Tránh lỗi nếu số lượng trạm ít hơn k
    k_actual = min(k, len(values))
    dists, idxs = tree.query(pts, k=k_actual)
    
    if idxs.ndim == 1:
        idxs = idxs[:, None]
        dists = dists[:, None]

    weights = 1 / (dists**power + 1e-12)
    interp = np.sum(weights * values[idxs], axis=1) / np.sum(weights, axis=1)
    return interp.reshape(gx.shape)

def grid_to_geodataframe(aqi_grid, lons, lats):
    nlat, nlon = aqi_grid.shape
    lon_res = lons[1] - lons[0]
    lat_res = lats[0] - lats[1]

    records = []
    for i in range(nlat):
        for j in range(nlon):
            val = aqi_grid[i, j]
            if np.isnan(val): continue

            center_lon = float(lons[j])
            center_lat = float(lats[i])

            minx, maxx = center_lon - lon_res/2, center_lon + lon_res/2
            miny, maxy = center_lat - lat_res/2, center_lat + lat_res/2

            geom = Polygon([(minx, miny), (minx, maxy), (maxx, maxy), (maxx, miny)])
            records.append({"aqi": int(round(val)), "geometry": geom})

    return gpd.GeoDataFrame(records, crs="EPSG:4326")

# =============================== MAIN =======================================

def run_pipeline():
    # 1. Lấy dữ liệu từ WAQI (Thay thế IQAir)
    logger.info("Fetching data from WAQI...")
    stations = fetch_waqi_stations(BOUNDING_BOX)
    
    if stations.empty:
        logger.error("Không lấy được dữ lệu trạm từ WAQI!")
        return False
    
    logger.info(f"Found {len(stations)} WAQI stations in Hanoi area.")

    pts = np.array([[g.x, g.y] for g in stations.geometry])
    vals = stations["aqi"].values.astype(float)

    # 2. Tạo grid
    lons, lats = make_target_grid(BOUNDING_BOX, TARGET_RES_DEG)
    
    # 3. Nội suy IDW
    logger.info(f"Interpolating IDW for {len(lats)}x{len(lons)} grid...")
    aqi_grid = idw_interpolate(pts, vals, lons, lats)

    # 4. Chuyển sang GeoDataFrame
    gdf = grid_to_geodataframe(aqi_grid, lons, lats)

    # 5. Lưu vào PostGIS
    try:
        engine = create_engine(POSTGIS_CONN)
        gdf.to_postgis(
            "aqi_grid_point",
            engine,
            if_exists="replace",
            index=False
        )
        logger.info("SUCCESS: Data pushed to PostGIS table 'aqi_grid_point'")
        return True
    except Exception as e:
        logger.error(f"PostGIS Error: {e}")
        return False

if __name__ == "__main__":
    run_pipeline()