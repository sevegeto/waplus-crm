# WAPlus CRM

CRM gratuito y completo para gestionar tus chats y ventas por WhatsApp Web.

100% gratis, sin suscripciones ni funciones bloqueadas detrás de un pago.

## Características

- **Panel de control**: inicio renovado con acciones rápidas, actividad reciente, métricas de campañas y gráfico de seguimiento por etapa.
- **Menú principal**: navegación por áreas para gestión, automatización, conexiones y cuenta.
- **Contactos**: gestiona contactos con nombre, teléfono, email, empresa, notas y etapa del pipeline. Incluye búsqueda y filtrado.
- **Importación masiva CSV**: importa cientos de contactos desde un archivo CSV (con plantilla descargable incluida).
- **Chat sin agregar contactos**: abre un chat de WhatsApp con cualquier número sin guardarlo en tu agenda.
- **Difusiones**: crea campañas de difusión con mensaje personalizado y selecciona múltiples destinatarios.
- **Programador**: programa mensajes con fecha/hora y frecuencia configurable (una vez, diaria, semanal, mensual).
- **Conversaciones**: categoriza conversaciones por etiquetas (no leído, pendiente de respuesta, requiere mi respuesta, resuelto).
- **Respuestas automáticas**: crea reglas con palabras clave y respuestas automáticas, actívalas o paúsalas.
- **Chatbot IA**: configura idioma, rol, información del negocio y respuesta predeterminada; incluye vista previa protegida y modo de respaldo.
- **Centro de integración**: accesos para WhatsApp Web, contactos y configuración del asistente.
- **Tarjetas de contacto**: registra información de leads, fuente, interés y fecha de seguimiento.
- **Fusión de enlaces de grupos**: guarda enlaces de invitación de grupos y cópialos todos juntos en un solo texto.
- **Colaboración y seguridad**: cada usuario solo accede a sus propios datos.

## Tecnologías

- React 18 + TypeScript + Vite
- Tailwind CSS
- Supabase (base de datos + autenticación email/contraseña)
- Lucide React (iconos)

## Extensión de Chrome (envío automático)

La extensión de la carpeta `extension/` conecta WhatsApp Web con el CRM y envía solo tus difusiones y mensajes programados, sin copiar y pegar uno por uno (sin API de Meta, usando tu propia sesión de WhatsApp Web).

### Instalación (modo desarrollador)

1. Abre Chrome y entra a `chrome://extensions`
2. Activa **Modo de desarrollador** (esquina superior derecha).
3. Haz clic en **Cargar extensión sin comprimir** y selecciona la carpeta `extension/` de este proyecto.
4. Pin la extensión en la barra, haz clic en su icono y pega:
   - **URL de tu proyecto Supabase** (ej. `https://xxxx.supabase.co`)
   - **Clave pública anon** (la misma de `.env`, empieza con `eyJ...`)
5. Abre `https://web.whatsapp.com` y escanea el código QR si no tienes sesión.
6. Deja esa pestaña abierta. ¡Listo!

### ¿Cómo funciona?

- Cada minuto revisa si hay **difusiones en estado "Lista"** o **mensajes programados cuya hora ya llegó**.
- Por cada destinatario abre la conversación en WhatsApp Web, escribe el mensaje y pulsa Enviar, con una **pausa aleatoria entre envíos** (por defecto 25-40 seg) para que se vea como actividad humana y no te bloqueen.
- Cuando envía, marca el destinatario/mensaje como "enviado" en el CRM, así no se duplica.

## Estructura

```
src/
├── App.tsx                  # Shell de la app con navegación
├── lib/
│   ├── supabase.ts          # Cliente de Supabase
│   ├── types.ts             # Tipos compartidos
│   ├── api.ts               # Operaciones CRUD con Supabase
│   └── utils.ts             # Teléfonos, CSV, fechas, enlaces wa.me
└── components/
    ├── Auth.tsx             # Inicio de sesión / registro
    ├── Dashboard.tsx        # Panel principal con métricas y actividad
    ├── Contacts.tsx         # Contactos + importación CSV
    ├── Conversations.tsx    # Gestión de conversaciones
    ├── Broadcasts.tsx       # Campañas de difusión
    ├── Scheduler.tsx        # Mensajes programados
    ├── AutoReplies.tsx      # Reglas de respuesta automática
    ├── AiChatbot.tsx        # Configuración y vista previa del chatbot IA
    ├── IntegrationCenter.tsx # Centro de conexiones
    ├── GroupLinks.tsx       # Fusión de enlaces de grupos
    └── Settings.tsx         # Ajustes, enlaces sin contacto, cuenta
extension/
├── manifest.json           # Manifiesto de la extensión (MV3)
├── background.js            # Revisa la cola y marca envíos en Supabase
├── content.js              # Escribe y envía dentro de WhatsApp Web
├── popup.html / popup.js   # Configuración (URL y clave de Supabase)
```

## Puesta en marcha

1. Instala dependencias: `npm install`
2. Configura las variables en `.env`:
   ```
   VITE_SUPABASE_URL=tu_url_de_supabase
   VITE_SUPABASE_ANON_KEY=tu_clave_anonima
   ```
3. Levanta en desarrollo: `npm run dev`
4. Compila para producción: `npm run build`

## Seguridad

- Autenticación con correo y contraseña (Supabase Auth).
- Row Level Security habilitado: cada usuario solo puede leer y escribir sus propios contactos, conversaciones, difusiones, mensajes programados, reglas, tarjetas y enlaces.
- Validación de teléfonos y URLs en el frontend antes de insertar.

## Aviso legal

Este proyecto no está afiliado a WhatsApp ni a Meta. WhatsApp es una marca registrada de sus respectivos propietarios. El uso de herramientas de automatización debe respetar los términos de servicio de WhatsApp.
