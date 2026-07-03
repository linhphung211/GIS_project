import time
import subprocess
import datetime
import os
import sys

# ===============================
# CẤU HÌNH (TƯƠNG THÍCH WSL / LINUX)
# ===============================

# Tự động lấy thư mục hiện hành của script này
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Tự động sử dụng môi trường Python hiện tại (system hoặc venv)
PYTHON_EXE = sys.executable

# Trỏ tự động đến các file cùng thư mục
SCRIPT_WAQI = os.path.join(BASE_DIR, "waqi_aqi_pipeline.py")
SCRIPT_COMMUNE = os.path.join(BASE_DIR, "pipeline_commune_avg.py")
LOG_FILE = os.path.join(BASE_DIR, "aqi_log.txt")

INTERVAL = 300  # 300 giây = 5 phút


# ===============================
# HÀM LOG (GHI LỊCH SỬ CHẠY)
# ===============================
def write_log(msg: str):
    with open(LOG_FILE, "a", encoding="utf-8") as f:
        f.write(f"[{datetime.datetime.now()}] {msg}\n")


# ===============================
# HÀM CHẠY PYTHON PIPELINE
# ===============================
def run_pipeline():
    try:
        write_log("BẮT ĐẦU chạy pipeline WAQI (Nội suy không gian)...")
        subprocess.run([PYTHON_EXE, SCRIPT_WAQI], check=True)
        write_log("✔ HOÀN TẤT pipeline WAQI!")

        write_log("BẮT ĐẦU chạy pipeline Commune (Tính trung bình phường/xã)...")
        subprocess.run([PYTHON_EXE, SCRIPT_COMMUNE], check=True)
        write_log("✔ HOÀN TẤT pipeline Commune!")
        
    except subprocess.CalledProcessError as e:
        write_log(f"❌ LỖI PROCESS (Tiến trình bị dừng): {e}")
    except Exception as e:
        write_log(f"❌ LỖI HỆ THỐNG: {e}")


# ===============================
# VÒNG LẶP VÔ HẠN
# ===============================
if __name__ == "__main__":
    write_log("==== KHỞI ĐỘNG SCRIPT AQI ====")

    while True:
        run_pipeline()
        write_log(f"Đợi {INTERVAL} giây để chạy lại...")
        time.sleep(INTERVAL)
