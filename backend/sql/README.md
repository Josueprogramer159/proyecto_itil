# Esquema de TRAZA ITIL

Desde la raíz, con las credenciales en backend/.env, usa `npm run db:check`, `npm run db:schema` y `npm run test:mysql`. El instalador requiere la base auditoria_itil ya creada. Se probó con MariaDB 13.1.2. Las tablas usan InnoDB y utf8mb4.

El instalador crea tablas ausentes y carga catálogos vacíos. Puede repetirse. El DDL realiza confirmaciones implícitas, por lo que un fallo puede dejar una instalación parcial. Para cambiar tablas existentes se necesita una migración posterior. La prueba usa datos temporales y ROLLBACK.

## Relaciones principales

- Cada usuario tiene un rol. roles_permisos vincula roles y permisos por operación del backend.
- auditorias contiene el plan, el periodo evaluado y la versión del expediente. Cada expediente admite un cronograma de ejecución y un informe.
- pruebas vincula auditorías con controles. Los índices de controles van de 0 a 17 y el control 3 contiene las mediciones del SLA. Cada hallazgo requiere una prueba.
- evidencias guarda bytes originales y SHA-256 binario. Puede haber evidencia antes del dictamen. Una corrección identifica un único hallazgo de la misma auditoría y control. La cuenta verificadora local se registra en verificada_por.
- actividades pertenece a cronogramas. P, T1…T18, H1…, R y C identifican actividades automáticas. M1… identifica las manuales. La predecesora debe existir en el mismo cronograma. reprogramaciones conserva cada solicitud y permite una sola pendiente por actividad.
- eventos guarda la identidad y el rol al momento de cada acción. Los accesos y acciones de cuenta no incrementan la versión del expediente. antecedentes_importados conserva el historial externo sin atribuirlo a cuentas autenticadas.

## Operación y migración

Express utiliza exclusivamente MySQL. Producción usa `auditoria_itil`. Desarrollo usa `auditoria_itil_dev` con las mismas credenciales y se prepara con `npm run db:schema:dev`. Las sesiones son temporales. La simulación permanece en IndexedDB. Los PDF, los firmantes, el avance, el riesgo y el cumplimiento se calculan a partir de los datos del expediente.

1. Detén los servidores que escriben en SQLite. Conserva los archivos en `backend/data/traza.sqlite` y `backend/data/development/traza.sqlite`. Si existen ambos, puedes ensayar con `npm run test:migration`. Las pruebas de integración requieren permisos para crear y eliminar bases temporales.
2. Ejecuta `npm run db:migrate` para producción y `npm run db:migrate:dev` para desarrollo. Cada comando copia su archivo en el subdirectorio backups del mismo entorno y comprueba su integridad. SQLite se abre en modo de solo lectura. Las bases de destino deben estar vacías de usuarios, auditorías y eventos.
3. El instalador prepara el esquema y los catálogos. La carga de datos de cada entorno se confirma en una transacción independiente tras comparar usuarios, hashes, eventos y expedientes reconstruidos. La tabla técnica migraciones guarda la huella del origen. Si ya se migró, repetir el comando con el mismo contenido omite la carga. Si cambió el origen, se cancela.
4. Inicia Express y vuelve a iniciar sesión. Si la migración falla, revisa el error antes de iniciar. La aplicación evita abrir una base sin migrar mientras exista el archivo SQLite de ese entorno. Las copias SQLite no reciben cambios posteriores.

Se preservan UUID y horas UTC con milisegundos. Los números de hallazgo y evidencia empiezan en 1. Se usa el cronograma inicial del dominio para expedientes antiguos que carecían de él. Si un evento antiguo de cuenta no registraba rol, se toma el rol del usuario durante la migración. Los respaldos importados necesitan que existan las cuentas referenciadas en el cronograma. La aplicación rechaza la importación si faltan cuentas, sin crear usuarios automáticamente.

## Respaldo posterior

Con una cuenta autorizada y desde un directorio privado fuera del proyecto, crea una exportación consistente. Sustituye USUARIO por el usuario local. El cliente pedirá la contraseña. Usa un nombre de archivo nuevo para cada copia.

```bash
umask 077
mariadb-dump -h 127.0.0.1 -P 3306 -u USUARIO -p --single-transaction --hex-blob auditoria_itil > "auditoria_itil-$(date +%Y%m%d-%H%M%S).sql"
```

Repite para desarrollo si es necesario. Cifra las exportaciones, custódialas fuera del servidor y prueba su restauración en una base distinta. Una copia .traza contiene un expediente y no sustituye el respaldo de cuentas, permisos y eventos.
