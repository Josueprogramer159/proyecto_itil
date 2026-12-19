# Operación de TRAZA ITIL

## Instalación local

Usa Node 24 o posterior, npm, OpenSSL para LAN y un servidor SQL con InnoDB y utf8mb4. Crea la base auditoria_itil y un usuario propio con acceso a ella. La instalación de desarrollo utiliza una base separada auditoria_itil_dev. Crea backend/.env con permisos 600 y define MYSQL_HOST, MYSQL_PORT, MYSQL_DATABASE, MYSQL_USER y MYSQL_PASSWORD. En local el host es 127.0.0.1 y el puerto habitual 3306. No guardes secretos en Git. TRAZA_SESSION_MINUTES admite de 5 a 1440 y vale 480 si se omite.

Ejecuta estos comandos desde la raíz.

```sh
npm run setup
npm run db:check
npm run db:schema
npm run db:schema:dev
npm start
```

Para una instalación anterior con MySQL usa la sección de actualización. Si solo dispones de SQLite histórico, detén los servidores y usa npm run db:migrate y npm run db:migrate:dev, cada uno con su archivo en backend/data/traza.sqlite y backend/data/development/traza.sqlite respectivamente. El destino debe estar vacío o contener la misma migración identificada por huella. No repitas la importación SQLite para actualizar una base MySQL en uso.

