# TRAZA ITIL · ejecución del 18 de diciembre de 2026

## Etapa 0 · diagnóstico previo

Git contiene cambios locales en acceso, API, motor, scripts y archivos Docker, y eliminaciones de documentación y ejemplo de entorno. Se mantienen. Node 26.15, Express 5, Vue 3, Pinia, Vite y MariaDB 13.1.2 locales. npm test pasó antes de intervenir. Producción tenía dos cuentas y desarrollo una. Cada base tenía un expediente y cero evidencias.

|Hallazgo del informe|Archivo o módulo|Estado comprobado|Riesgo|Acción|
|---|---|---|---|---|
|Acceso global por rol|service, repository, app|Confirmado|Crítico|Equipo explícito por expediente, denegación y registro|
|Organización equivalente a equipo|auditorias.organizacion, team|Incorrecto|Alto|Es texto libre y team es directorio de cuentas activas|
|HTML dinámico|components, engine, globals|Confirmado|Alto|Sanitizar y separar eventos de atributos ejecutables|
|XSS explotable en todas las vistas|views, report, fields|No reproducible|Alto|Ya hay escape parcial, probar entradas de texto|
|Falta de CSRF y límites|app, service|Parcialmente confirmado|Alto|Ya exige origen, POST, JSON y token, limita fallos por login|
|Sesiones|service|Parcialmente confirmado|Medio|Token aleatorio por acceso, caducidad fija, revoca al cambiar rol|
|Secretos|compose y Dockerfile|Confirmado|Alto|Quitar valores por defecto y excluir datos del contexto|
|Contraseñas cortas|service, LoginPage|Confirmado|Alto|Reforzar altas, conservar hashes previos|
|Evidencias|audits, evidence|Parcialmente confirmado|Alto|Ya valida SHA-256, prefijo y tamaño, reforzar formato y acceso|
|Seis prácticas|domain en ambos extremos, 001, install, server, forms, views, report, model, sim|Confirmado|Alto|IDs reales 0 incidentes, 1 problemas, 2 cambios, 3 SLA, 4 configuración, 5 mejora. 6–17 son laboratorio. Preservar claves de pruebas, hallazgos, evidencias, eventos y T1–T18|
|SVC, dimensiones, principios y valor|SQL, dominio|Confirmado|Alto|Catálogos y relaciones independientes del Gantt|
|Madurez e historial|pruebas, stats|Confirmado|Alto|Versionar criterios y medir sin inferir del dictamen|
|CIR y eficacia|findings, schedule|Parcialmente confirmado|Alto|Hay seguimiento y revisión, falta observación de KPI|
|Prácticas especializadas y gobernanza|forms, auth|Parcialmente confirmado|Medio|Ya hay SLA, responsables y decisiones. Añadir registros específicos|
|Normas|SQL|Confirmado|Medio|Referencias revisadas sin equivalencias precargadas|
|Formatos faltantes|exports, backups, report|Incorrecto|Medio|Mantener CSV, ICS, Excel, impresión y .traza|
|Paneles avanzados|views, report|Confirmado|Medio|Indicadores e informes accesibles|
|N+1|service.list, loadAudit|Confirmado|Medio|Acotar lecturas y agrupar consultas|
|Cobertura de pruebas|test|Parcialmente confirmado|Alto|Ya hay Firefox, LAN, migración y roles. Ampliar aislamiento y catálogo|
|Portabilidad|sql, Docker|Requiere investigación adicional|Medio|Verificar en motores y contenedores disponibles|

## Plan y dependencias

1. Seguridad antes de ampliar datos. Autorización por creador, administrador o membresía activa. Sin grants automáticos a terceros. Revocación explícita, bitácora de denegaciones y validación en la API.
2. Catálogos versionados y referencias estables a controles históricos. Asociaciones SVC, dimensiones y principios son propuestas internas de TRAZA.
3. Evaluaciones inmutables por expediente y versión de criterio. Registro de mejora, verificación independiente y gobernanza dependen del equipo.
4. Registros operativos específicos por práctica, separados de la bitácora.
5. Componentes Vue, paneles, informes y pruebas de navegación sobre datos reales autorizados.
6. Mapeo normativo documentado, rendimiento y regresión final.

## Estrategia SQL

