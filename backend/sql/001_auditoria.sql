-- Ejecutar con npm run db:schema para incluir los catálogos del dominio.
CREATE TABLE IF NOT EXISTS roles (
  nombre VARCHAR(24) PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS permisos (
  codigo VARCHAR(32) PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS roles_permisos (
  rol VARCHAR(24) NOT NULL,
  permiso VARCHAR(32) NOT NULL,
  PRIMARY KEY (rol, permiso),
  FOREIGN KEY (rol) REFERENCES roles(nombre),
  FOREIGN KEY (permiso) REFERENCES permisos(codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS usuarios (
  login VARCHAR(24) PRIMARY KEY,
  nombre VARCHAR(48) NOT NULL,
  rol VARCHAR(24) NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  salt CHAR(64) CHARACTER SET ascii NOT NULL,
  digest CHAR(128) CHARACTER SET ascii NOT NULL,
  FOREIGN KEY (rol) REFERENCES roles(nombre),
  CHECK (activo IN (0,1)),
  CHECK (login REGEXP '^[a-z][a-z0-9._-]{2,23}$'),
  CHECK (CHAR_LENGTH(TRIM(nombre)) >= 4),
  CHECK (salt REGEXP '^[0-9a-f]{64}$' AND digest REGEXP '^[0-9a-f]{128}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- El índice del control coincide con targets en domain.cjs, comenzando en cero.
CREATE TABLE IF NOT EXISTS controles (
  id TINYINT UNSIGNED PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL UNIQUE,
  sistema ENUM('Windows','Linux') NULL,
  objetivo VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS auditorias (
  id CHAR(36) PRIMARY KEY,
  modo ENUM('Académico','Profesional') NOT NULL,
  organizacion VARCHAR(80) NOT NULL,
  servicio VARCHAR(80) NOT NULL,
  auditor VARCHAR(80) NOT NULL,
  autorizacion VARCHAR(140) NOT NULL,
  alcance VARCHAR(400) NOT NULL,
  muestreo VARCHAR(400) NOT NULL,
  periodo_inicio DATE NOT NULL,
  periodo_fin DATE NOT NULL,
  creada_por VARCHAR(24) NOT NULL,
  creada DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  actualizada DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  version_registro INT UNSIGNED NOT NULL DEFAULT 0,
  cerrada BOOLEAN NOT NULL DEFAULT FALSE,
  INDEX (actualizada),
  FOREIGN KEY (creada_por) REFERENCES usuarios(login),
  CHECK (periodo_inicio <= periodo_fin),
  CHECK (cerrada IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS pruebas (
  auditoria_id CHAR(36) NOT NULL,
  control_id TINYINT UNSIGNED NOT NULL,
  muestra VARCHAR(140) NOT NULL,
  criterio VARCHAR(180) NOT NULL,
  resultado VARCHAR(400) NOT NULL,
  justificacion VARCHAR(400) NOT NULL,
  dictamen ENUM('Cumple','Parcial','No cumple','No aplica') NOT NULL,
  comando VARCHAR(500),
  sla_total INT UNSIGNED,
  sla_cumplidos INT UNSIGNED,
  evaluador VARCHAR(24),
  PRIMARY KEY (auditoria_id, control_id),
  FOREIGN KEY (auditoria_id) REFERENCES auditorias(id),
  FOREIGN KEY (control_id) REFERENCES controles(id),
  FOREIGN KEY (evaluador) REFERENCES usuarios(login),
  CHECK ((control_id < 6 AND comando IS NULL) OR
         (control_id >= 6 AND comando IS NOT NULL AND CHAR_LENGTH(TRIM(comando)) >= 8)),
  CHECK ((control_id <> 3 AND sla_total IS NULL AND sla_cumplidos IS NULL) OR
         (control_id = 3 AND sla_total IS NOT NULL AND sla_cumplidos IS NOT NULL
          AND sla_total BETWEEN 1 AND 1000000 AND sla_cumplidos <= sla_total))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS hallazgos (
  auditoria_id CHAR(36) NOT NULL,
  numero INT UNSIGNED NOT NULL,
  control_id TINYINT UNSIGNED NOT NULL,
  responsable VARCHAR(140) NOT NULL,
  condicion VARCHAR(400) NOT NULL,
  criterio VARCHAR(400) NOT NULL,
  causa VARCHAR(400) NOT NULL,
  efecto VARCHAR(400) NOT NULL,
  recomendacion VARCHAR(400) NOT NULL,
  plan_verificacion VARCHAR(400) NOT NULL,
  impacto TINYINT UNSIGNED NOT NULL,
  probabilidad TINYINT UNSIGNED NOT NULL,
  vencimiento DATE NOT NULL,
  estado ENUM('Abierto','En proceso','Verificado','Verificación histórica') NOT NULL,
  PRIMARY KEY (auditoria_id, numero),
  UNIQUE (auditoria_id, numero, control_id),
  INDEX (estado, vencimiento),
  FOREIGN KEY (auditoria_id, control_id) REFERENCES pruebas(auditoria_id, control_id),
  CHECK (numero > 0 AND impacto BETWEEN 1 AND 5 AND probabilidad BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- Una evidencia puede preceder a la prueba. Solo las correcciones llevan hallazgo.
CREATE TABLE IF NOT EXISTS evidencias (
  auditoria_id CHAR(36) NOT NULL,
  numero INT UNSIGNED NOT NULL,
  control_id TINYINT UNSIGNED NOT NULL,
  archivo VARCHAR(255) NOT NULL,
  contenido MEDIUMBLOB NOT NULL,
  sha256 BINARY(32) NOT NULL,
  fuente VARCHAR(140) NOT NULL,
  descripcion VARCHAR(140) NOT NULL,
  fecha DATE NOT NULL,
  registrada_por VARCHAR(24),
  hallazgo_corregido INT UNSIGNED,
  verificada_por VARCHAR(24),
  PRIMARY KEY (auditoria_id, numero),
  UNIQUE (auditoria_id, control_id, sha256),
  UNIQUE (auditoria_id, hallazgo_corregido),
  FOREIGN KEY (auditoria_id) REFERENCES auditorias(id),
  FOREIGN KEY (control_id) REFERENCES controles(id),
  FOREIGN KEY (auditoria_id, hallazgo_corregido, control_id)
    REFERENCES hallazgos(auditoria_id, numero, control_id),
  FOREIGN KEY (registrada_por) REFERENCES usuarios(login),
  FOREIGN KEY (verificada_por) REFERENCES usuarios(login),
  CHECK (numero > 0 AND OCTET_LENGTH(contenido) BETWEEN 1 AND 5242880),
  CHECK (hallazgo_corregido IS NOT NULL OR verificada_por IS NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS informes (
  auditoria_id CHAR(36) PRIMARY KEY,
  conclusion VARCHAR(400) NOT NULL,
  elaborado_por VARCHAR(24),
  integrante VARCHAR(80),
  comparacion_1 VARCHAR(180),
  comparacion_2 VARCHAR(180),
  comparacion_3 VARCHAR(180),
  conexion_profesional VARCHAR(400),
  FOREIGN KEY (auditoria_id) REFERENCES auditorias(id),
  FOREIGN KEY (elaborado_por) REFERENCES usuarios(login),
  CHECK ((integrante IS NULL AND comparacion_1 IS NULL AND comparacion_2 IS NULL
          AND comparacion_3 IS NULL AND conexion_profesional IS NULL) OR
         (integrante IS NOT NULL AND comparacion_1 IS NOT NULL AND comparacion_2 IS NOT NULL
          AND comparacion_3 IS NOT NULL AND conexion_profesional IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS cronogramas (
  auditoria_id CHAR(36) PRIMARY KEY,
  inicio DATE NOT NULL,
  fin DATE NOT NULL,
  responsable VARCHAR(24),
  FOREIGN KEY (auditoria_id) REFERENCES auditorias(id),
  FOREIGN KEY (responsable) REFERENCES usuarios(login),
  CHECK (inicio <= fin)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- Las filas automáticas guardan identidad, ajustes y fechas reales.
-- El dominio calcula su avance, plazo por defecto, título, prioridad y fase.
CREATE TABLE IF NOT EXISTS actividades (
  auditoria_id CHAR(36) NOT NULL,
  codigo VARCHAR(24) NOT NULL,
  control_id TINYINT UNSIGNED,
  hallazgo INT UNSIGNED,
  responsable VARCHAR(24),
  supervisor VARCHAR(24),
  notas VARCHAR(400) NOT NULL DEFAULT '',
  inicio_base DATE,
  fin_base DATE,
  inicio DATE,
  fin DATE,
  inicio_real DATE,
  fin_real DATE,
  titulo VARCHAR(140),
  fase ENUM('Planificación','Trabajo de campo','Seguimiento','Resultados'),
  prioridad ENUM('Baja','Media','Alta','Crítica'),
  avance_manual TINYINT UNSIGNED,
  predecesora VARCHAR(24),
  PRIMARY KEY (auditoria_id, codigo),
  UNIQUE (auditoria_id, hallazgo),
  UNIQUE (auditoria_id, control_id),
  INDEX (responsable, fin),
  FOREIGN KEY (auditoria_id) REFERENCES cronogramas(auditoria_id),
  FOREIGN KEY (control_id) REFERENCES controles(id),
  FOREIGN KEY (auditoria_id, hallazgo) REFERENCES hallazgos(auditoria_id, numero),
  FOREIGN KEY (responsable) REFERENCES usuarios(login),
  FOREIGN KEY (supervisor) REFERENCES usuarios(login),
  FOREIGN KEY (auditoria_id, predecesora) REFERENCES actividades(auditoria_id, codigo),
  CHECK (responsable <> supervisor),
  CHECK (predecesora <> codigo AND predecesora <> 'C'),
  CHECK (fin_real IS NULL OR (inicio_real IS NOT NULL AND inicio_real <= fin_real)),
  CHECK ((inicio IS NULL AND fin IS NULL AND inicio_base IS NULL AND fin_base IS NULL) OR
         (inicio IS NOT NULL AND fin IS NOT NULL AND inicio_base IS NOT NULL AND fin_base IS NOT NULL
          AND inicio <= fin AND inicio_base <= fin_base)),
  CHECK ((control_id IS NOT NULL AND codigo = CONCAT('T',control_id+1) AND hallazgo IS NULL) OR
         (hallazgo IS NOT NULL AND codigo = CONCAT('H',hallazgo) AND control_id IS NULL) OR
         ((codigo IN ('P','R','C') OR codigo REGEXP '^M[1-9][0-9]*$') AND control_id IS NULL AND hallazgo IS NULL)),
  CHECK ((LEFT(codigo,1) = 'M' AND titulo IS NOT NULL AND fase IS NOT NULL AND prioridad IS NOT NULL
          AND inicio IS NOT NULL AND responsable IS NOT NULL AND avance_manual IS NOT NULL AND avance_manual <= 100) OR
         (LEFT(codigo,1) <> 'M' AND titulo IS NULL AND fase IS NULL AND prioridad IS NULL
          AND avance_manual IS NULL AND predecesora IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS reprogramaciones (
  auditoria_id CHAR(36) NOT NULL,
  numero INT UNSIGNED NOT NULL,
  actividad VARCHAR(24) NOT NULL,
  inicio_anterior DATE NOT NULL,
  fin_anterior DATE NOT NULL,
  inicio_propuesto DATE NOT NULL,
  fin_propuesto DATE NOT NULL,
  motivo VARCHAR(400) NOT NULL,
  solicitante VARCHAR(24) NOT NULL,
  fecha_solicitud DATE NOT NULL,
  estado ENUM('Pendiente','Aprobada','Rechazada') NOT NULL DEFAULT 'Pendiente',
  decidido_por VARCHAR(24),
  fecha_decision DATE,
  pendiente TINYINT GENERATED ALWAYS AS (CASE WHEN estado='Pendiente' THEN 1 END) STORED,
  PRIMARY KEY (auditoria_id, numero),
  UNIQUE (auditoria_id, actividad, pendiente),
  FOREIGN KEY (auditoria_id, actividad) REFERENCES actividades(auditoria_id, codigo),
  FOREIGN KEY (solicitante) REFERENCES usuarios(login),
  FOREIGN KEY (decidido_por) REFERENCES usuarios(login),
  CHECK (inicio_anterior <= fin_anterior AND inicio_propuesto <= fin_propuesto),
  CHECK ((estado='Pendiente' AND decidido_por IS NULL AND fecha_decision IS NULL) OR
         (estado<>'Pendiente' AND decidido_por IS NOT NULL AND fecha_decision IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS eventos (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  fecha DATETIME(3) NOT NULL,
  actor VARCHAR(24) NOT NULL,
  nombre_actor VARCHAR(48) NOT NULL,
  rol VARCHAR(24) NOT NULL,
  operacion VARCHAR(32) NOT NULL,
  accion VARCHAR(500) NOT NULL,
  auditoria_id CHAR(36),
  version_registro INT UNSIGNED,
  hallazgo INT UNSIGNED,
  evidencia INT UNSIGNED,
  actividad VARCHAR(24),
  control_id TINYINT UNSIGNED,
  UNIQUE (auditoria_id, version_registro),
  INDEX (auditoria_id, actor, operacion, hallazgo),
  FOREIGN KEY (actor) REFERENCES usuarios(login),
  FOREIGN KEY (rol) REFERENCES roles(nombre),
  FOREIGN KEY (auditoria_id) REFERENCES auditorias(id),
  FOREIGN KEY (auditoria_id, hallazgo) REFERENCES hallazgos(auditoria_id, numero),
  FOREIGN KEY (auditoria_id, evidencia) REFERENCES evidencias(auditoria_id, numero),
  FOREIGN KEY (auditoria_id, actividad) REFERENCES actividades(auditoria_id, codigo),
  FOREIGN KEY (control_id) REFERENCES controles(id),
  CHECK (auditoria_id IS NOT NULL OR (version_registro IS NULL AND hallazgo IS NULL
         AND evidencia IS NULL AND actividad IS NULL AND control_id IS NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS antecedentes_importados (
  auditoria_id CHAR(36) NOT NULL,
  numero INT UNSIGNED NOT NULL,
  fecha DATETIME(3) NOT NULL,
  autor_declarado VARCHAR(80) NOT NULL,
  accion VARCHAR(500) NOT NULL,
  PRIMARY KEY (auditoria_id, numero),
  FOREIGN KEY (auditoria_id) REFERENCES auditorias(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
