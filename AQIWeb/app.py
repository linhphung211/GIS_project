from flask import Flask
from extensions import db
from config import Config
from routes import map_bp
from flask_cors import CORS  # Import thư viện

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # 1. Khởi tạo db với app

    CORS(app)
    db.init_app(app)

    # 2. Đăng ký Blueprint
    app.register_blueprint(map_bp)

    # 3. Nạp cấu trúc database (Reflection)
    with app.app_context():
        # Lệnh này sẽ quét toàn bộ DB và điền các cột vào các Class ở models.py
        db.reflect()
        
    return app

if __name__ == '__main__':
    app = create_app()
    app.run(debug=True)