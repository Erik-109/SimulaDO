# Especificación de Requisitos del Sistema: Plataforma de Simulacros Interactivos para Docentes

Actúa como un desarrollador de software experto. Tu tarea es diseñar e implementar la arquitectura y lógica para una plataforma web de simulacros (exámenes) interactivos orientada a la preparación de docentes para concursos de Ascenso y Nombramiento.

A continuación, se detallan los requisitos funcionales, flujos de trabajo, estructuras de navegación y reglas de negocio para cada rol del sistema.

---

## 1. Autenticación y Control de Acceso (Login Único)

* **Formulario de Entrada Común (`/login`):**
  * Acceso unificado para Administradores y Docentes.
  * Campos de ingreso: Usuario y Contraseña.
* **Redirección por Rol:**
  * **Rol 1 (Administrador):** Redirección directa al Panel de Control de Administración (`/admin`).
  * **Rol 2 (Docente):** Redirección directa al Panel de Simulacros del Docente (`/docente`).
* **Seguridad:** Control de rutas protegidas según el rol del usuario autenticado.

---

## 2. Módulo de Administración (Panel de Control)

Menú lateral vertical navegable con tres secciones principales: **CONFIGURACIÓN**, **EXÁMENES** y **USUARIOS**.

### 2.1. Sección: Configuración
* Gestión exclusiva de las credenciales de la cuenta del Administrador.
* Permite modificar el nombre de usuario y la contraseña de acceso del administrador activo.

### 2.2. Sección: Exámenes
Muestra una tabla/lista general con los exámenes registrados y las siguientes columnas:
* **Nombre del Examen**
* **Fecha de Publicación**
* **Tiempo de Duración** (en minutos)
* **Concluido:** Indicador de estado de edición (`En Proceso de Creación` vs. `Concluido`).
* **Estado:** Indicador de disponibilidad (`Activo` vs. `Inactivo / Eliminado`).
* **Acciones:** Botón para ingresar al modo de **Edición del Examen**.

#### Pantalla de Edición y Creación de Examen
Al ingresar a crear o editar un examen, el administrador gestiona los siguientes datos:
1. **Atributos Generales del Examen:**
   * Interruptor/Botón para marcar el examen como **"Concluido"**.
   * Nombre del examen.
   * Estado (`Activo` / `Inactivo`).
   * Fecha de publicación.
   * Tiempo límite de resolución.
   * URL del PDF del Examen.
   * URL del PDF del Solucionario.
   * Descripción explicativa.
2. **Configuración de Puntajes y Constantes:**
   * Opción para definir el cálculo de puntaje bajo dos modalidades:
     * **A Nivel de Examen:** Asignar una constante fija multiplicadora para cada respuesta correcta del examen completo.
     * **A Nivel de Módulo:** Asignar una constante multiplicadora diferente por cada módulo/grupo de preguntas.
3. **Estructura de Contenido:**
   * **Agregar Módulo:** Agrupación temática de preguntas (ej. Conocimientos Pedagógicos, Razonamiento Lógico). Permite definir la constante de puntaje específica si la configuración lo requiere.
   * **Agregar Pregunta:** Asociada a un módulo específico.
   * **Agregar Alternativas:** Múltiples opciones por pregunta, permitiendo marcar explícitamente cuál es la respuesta correcta.

### 2.3. Sección: Usuarios y Asignación

#### Gestión de Perfiles
Muestra la lista de usuarios creados con las columnas: Nombres, Apellido Paterno, Apellido Materno, Especialidad/Nivel, Rol (1-Admin, 2-Docente), Estado (Activo/Inactivo) y opción de Editar.

* **Creación y Edición de Usuario:**
  * Formulario con: Nombres, Apellido Paterno, Apellido Materno, Celular (utilizado como nombre de usuario único para docentes), Especialidad/Nivel (ej. Inicial, Primaria, Secundaria), Rol y Estado.
  * Campo **Contraseña**: Definida obligatoriamente al crear la cuenta y editable para restablecimientos.

#### Flujos de Asignación de Exámenes
Sólo se pueden asignar exámenes que tengan los estados **`Concluido = Sí`** y **`Estado = Activo`**.

1. **Asignación Individual:**
   * Dentro de la ficha del docente, el administrador selecciona y asigna un examen específico de la lista de exámenes concluidos e activos.
2. **Asignación Masiva por Nivel/Especialidad:**
   * Herramienta de selección masiva que permite filtrar a todos los docentes pertenecientes a un mismo nivel o especialidad (ej. todos los de "Inicial") y asignarles un examen seleccionado en un solo paso.

---

## 3. Módulo de Docentes (Panel de Usuario)

### 3.1. Pantalla Principal del Docente
* **Cabecera:** Nombre completo del docente visible en la parte superior derecha junto con la opción de cerrar sesión.
* **Alternancia de Vista:** Botón de cambio de vista para listar los exámenes asignados en dos formatos:
  * **Vista de Tarjetas / Cuadros:** Contenedores gráficos individuales.
  * **Vista de Lista Detallada:** Tabla o lista resumida con filas explicativas.
* **Información en cada Examen:**
  * Nombre del simulacro.
  * Tiempo asignado.
  * Etiqueta de estado del intento: `Pendiente`, `En Proceso`, o `Finalizado`.

### 3.2. Ejecución y Control del Examen
* **Estado "Pendiente":** Presenta el botón **"Iniciar examen"**.
* **Estado "En Proceso":** Presenta el botón **"Continuar examen"**. Al ingresar, se ejecuta/mantiene un temporizador con cuenta regresiva en tiempo real acorde al tiempo total asignado.
* **Estado "Finalizado":** Presenta los botones **"Revisar Examen"** y **"Ver Resultados"**.

### 3.3. Reporte de Resultados y Recursos
Al hacer clic en **"Ver Resultados"**, la plataforma despliega:
1. **Resumen Estadístico del Intento:**
   * Cantidad de preguntas respondidas.
   * Cantidad de preguntas sin responder / en blanco.
   * Cantidad de respuestas correctas.
   * Cantidad de respuestas incorrectas.
2. **Cálculo del Puntaje Total:**
   * Muestra el puntaje obtenido calculado de forma automática:
     * Si la constante se definió por Examen: $Puntaje Total = Respuestas Correctas \times Constante del Examen$.
     * Si la constante se definió por Módulo: $Puntaje Total = \sum (Respuestas Correctas del Módulo \times Constante del Módulo)$.
3. **Enlaces a Recursos:**
   * Enlace/Botón directo para ver/descargar el **PDF del Examen**.
   * Enlace/Botón directo para ver/descargar el **PDF del Solucionario**.

---

## 4. Reglas de Negocio Principales

1. **Validación de Disponibilidad:** Un examen en estado `En Edición` o `Inactivo` jamás debe ser visible ni asignable a los docentes.
2. **Cierre Automático por Tiempo:** Si el temporizador de un examen en proceso llega a cero (`00:00`), el sistema debe enviar automáticamente las respuestas marcadas hasta ese momento y cambiar el estado del examen a `Finalizado`.
3. **Cálculo Dinámico de Calificación:** El sistema debe soportar tanto constantes globales por examen como constantes diferenciadas por módulo sin requerir recalcular manualmente los resultados.