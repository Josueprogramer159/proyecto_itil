CREATE TABLE IF NOT EXISTS registros_itil (
 auditoria_id CHAR(36) NOT NULL, numero INT UNSIGNED NOT NULL,
 tipo VARCHAR(24) NOT NULL, practica TINYINT UNSIGNED, revision INT UNSIGNED,
 hallazgo INT UNSIGNED, evidencia INT UNSIGNED, autor VARCHAR(24), fecha DATETIME(3) NOT NULL,
 datos JSON NOT NULL, importado BOOLEAN NOT NULL DEFAULT FALSE,
 PRIMARY KEY(auditoria_id,numero), INDEX(auditoria_id,tipo,practica,numero),
 FOREIGN KEY(auditoria_id) REFERENCES auditorias(id),
 FOREIGN KEY(practica) REFERENCES practicas(id),
 FOREIGN KEY(practica,revision) REFERENCES criterios(practica,revision),
 FOREIGN KEY(auditoria_id,hallazgo) REFERENCES hallazgos(auditoria_id,numero),
 FOREIGN KEY(auditoria_id,evidencia) REFERENCES evidencias(auditoria_id,numero),
 FOREIGN KEY(autor) REFERENCES usuarios(login)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE IF NOT EXISTS registro_dimensiones (
 auditoria_id CHAR(36) NOT NULL, numero INT UNSIGNED NOT NULL, referencia TINYINT NOT NULL,
 PRIMARY KEY(auditoria_id,numero,referencia),
 FOREIGN KEY(auditoria_id,numero) REFERENCES registros_itil(auditoria_id,numero),
 FOREIGN KEY(referencia) REFERENCES dimensiones(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE IF NOT EXISTS registro_principios (
 auditoria_id CHAR(36) NOT NULL, numero INT UNSIGNED NOT NULL, referencia TINYINT NOT NULL,
 PRIMARY KEY(auditoria_id,numero,referencia),
 FOREIGN KEY(auditoria_id,numero) REFERENCES registros_itil(auditoria_id,numero),
 FOREIGN KEY(referencia) REFERENCES principios(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE IF NOT EXISTS registro_svc (
 auditoria_id CHAR(36) NOT NULL, numero INT UNSIGNED NOT NULL, referencia TINYINT NOT NULL,
 PRIMARY KEY(auditoria_id,numero,referencia),
 FOREIGN KEY(auditoria_id,numero) REFERENCES registros_itil(auditoria_id,numero),
 FOREIGN KEY(referencia) REFERENCES svc(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