Antes de actualizar, exportar ambas bases con transacción consistente y BLOB hexadecimales a backend/data/backups con permisos privados. Ensayar sobre bases efímeras. Añadir tablas InnoDB utf8mb4 con claves hacia usuarios, auditorias y controles. Conservar registros y numeración originales. No reasignar controles. Verificar conteos, vínculos y huellas. Ante fallo detener el despliegue, conservar la base actual, restaurar el volcado en otra base y contrastar antes de cualquier cambio. El DDL no es transaccional. No hay borrado automático del esquema de usuario.

### Etapa 1 · acceso y presentación
- Nuevos 002_equipos.sql, upgrade.cjs, access.cjs, TeamPanel.vue y safe.js. equipo_auditoria une usuario y expediente, versiones_traza registra los pasos. Actualizados install, migrate, app, service, repository, audits, motor de interfaz, componentes, entradas Vue, Docker y pruebas.
- Administración asigna desde Usuarios con motivo. El creador conserva pertenencia. El rol sigue delimitando operaciones. Cambiar el responsable de una tarea no concede acceso. Solo usuarios autorizados reciben los datos del expediente.
- DOMPurify centraliza los 15 puntos de inserción en 14 componentes. Se retiran eventos inline y se limita la CSP. La dependencia tiene como única finalidad sanear HTML heredado. Referencias consultadas [autorización OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) y [prevención de XSS](https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html).
- CSP de Express, no de Vite. Persisten estilos en línea. Caducidad de sesiones mediante TRAZA_SESSION_MINUTES (5 a 1440, por defecto 480), token nuevo al autenticar. Altas y cambios desde 12 caracteres, no se reemplazan credenciales previas. Se corrigió una regresión de campos de formulario detectada en Firefox. Autenticación y LAN pasaron. Pendiente prueba de contenedores.

