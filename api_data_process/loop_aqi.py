import time
import subprocess
import datetime

# ===============================
# CẤU HÌNH
# ===============================

PYTHON_EXE = r"C:\Users\linh\AppData\Local\Programs\Python\Python311\python.exe"
SCRIPT = r"D:\GISProject\api_data_process\waqi_aqi_pipeline.py"
INTERVAL = 300  # 300 giây = 5 phút (bạn có thể đổi)

LOG_FILE = r"D:\GISProject\api_data_process\aqi_log.txt"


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
        write_log("BẮT ĐẦU chạy pipeline...")
        subprocess.run([PYTHON_EXE, SCRIPT], check=True)
        write_log("✔ HOÀN TẤT pipeline thành công!")
    except Exception as e:
        write_log(f"❌ LỖI pipeline: {e}")


# ===============================
# VÒNG LẶP VÔ HẠN
# ===============================
if __name__ == "__main__":
    write_log("==== KHỞI ĐỘNG SCRIPT AQI ====")

    while True:
        run_pipeline()
        write_log(f"Đợi {INTERVAL} giây để chạy lại...")
        time.sleep(INTERVAL)
