CREATE TABLE IF NOT EXISTS versiones_traza (
  version_id VARCHAR(64) PRIMARY KEY, aplicada TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
CREATE TABLE IF NOT EXISTS equipo_auditoria (
  auditoria_id CHAR(36) NOT NULL, login VARCHAR(24) NOT NULL,
  activo BOOLEAN NOT NULL CHECK(activo IN (0,1)),
  PRIMARY KEY(auditoria_id, login), INDEX(login,activo,auditoria_id),
  FOREIGN KEY(auditoria_id) REFERENCES auditorias(id),
  FOREIGN KEY(login) REFERENCES usuarios(login)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
