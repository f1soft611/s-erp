CREATE TABLE tb_migration_probe AS SELECT current_setting('lock_timeout') AS lock_timeout;
