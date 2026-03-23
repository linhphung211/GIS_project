from flask import Blueprint, jsonify
from services import AirMapService

map_bp = Blueprint('map', __name__)

@map_bp.route('/api/map/phuongxa', methods=['GET'])
def phuong_xa():
    return jsonify(AirMapService.get_phuong_xa_geojson())

@map_bp.route('/api/map/aqi_data', methods=['GET'])
def aqi_grid():
    return jsonify(AirMapService.get_aqi_grid_collection())

@map_bp.route('/api/map/commune/<int:commune_id>/7days', methods=['GET'])
def history(commune_id):
    return jsonify(AirMapService.get_7day_history(commune_id))