-- Runs once on fresh Postgres init (docker-entrypoint-initdb.d).
-- The main `condo` database is created via POSTGRES_DB; the address-service
-- app needs its own database on the same server.
CREATE DATABASE "address-service";
