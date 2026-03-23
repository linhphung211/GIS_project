from sqlalchemy import select, func
from extensions import db
from models import PhuongXaHaNoi, AQIGridPoint, AqiCommuneDaily
import json

class AirMapService:
    @staticmethod
    def get_aqi_grid_collection():
        # SQLAlchemy 2.0 style: dùng select() thay vì db.session.query()
        stmt = select(
            func.ST_AsGeoJSON(AQIGridPoint.geometry).label('geom'),
            AQIGridPoint.aqi
        )
        results = db.session.execute(stmt).all()

        features = []
        for r in results:
            features.append({
                "type": "Feature",
                "geometry": json.loads(r.geom),
                "properties": {
                    "aqi": r.aqi
                }
            })
            
        return {
            "type": "FeatureCollection",
            "features": features
        }

    @staticmethod
    def get_phuong_xa_geojson():
        # Sử dụng select() để lấy toàn bộ bản ghi dưới dạng GeoJSON
        # Lưu ý: ST_AsGeoJSON trên toàn bộ bảng thường trả về thuộc tính của row đó luôn
        stmt = select(func.ST_AsGeoJSON(PhuongXaHaNoi).label('geo'))
        results = db.session.execute(stmt).scalars().all()
        
        return [json.loads(geo_str) for geo_str in results]

    @staticmethod
    def get_7day_history(commune_id):
        # Refactor từ .query sang select()
        stmt = (
            select(AqiCommuneDaily)
            .filter_by(commune_id=commune_id)
            .order_by(AqiCommuneDaily.measure_date.desc())
            .limit(7)
        )
        
        # .scalars() giúp lấy trực tiếp danh sách các đối tượng AqiCommuneDaily
        results = db.session.execute(stmt).scalars().all()
        
        # Đảo ngược danh sách để có thứ tự thời gian tăng dần
        return [
            {"date": r.measure_date.strftime("%Y-%m-%d"), "aqi": r.aqi_avg} 
            for r in reversed(list(results))
        ]