Producción se abre en [127.0.0.1](http://127.0.0.1:8787/). La primera cuenta se crea desde el servidor. Para acceso de red usa la dirección HTTPS que muestra la consola y comprueba la huella del certificado mediante un canal independiente. TRAZA_LOCAL_ONLY=1 restringe la instancia a localhost. Para desarrollo ejecuta npm run dev y npm run dev:vue en dos terminales y abre [Vite](http://127.0.0.1:5173/). No publiques Vite en red. Las sesiones viven en el proceso y se pierden al reiniciar. El acceso de formación usa /simulacion y trabaja con datos ficticios locales, sin acceso a la API.

## Actualización y recuperación

Detén escrituras. Exporta una copia de cada base a una ubicación privada con un nombre nuevo. Sustituye USUARIO y repite para auditoria_itil_dev. Sustituye mariadb-dump por mysqldump cuando corresponda.

```sh
umask 077
mariadb-dump -h 127.0.0.1 -u USUARIO -p --single-transaction --hex-blob auditoria_itil > "auditoria_itil-$(date +%Y%m%d-%H%M%S).sql"
npm run setup
node backend/sql/verify-upgrade.cjs --dev
node backend/sql/verify-upgrade.cjs
```

Los verificadores requieren las 15 tablas de la instalación previa y comparan huellas de filas antes y después. El instalador ejecuta 001 y los pasos 002–006 de backend/sql. versiones_traza registra cada paso adicional. Las DDL pueden confirmarse por separado. Si falla un paso, detén el despliegue, examina el error y prueba el reintento en una copia. Para revertir, importa el volcado en otra instancia aislada con la versión anterior, compara usuarios, expedientes, adjuntos y eventos y cambia la conexión solo tras validar. No restaures encima de la única copia. Las exportaciones SQL incluyen datos y hashes sin cifrar. Guarda copias cifradas fuera del equipo y verifica periódicamente la restauración.

## Operación por rol

- Administración abre el menú de cuenta, Usuarios, selecciona el expediente y concede o retira membresía con motivo. El creador y administración tienen acceso inherente. Asignar tareas no concede acceso. Los cambios de rol y permisos requieren justificación. Se pueden suspender operaciones de edición y revisión dentro del máximo de cada rol. Las reglas de segregación siguen siendo obligatorias.
- Auditoría registra el plan, el contexto de valor, las pruebas y los hallazgos. Revisión comprueba la corrección con evidencia nueva si no intervino en su registro. Lectura consulta los expedientes autorizados. El cierre mantiene el expediente en solo lectura. Finaliza el seguimiento que necesite nuevas anotaciones antes del cierre.
- Prácticas ITIL permite buscar por nombre, criterio o código y combinar filtros. Las prácticas 0–5 conservan su identidad. El laboratorio usa 6–17 y las adicionales 18–45 entran al cronograma al recibir prueba o evidencia. Las seis iniciales continúan en el alcance mínimo. Una práctica inactiva dentro del alcance solo admite exclusión justificada. Si tiene hallazgos, administración debe reactivarla para seguir evaluando. El procedimiento de verificación de prácticas ampliadas se guarda usando la columna existente de procedimiento/comando. En Configurar, administración publica una revisión con evidencia sugerida, peso 1–100 y dimensiones del criterio. El histórico de pruebas nuevas aparece en la tarjeta de práctica. No se reconstruyen revisiones que nunca se almacenaron.
- Evidencias acepta archivos de hasta 5 MiB. Selecciona o arrastra uno, indica fuente, fecha y prueba. Revisa el contenido antes de subirlo. La huella y el formato se comprueban al registrar y la descarga comprueba la huella. La previsualización usa un lienzo para la imagen o la primera página PDF. Las comprobaciones de formato no son un antivirus.
- En Valor y flujos documenta el contexto aplicable y clasifica hallazgos por dimensión, principio y actividad SVC. El flujo se identifica por su nombre. En Madurez elige prueba aplicable y evidencia de la misma práctica, define punto de partida, meta y nivel observado. Puedes preparar varias fichas y confirmar juntas. Los promedios usan la última medición local por práctica multiplicada por su peso, dividida por la suma de pesos medidos. Se excluyen las no aplicables y las ausentes se muestran como brecha de cobertura. No se convierte cumplimiento en madurez.
- En Mejora continua registra iniciativa, servicio del expediente, vínculos, visión, estado actual, objetivo y plan. Identifica un responsable y un supervisor diferentes, ambos autorizados. El responsable registra la implementación y su evidencia. El supervisor aporta medición, recurrencia y evidencia distinta tras la ventana de observación. El resultado es eficaz solo al alcanzar la meta en el sentido elegido y sin recurrencia. El responsable documenta continuidad. Las iniciativas vinculadas a un hallazgo permiten seguir su eficacia aparte de la corrección.
- En Gobernanza propone la decisión, política, justificación y autoridad. El supervisor designado aprueba o rechaza, y el responsable registra seguimiento. En Pruebas operativas documenta muestras específicas. Registra el incidente antes del problema. Los eventos operativos se mantienen separados de la bitácora.
- Referencias es una biblioteca común. Administración aporta la fuente verificable, versión, control, tipo de cobertura y justificación. El sistema comprueba el formato HTTPS. La revisión de la fuente y de los derechos de uso es humana. Ningún vínculo implica certificación.
- Informe permite elegir la salida original o una de las siete perspectivas ampliadas. Imprime desde el navegador y revisa la paginación. Cronograma conserva Excel, CSV, ICS y PDF. En Respaldos usa una frase independiente de al menos 12 caracteres. El formato v4 amplía el respaldo de expedientes con registros adicionales. Se siguen leyendo v1–3. Las copias importadas no prueban la identidad de sus autores ni computan como mediciones locales. Se requieren las cuentas referenciadas por el cronograma. El respaldo individual no sustituye al volcado SQL de usuarios, configuración, permisos y eventos.

## Comprobación

npm test cubre reglas y API. npm run test:browser requiere Firefox y una compilación reciente. npm run test:lan necesita una IPv4 privada. npm run test:migration requiere ambos archivos históricos de SQLite. Estas pruebas usan esquemas efímeros, requieren permisos para crearlos y retirarlos, y se ejecutan con una cuenta de pruebas cuando sea posible. npm run test:mysql valida restricciones dentro de una transacción que se revierte. No uses credenciales de administración de la base para el servicio habitual.

## Docker Compose local

Desde la raíz, solo para una instalación nueva sin archivo .env ni volumen previo, ejecuta `node backend/sql/docker-env.cjs`. Genera tres claves aleatorias independientes en .env con permisos 600 y rechaza sobrescribirlo. Compose lee este archivo en la raíz. backend/.env es exclusivo de la instalación nativa. Conserva una copia privada del .env de Docker junto a los respaldos protegidos. Regenerar claves no cambia las de una base ya inicializada.

```sh
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
docker compose logs --tail 50 app
```

Abre [TRAZA en Docker](http://127.0.0.1:8790/) o [la simulación](http://127.0.0.1:8790/simulacion). Usa la IP literal por la validación de Host. Puedes cambiar TRAZA_DOCKER_PORT en .env y repetir el arranque. La publicación está limitada al equipo local. Mantén el enlace a 127.0.0.1 para proteger el alta inicial.

MariaDB 11.2 usa su propio volumen mysql_data. El instalador crea y valida las tablas y catálogos al iniciar la aplicación. Los usuarios y las auditorías del servidor nativo no se copian automáticamente. Si vas a trasladar datos existentes, planifica la restauración antes de crear una cuenta nueva. Para detener y reanudar sin borrar datos usa `docker compose stop` y `docker compose start`. Evita `down -v`, que elimina los volúmenes.

Redis está disponible en la red interna. Las sesiones todavía se gestionan en Express. El perfil opcional proxy requiere aportar nginx/nginx.conf, certificados y configurar el origen autorizado antes de publicar el servicio.
