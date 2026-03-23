class Config:
    # Định dạng: postgresql://username:password@localhost:5432/dbname
    SQLALCHEMY_DATABASE_URI = 'postgresql://postgres:postgres@localhost:5432/app_db'
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    # IQAIR_API_KEY = "c856a4bc-6288-40a5-9548-4a092919dc39"