### Etapa 2 · catálogo y contexto
- shared/itil.json, 003_catalogo.sql, catalog.cjs y cambios en install, upgrade, domain, forms, report y views. Catálogos de prácticas, dimensiones, principios y SVC, relaciones de práctica y criterio_dimensiones. Seis vínculos por la PK histórica, sin reescritura. Procedimiento de verificación de controles 18–45 en el campo comando para mantener el esquema anterior. Se incorporan al alcance al usarlos, sin pedir captura de laboratorio. Las seis iniciales y laboratorio mantienen sus reglas.
- Contraste de nombres y grupos con [Atlassian y AXELOS, tabla 5.1](https://pages.eml.atlassian.com/rs/594-ATC-127/images/Atlassian_Axelos_ITIL4_Guide.pdf#page=10) y [referencia del término Change enablement](https://standards.iteh.ai/catalog/standards/iso/66f57c53-ec01-48ea-b0b3-3f77b0a972d6/iso-iec-ts-20000-11-2021). Traducciones, códigos, relaciones y contenido evaluable son internos de TRAZA. No acreditan certificación. Prueba de las cantidades 14/17/3, relaciones no vacías y prueba extendida correctas.

### Etapa 3 · evaluación, CIR y decisiones
- Nuevos 004_registros.sql, records.cjs, shared/records.json y options.json, RecordsPage.vue y stores/catalog.js. Cambios en repository, service, audits, domain, router, navegación, controles, backups y pruebas. registros_itil guarda una secuencia inmutable por expediente, con claves de evidencia, práctica, versión y hallazgo, campos específicos en JSON y enlaces registro_dimensiones, registro_svc y registro_principios.
- Madurez exige una prueba aplicable y evidencia de la práctica. CIR agrupa etapas 1–4 al crear, 5 al implementar, 6 al verificar y 7 al documentar continuidad. El supervisor independiente compara KPI y recurrencia, no se deduce eficacia de un archivo. Versiones previas de respaldos se abren, la versión 4 conserva registros como antecedentes importados.
- npm test pasó con nivel cero, rechazo de texto, nuevo control, recuperación e importación, independencia, observación y aprobación. Compilación Vue correcta. Las cuentas de responsables se comprueban contra el equipo al guardar.

### Etapa 4 · pruebas operativas
- shared/records.json, shared/options.json, records.cjs, RecordsPage.vue, router.js y nueva prueba practices.cjs. Cambio, evento operativo, incidente, problema, CI, continuidad, acuerdos y seguridad usan campos específicos y referencias al control y la evidencia en registros_itil. Se distingue el evento operativo del evento de bitácora. No se exige CAB. El identificador R enlaza evento, incidente y problema dentro del expediente. Son papeles de auditoría, no una CMDB operativa.
- Pasaron validación de las ocho fichas, relación incidente-problema, límites de satisfacción y RPO y compilación Vue. Los resultados de los simulacros y la exactitud de inventario dependen de los datos que aporte el auditor.

### Etapa 5 · Vue e indicadores
- Analytics.vue, shared/analytics.mjs, analytics.mjs de prueba y actualizaciones en ControlsPage, FindingsPage, EvidencePage, HomePage, ReportPage, styles, app, paquete Vue y E2E. Sin DDL. Web nativa para acciones, gráficos de progreso y mapa de calor. PDF.js se importa al solicitar vista previa para dibujar el contenido en canvas sin enlazar el PDF al DOM. El worker y el módulo PDF aumentan la descarga al abrir esa función.
- Compilación correcta con advertencias Vite por importaciones estáticas y dinámicas y tamaño del módulo PDF. Pruebas de cálculo con pesos, mediciones incompletas, exclusiones y divisiones por cero correctas. La paginación del ejecutivo depende del navegador y del volumen de texto.

### Etapa 6 · referencias, permisos y rendimiento
- Nuevos backend/sql/005_referencias.sql y 006_permisos.sql, backend/src/standards.cjs, frontend-vue/src/components/audits/StandardsPage.vue y admin/Permissions.vue. Las tablas normas, controles_norma y mapeos enlazan referencia, práctica y autor. restricciones_rol depende del par existente de roles_permisos. Administración puede suspender y restituir operaciones con motivo dentro del límite original. Las fuentes y su aplicabilidad requieren revisión humana.
- Cambios en access.cjs, service.cjs, repository.cjs, records.cjs, schedule.cjs, AdminPage.vue y pruebas. Lectura por lotes de hasta 100 expedientes. El volumen de los adjuntos incluidos en la respuesta sigue afectando al consumo de memoria. Falta una prueba de carga representativa.
- Nuevos backend/sql/verify-upgrade.cjs y OPERACION.md. Para iniciar después de la actualización ejecuta TRAZA_LOCAL_ONLY=1 npm start desde la raíz. Consulta [instalación, migración, recuperación y guía por rol](OPERACION.md) para el detalle de todas las etapas.

### Cierre de verificación local · 18 de diciembre de 2026

Se hicieron dos pasadas de verificación por base en MariaDB 13.1.2. Se compararon huellas de 11 tablas de negocio y se ensayó la restauración de los dos volcados en bases aisladas, contrastando las 16 tablas anteriores. No se detectaron diferencias. Las copias anteriores a la actualización están en backend/data/backups con permisos 0600, excluidas de Git y sin cifrar.

|Base|Tablas actuales|Usuarios|Expedientes|Actividades|Eventos|Prácticas|Criterios|
|---|---:|---:|---:|---:|---:|---:|---:|
|auditoria_itil|35|2|1|9|38|34|34|
|auditoria_itil_dev|35|1|1|9|4|34|34|

No había evidencias adjuntas en esos expedientes. Se probó la integridad con muestras aisladas. No se insertaron expedientes de demostración en producción.

- Pasaron npm run build, npm test, npm run test:mysql, npm run test:lan, npm run test:migration y npm run test:browser. Se corrigió también una declaración duplicada en la prueba. Firefox cubrió filtrado, salida de informes en pantalla, madurez, rechazo de respaldo truncado, arrastre de PNG y PDF, previsualización, correcciones y simulación. Se verificó /api/status en 5173, 8786 y 8787. Esta ejecución local no habilitó el puerto LAN.
- Pendientes de validación externa quedan MySQL 8, MariaDB 11.2, ejecución de Docker y proxy opcional, otro dispositivo físico y paginación impresa. Compose pasó la validación de configuración con secretos temporales. Las ocho fichas tienen pruebas de reglas, sin recorrido exhaustivo de cada formulario en todos los navegadores.
- El catálogo parte de un criterio por práctica y revisión. Pesos, niveles, criticidades y asociaciones iniciales son propuestas que debe revisar la organización. Las relaciones base se mantienen en shared/itil.json y SQL. La configuración visual cubre revisiones del criterio y sus dimensiones. No hay rotación periódica del token dentro de una sesión ni análisis antivirus. La revocación impide nuevas lecturas y no retira copias ya descargadas.
