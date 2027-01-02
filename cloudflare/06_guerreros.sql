-- MIGRACIÓN DE UNA SOLA VEZ, después de 05_misiones.sql.
-- Antes de ejecutar, revisar PRAGMA table_info(invasion_records) y
-- PRAGMA table_info(invasion_profile_runs). Si hero_name ya existe, omitir
-- el ALTER de esa tabla. No se eliminan tablas, triggers, registros ni XP.
ALTER TABLE invasion_records ADD COLUMN hero_name TEXT
 CHECK(hero_name IN ('Aster','Nerea','Talos','Selene','Orion'));
ALTER TABLE invasion_profile_runs ADD COLUMN hero_name TEXT
 CHECK(hero_name IN ('Aster','Nerea','Talos','Selene','Orion'));
-- Las filas anteriores conservan character. Para leer el guerrero real:
-- COALESCE(hero_name,character). La columna anterior tiene un CHECK antiguo
-- de dos nombres y se conserva como campo de compatibilidad.
