# Using geoalchemy2 0.18.4
from typing import Any, Optional
import datetime

from geoalchemy2.types import Geometry
from sqlalchemy import BigInteger, CheckConstraint, Column, Date, DateTime, Double, Index, Integer, PrimaryKeyConstraint, String, Table, Text, UniqueConstraint, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

class Base(DeclarativeBase):
    pass


class AqiCommuneDaily(Base):
    __tablename__ = 'aqi_commune_daily'
    __table_args__ = (
        PrimaryKeyConstraint('id', name='aqi_commune_daily_pkey'),
        UniqueConstraint('commune_id', 'measure_date', name='aqi_commune_daily_commune_id_measure_date_key')
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    commune_id: Mapped[int] = mapped_column(Integer, nullable=False)
    aqi_avg: Mapped[float] = mapped_column(Double(53), nullable=False)
    measure_date: Mapped[datetime.date] = mapped_column(Date, nullable=False)
    created_at: Mapped[Optional[datetime.datetime]] = mapped_column(DateTime, server_default=text('now()'))


# t_aqi_grid_point = Table(
#     'aqi_grid_point', Base.metadata,
#     Column('aqi', BigInteger),
#     Column('geometry', Geometry('POLYGON', 4326, 2, from_text='ST_GeomFromEWKT', name='geometry')),
#     Index('idx_aqi_grid_point_geometry', 'geometry', postgresql_using='gist')
# )


t_geography_columns = Table(
    'geography_columns', Base.metadata,
    Column('f_table_catalog', String),
    Column('f_table_schema', String),
    Column('f_table_name', String),
    Column('f_geography_column', String),
    Column('coord_dimension', Integer),
    Column('srid', Integer),
    Column('type', Text)
)


t_geometry_columns = Table(
    'geometry_columns', Base.metadata,
    Column('f_table_catalog', String(256, 'C')),
    Column('f_table_schema', String),
    Column('f_table_name', String),
    Column('f_geometry_column', String),
    Column('coord_dimension', Integer),
    Column('srid', Integer),
    Column('type', String(30))
)


# Thay thế phần t_aqi_grid_point bằng Class này:
class AQIGridPoint(Base):
    __tablename__ = 'aqi_grid_point'
    
    # Chúng ta "ép" cột geometry hoặc aqi làm primary_key trong code 
    # (không ảnh hưởng đến DB thật)
    geometry: Mapped[Any] = mapped_column(
        Geometry('POLYGON', 4326, 2, from_text='ST_GeomFromEWKT', name='geometry'), 
        primary_key=True  # Thêm cái này vào đây
    )
    aqi: Mapped[Optional[int]] = mapped_column(BigInteger)

    # Thêm index cho geometry nếu cần
    __table_args__ = (
        Index('idx_aqi_grid_point_geometry', 'geometry', postgresql_using='gist'),
    )


class PhuongXaHaNoi(Base):
    __tablename__ = 'phuong_xa_ha_noi'
    __table_args__ = (
        PrimaryKeyConstraint('fid', name='phuong_xa_ha_noi_pkey'),
    )

    fid: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    geom: Mapped[Optional[Any]] = mapped_column(Geometry('MULTIPOLYGON', 4326, 2, False, from_text='ST_GeomFromEWKT', name='geometry'))
    ma_xa: Mapped[Optional[str]] = mapped_column(String(80))
    ten_xa: Mapped[Optional[str]] = mapped_column(String(80))
    sap_nhap: Mapped[Optional[str]] = mapped_column(String(254))
    tru_so: Mapped[Optional[str]] = mapped_column(String(254))
    loai: Mapped[Optional[str]] = mapped_column(String(80))
    cap: Mapped[Optional[int]] = mapped_column(Integer)
    stt: Mapped[Optional[int]] = mapped_column(Integer)
    dtich_km2: Mapped[Optional[float]] = mapped_column(Double(53))
    dan_so: Mapped[Optional[int]] = mapped_column(Integer)
    matdo_km2: Mapped[Optional[float]] = mapped_column(Double(53))
    ma_tinh: Mapped[Optional[str]] = mapped_column(String(80))
    ten_tinh: Mapped[Optional[str]] = mapped_column(String(80))


class SpatialRefSys(Base):
    __tablename__ = 'spatial_ref_sys'
    __table_args__ = (
        CheckConstraint('srid > 0 AND srid <= 998999', name='spatial_ref_sys_srid_check'),
        PrimaryKeyConstraint('srid', name='spatial_ref_sys_pkey')
    )

    srid: Mapped[int] = mapped_column(Integer, primary_key=True)
    auth_name: Mapped[Optional[str]] = mapped_column(String(256))
    auth_srid: Mapped[Optional[int]] = mapped_column(Integer)
    srtext: Mapped[Optional[str]] = mapped_column(String(2048))
    proj4text: Mapped[Optional[str]] = mapped_column(String(2048))
