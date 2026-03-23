#!/usr/bin/env python3
"""
pipeline_commune_avg.py
- Kết nối Postgres/PostGIS
- Tính aqi trung bình (zonal mean) từ bảng aqi_grid_point cho mỗi xã trong phuong_xa_ha_noi
- Lưu vào bảng aqi_commune_daily (commune_id, measure_date, aqi_avg)
- Giữ tối đa 7 ngày: xóa records cũ hơn 7 ngày gần nhất
Requires: psycopg2-binary
"""

import os
import sys
import logging
from datetime import date, timedelta, datetime
import psycopg2
from psycopg2.extras import execute_values

# cấu hình -- sửa theo môi trường
PG_CONN = os.environ.get("PG_CONN", "postgresql://postgres:postgres@localhost:5432/app_db")
AQI_GRID_TABLE = "aqi_grid_point"         # bảng lưới các điểm (geometry + thuộc tính 'aqi' hoặc chỉnh lại)
COMMUNE_TABLE = "phuong_xa_ha_noi"        # bảng giới hạn xã (polygon)
OUT_TABLE = "aqi_commune_daily"

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("pipeline_commune_avg")

def get_conn():
    return psycopg2.connect(PG_CONN)

def compute_and_store(measure_date: date = None):
    now = datetime.now()

    # ============================
    # 1. Chặn chạy trước 17:00
    # ============================
    # if now.hour < 17:
    #     logger.info("⏳ Bỏ qua: hiện tại %02d:%02d — chưa đến giờ cập nhật (17h).", 
    #                 now.hour, now.minute)
    #     return False

    # ============================
    # 2. Xác định ngày đo
    # ============================
    if measure_date is None:
        measure_date = date.today()

    logger.info("▶ Bắt đầu tính AQI xã ngày %s", measure_date.isoformat())

    # ============================
    # 3. Mở kết nối Postgres
    # ============================
    with get_conn() as conn:
        with conn.cursor() as cur:

            # ---- detect geometry column (aqi_grid_point) ----
            cur.execute("""
                SELECT f_geometry_column
                FROM geometry_columns
                WHERE f_table_schema='public' AND f_table_name=%s
                LIMIT 1;
            """, (AQI_GRID_TABLE,))
            row = cur.fetchone()
            grid_geom_col = row[0] if row else "geom"

            logger.info("Geometry column của bảng grid: %s", grid_geom_col)

            # ---- detect AQI column ----
            cur.execute("""
                SELECT column_name
                FROM information_schema.columns
                WHERE table_schema='public' AND table_name=%s AND column_name ILIKE 'aqi%%'
                LIMIT 1;
            """, (AQI_GRID_TABLE,))
            r2 = cur.fetchone()
            aqi_col = r2[0] if r2 else "aqi"

            logger.info("AQI column: %s", aqi_col)

            # ============================
            # 4. Tính trung bình theo xã
            # ============================
            sql = f"""
            WITH pts AS (
                SELECT g.* FROM public."{AQI_GRID_TABLE}" g
                WHERE g."{aqi_col}" IS NOT NULL
            ),
            avg_by_commune AS (
                SELECT
                    c.id AS commune_id,
                    AVG(p."{aqi_col}"::double precision) AS aqi_avg
                FROM public."{COMMUNE_TABLE}" c
                JOIN pts p ON ST_Intersects(c.geom, p."{grid_geom_col}")
                GROUP BY c.id
            )
            SELECT commune_id, aqi_avg FROM avg_by_commune;
            """

            cur.execute(sql)
            rows = cur.fetchall()
            logger.info("✔ Tính xong trung bình AQI cho %d xã", len(rows))

            # ============================
            # 5. Tạo bảng nếu chưa có
            # ============================
            cur.execute(f"""
            CREATE TABLE IF NOT EXISTS public."{OUT_TABLE}" (
                id SERIAL PRIMARY KEY,
                commune_id INTEGER NOT NULL,
                aqi_avg DOUBLE PRECISION NOT NULL,
                measure_date DATE NOT NULL,
                created_at TIMESTAMP DEFAULT now(),
                UNIQUE(commune_id, measure_date)
            );
            """)
            conn.commit()

            

            # ============================
            # 6. Chèn dữ liệu — upsert
            # ============================
            insert_sql = f"""
            INSERT INTO public."{OUT_TABLE}" (commune_id, aqi_avg, measure_date)
            VALUES %s
            ON CONFLICT (commune_id, measure_date)
            DO UPDATE SET 
                aqi_avg = EXCLUDED.aqi_avg,
                created_at = now();
            """

            data = [(cid, float(avg), measure_date) for cid, avg in rows]
            execute_values(cur, insert_sql, data)
            conn.commit()

            logger.info("✔ Lưu xong %d bản ghi vào %s", len(data), OUT_TABLE)

            # ============================
            # 7. Giữ lại 7 ngày gần nhất
            # ============================
            cur.execute(f"""
            DELETE FROM public."{OUT_TABLE}"
            WHERE measure_date < (
                SELECT MIN(measure_date) FROM (
                    SELECT DISTINCT measure_date
                    FROM public."{OUT_TABLE}"
                    ORDER BY measure_date DESC
                    LIMIT 7
                ) t
            );
            """)
            deleted = cur.rowcount
            conn.commit()

            logger.info("🧹 Dọn dữ liệu cũ: xóa %d dòng", deleted)

    logger.info("🎉 Pipeline hoàn tất.")
    return True


if __name__ == "__main__":
    try:
        compute_and_store()
        print("OK")
    except Exception as e:
        logger.exception("Pipeline failed: %s", e)
        sys.exit(1)
