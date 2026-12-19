CREATE TABLE IF NOT EXISTS restricciones_rol (
 rol VARCHAR(24) NOT NULL, permiso VARCHAR(32) NOT NULL, habilitado BOOLEAN NOT NULL,
 PRIMARY KEY(rol,permiso), FOREIGN KEY (rol,permiso) REFERENCES roles_permisos(rol,permiso),
 CHECK(habilitado IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
