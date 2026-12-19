# Índice de decisiones

Cada decisión de la ex constitución (`new-design.md` §2) vive, con su texto original, en el archivo de su tema. **D** mayúscula = decisión de base; **no reabrir** D1, D2, D8, D10 (D9 tiene la excepción de paths). **d** minúscula = decisión menor, vetable por el dueño. Hay dos `d54` distintas (toolbar/card de persona y franjas del día). Al agregar una decisión nueva, usar el siguiente número libre y sumarla acá.

| Id | Decisión | Archivo |
|---|---|---|
| D1 | Single-tenant | [overview.md](overview.md) |
| D2 | Patrón de datos: Services + Eloquent directo. | [../system/conventions.md](../system/conventions.md) |
| D3 | Disponibilidad manual por franjas (reemplazada por d63) | [availability.md](availability.md) |
| D4 | Especialidades catalogadas | [professionals.md](professionals.md) |
| D5 | Cancelación | [appointments.md](appointments.md) |
| D6 | Al cancelar se borra la reserva | [appointments.md](appointments.md) |
| D7 | Estados de la reserva | [appointments.md](appointments.md) |
| D8 | Sin mails | [overview.md](overview.md) |
| D9 | Idioma | [../system/conventions.md](../system/conventions.md) |
| D10 | Roles y entidades separados | [overview.md](overview.md) |
| d11 | Validación | [availability.md](availability.md) |
| d12 | Borrado | [availability.md](availability.md) |
| d13 | Registro de paciente | [patients.md](patients.md) |
| d14 | Redirección post-login (reemplaza el d14 de DESIGN.md) | [pages.md](pages.md) |
| d15 | Vista calendario | [pages.md](pages.md) |
| d16 | Cargar un bloque corto (classic) | [availability.md](availability.md) |
| d17 | Zona horaria | [overview.md](overview.md) |
| d18 | Búsqueda de profesionales | [professionals.md](professionals.md) |
| d19 | Turnos próximos (ajustado por la demo) | [pages.md](pages.md) |
| d20 | Duración de turno por professional | [availability.md](availability.md) |
| D21 | Relación professional–paciente explícita | [patients.md](patients.md) |
| d21 | Alta manual del vínculo | [patients.md](patients.md) |
| d22 | Mis pacientes (UI) | [patients.md](patients.md) |
| d23 | Entrada de producto | [pages.md](pages.md) |
| d24 | Wizard Reservar turno | [appointments.md](appointments.md) |
| d25 | Programar horarios (N×M) (eliminado por d63) | [availability.md](availability.md) |
| d26 | Asignar (professional) | [appointments.md](appointments.md) |
| d27 | Perfiles (solo modales) | [professionals.md](professionals.md) |
| d28 | Semanal / Mensual y Lista / Calendario | [pages.md](pages.md) |
| d29 | Feedback | [pages.md](pages.md) |
| d30 | Controles de hora | [pages.md](pages.md) |
| D31 | Huecos calculados, reserva persistida | [availability.md](availability.md) |
| d32 | Admin y franjas | [availability.md](availability.md) |
| d33 | Historial de turnos (paciente) | [appointments.md](appointments.md) |
| d34 | Catálogo de especialidades (super_admin) | [staff.md](staff.md) |
| d35 | Alta admin lista primero | [staff.md](staff.md) |
| d36 | Catálogos admin (chrome unificado) | [staff.md](staff.md) |
| d37 | Administradores vs Pacientes | [staff.md](staff.md) |
| d38 | Especialidad de la reserva | [appointments.md](appointments.md) |
| d39 | Oferta al paciente: un hueco por día civil (reemplazada por d91) | [availability.md](availability.md) |
| d40 | Obras sociales | [health-insurances.md](health-insurances.md) |
| d41 | Toolbar + modal de filtros | [pages.md](pages.md) |
| d42 | Línea de tiempo del professional (staff, modal) | [availability.md](availability.md) |
| d43 | Timeline en Mi agenda + bloques clicables | [availability.md](availability.md) |
| d44 | Cargar en modal | [availability.md](availability.md) |
| d45 | Booking unificado (patient, professional, staff) | [appointments.md](appointments.md) |
| d46 | Huecos libres en la timeline (Mi agenda y staff) | [availability.md](availability.md) |
| d47 | Cirugías aparte de reservas (staff + portal own) | [surgeries.md](surgeries.md) |
| d48 | Horario del sanatorio | [availability.md](availability.md) |
| d49 | Buscador search-first (staff + professional; ex «Historial») | [appointments.md](appointments.md) |
| d50 | Un solo modal de turno y fichas unificadas | [appointments.md](appointments.md) |
| d51 | Reprogramar turno y cirugía | [appointments.md](appointments.md) |
| d52 | Atendida / Ausente en cirugías | [surgeries.md](surgeries.md) |
| d53 | Home staff (admin / super_admin) | [staff.md](staff.md) |
| d54 | Franjas del día: ver, editar y borrar (edición eliminada por d63) | [availability.md](availability.md) |
| d54 | Toolbar compacta y card de persona | [pages.md](pages.md) |
| d55 | Ficha de professional con identidad propia y cuenta opcional | [professionals.md](professionals.md) |
| d56 | Domicilio y número de afiliado del paciente | [patients.md](patients.md) |
| d57 | Configuración ordenada y terminada | [staff.md](staff.md) |
| d58 | Breadcrumbs en lugar de título + subtítulo | [pages.md](pages.md) |
| d59 | Mi agenda = misma vista que «Ver agenda» staff | [availability.md](availability.md) |
| d60 | Rediseño del wizard Programar (eliminado por d63) | [availability.md](availability.md) |
| d61 | Cirugías y turnos del mismo profesional no se pisan | [availability.md](availability.md) |
| d62 | Agenda semanal y agenda staff en página | [availability.md](availability.md) |
| d63 | Horario semanal con excepciones (reemplaza D3) | [availability.md](availability.md) |
| d64 | Componente Agenda único (sin flechas de día) | [availability.md](availability.md) |
| d65 | Mis turnos con el componente Agenda | [pages.md](pages.md) |
| d66 | Turno vs sobreturno y permisos (asignar desde Mis pacientes) | [appointments.md](appointments.md) |
| d67 | Listados de personas: vistas Lista y Tabla | [pages.md](pages.md) |
| d68 | La agenda muestra la semana si tiene espacio, el día si no | [availability.md](availability.md) |
| d71 | Todos los listados son tablas con Ver y Acciones | [pages.md](pages.md) |
| d72 | Todos los listados paginados en el servidor (25 por página) | [pages.md](pages.md) |
| d73 | Buscadores: X para limpiar dentro del campo y «Refinar búsqueda» en drawer | [pages.md](pages.md) |
| d74 | Mis pacientes busca solo vinculados; Vincular paciente en modal | [patients.md](patients.md) |
| d75 | Tablas: «Info» en vez de «Ver» y Acciones en drawer | [pages.md](pages.md) |
| d76 | Fichas de paciente y profesional en bloques compactos | [pages.md](pages.md) |
| d77 | Flujo de reserva del paciente: Confirmar y Listo | [appointments.md](appointments.md) |
| d79 | Buscadores y listados con paso previo «¿Cómo querés buscar?» | [pages.md](pages.md) |
| d80 | Tablas en el teléfono como lista de cards con drawer de datos y acciones | [pages.md](pages.md) |
| d81 | Paso previo: ícono y título; texto directo a la tabla, selección en su propio paso | [pages.md](pages.md) |
| d82 | Sanatorio con la UX de «Configurar horarios» (tabs, semana de un vistazo, editores) | [availability.md](availability.md) |
| d83 | Buscador del paciente: Mis turnos y Mis cirugías (reemplaza Historial de turnos) | [appointments.md](appointments.md) |
| d84 | Home staff solo con cirugías (sin turnos del día) | [staff.md](staff.md) |
| d85 | Mis turnos del paciente también muestra sus cirugías programadas | [appointments.md](appointments.md) |
| d86 | Una sola obra social por paciente (columna), afiliado/credencial, correo solo con cuenta, nacimiento sin hora | [patients.md](patients.md) |
| d87 | «Mi perfil» en lectura con Editar; permisos y jerarquía de edición de datos básicos / sensibles (perfil y fichas) | [permissions.md](permissions.md) |
| d88 | Altas de staff sin contraseña: invitación por mail con enlace de un solo uso para crearla | [permissions.md](permissions.md) |
| d89 | «Crear cuenta» desde la ficha de un paciente sin cuenta (pide el correo si falta) e invitación | [permissions.md](permissions.md) |
| d91 | «Configurar agenda»: duración del turno y turnos que ve el paciente por día (N más tempranos) | [availability.md](availability.md) |
| d92 | Las acciones de página salen del heading: una fila de acciones dentro del shell, arriba del contenido | [pages.md](pages.md) |
| d93 | El profesional no tiene Calendario de cirugías (sus cirugías ya están en Mi agenda): solo listados y programar; en la sidebar del admin «Cirugías» es un acordeón con Calendario como primer hijo | [surgeries.md](surgeries.md) |
| d94 | Horarios con varias franjas: el sanatorio y el «Otro horario» (agenda y sanatorio) admiten varias franjas por día; «No atiende / Cerrado» es siempre el día completo; los editores sin «Volver» | [availability.md](availability.md) |
| d95 | Día con «No atiende» (todo el día) en la agenda: se ve entero naranja, sin slots ni sobreturnos, y el backend rechaza sobreturnos ese día | [availability.md](availability.md) |
| d96 | «Hoy» y toda validación de fecha usan la hora de Buenos Aires: `APP_TIMEZONE` pasa a tener por defecto `America/Argentina/Buenos_Aires` (antes UTC) y el frontend calcula hoy/ahora con `Intl` en esa zona | [overview.md](overview.md) |
| d97 | Excepciones en todos lados: «No atiende» naranja y día del sanatorio cerrado verde en todos los calendarios y timelines, sin slots ni sobreturnos al reprogramar/asignar | [availability.md](availability.md) |
| d98 | El horario del sanatorio es la autoridad máxima: no se cargan horarios ni excepciones de un profesional en días (ni fuera de las franjas) en que el sanatorio está cerrado | [availability.md](availability.md) |
| d99 | Mails con la identidad del portal: tema azul `#0f55b4` con logo + nombre, textos en español (`lang/es.json`, incluido «Recuperar contraseña») y la invitación de alta con texto distinto para paciente, profesional («Dr./Dra.» según género) y staff | [permissions.md](permissions.md) |
| d100 | Un sobreturno que se mueve o se cancela libera su franja corta: no quedan franjas sueltas que ofrecen «Asignar turno» fuera del horario | [availability.md](availability.md) |
| d101 | Home del paciente: listado de sus próximos 5 turnos y cirugías programadas juntos, por fecha (sin límite de semana) | [appointments.md](appointments.md) |
| d102 | La duración del turno en «Configurar agenda» es un selector con opciones fijas de 20 a 60 min en pasos de 5 (backend valida lo mismo, también al crear profesional) | [availability.md](availability.md) |
| d103 | Buscador del paciente (Mis turnos y Mis cirugías): opción «Futuros», lista de una lo programado que todavía no pasó | [appointments.md](appointments.md) |
| d104 | Pantalla «Turno reservado» sin tick ni «Agregar al calendario», «Volver al inicio», «Ver mis turnos» → Próximos (en shell); «Futuros» pasa a «Próximos», botón grande de 2 columnas | [appointments.md](appointments.md) |
| d105 | Cards mobiles: encabezado azul con día y hora juntos; en «Configurar horarios» Desde/Hasta apilados en celular | [appointments.md](appointments.md) |
| d106 | Página «Próximos» (`/paciente/proximos`): turnos (azul) y cirugías (verde) futuros del paciente en una lista, sin filtros; el staff la ve de un paciente en `/patients/{id}/proximos` | [appointments.md](appointments.md) |
| d107 | Anticipación de reservas configurable por profesional (`professionals.booking_horizon_days`, default 60; opciones 30, 60, 90, 120, 180, 365 días) en «Configurar agenda»; reemplaza el `addDays(60)` fijo de la oferta al paciente | [availability.md](availability.md) |
| d108 | Modal «Solicitar cirugía»: buscadores de paciente y profesional, cobertura en 2 botones (Particular / obra social del paciente), `process` obligatorio, `codes` múltiples e internos, `note` opcional e interna (el paciente no ve códigos ni notas) | [surgeries.md](surgeries.md) |
| d109 | Aviso naranja en la home staff: «N cirugías pendientes para solicitar» (obra social sin solicitar), arriba del saludo, con enlace a Pendientes; componente compartido `NoticeBanner` (lo usa también «Turnos a reprogramar»); el professional ve «N cirugías para programar» en su home | [staff.md](staff.md) |
| d110 | Notificaciones por mail en cola: cirugía solicitada (a superadmins), cirugía aprobada (al profesional) y turno confirmado (al paciente). Switch global por mail en Configuración › Notificaciones (`notifications.manage`) y switch personal en «Mi perfil»; los mails de cuenta se envían siempre | [notifications.md](notifications.md) |
| d111 | Recordatorios por mail al paciente: el scheduler corre `reminders:send` cada hora y, a las horas configuradas en Configuración › Notificaciones (default 9; varias por día), encola los mails de turnos y cirugías programadas que empiezan en las próximas 24 horas; los mails salen al momento y se reintentan si fallan; un solo recordatorio por fecha/hora (`reminder_sent_at`, se limpia al reprogramar). Dos switches nuevos (`appointment_reminder`, `surgery_reminder`) en Configuración › Notificaciones; el switch personal de «Mi perfil» también aplica | [notifications.md](notifications.md) |
| d112 | Inicio rediseñado, mismo orden en los tres roles: saludo → avisos → botones rápidos → un recuadro que ocupa el resto de la pantalla. Paciente: «Próximos turnos» (turnos y cirugías). Profesional: «Mi semana» (tira lunes-domingo con el conteo por día y, del día elegido, todos sus turnos y cirugías). Admin: «Cirugías de la semana» (misma tira). Las cards son las de «Próximos» (header azul = turno, verde = cirugía, clickeables) | [staff.md](staff.md) |
