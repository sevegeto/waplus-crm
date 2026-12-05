# WAPlus CRM

CRM gratuito y completo para gestionar tus chats y ventas por WhatsApp Web.

100% gratis, sin suscripciones ni funciones bloqueadas detrás de un pago.

## Características

- **Panel de control**: métricas de contactos, conversaciones abiertas, difusiones, mensajes programados y reglas activas, con gráfico de seguimiento por etapa.
- **Contactos**: gestiona contactos con nombre, teléfono, email, empresa, notas y etapa del pipeline. Incluye búsqueda y filtrado.
- **Importación masiva CSV**: importa cientos de contactos desde un archivo CSV (con plantilla descargable incluida).
- **Chat sin agregar contactos**: abre un chat de WhatsApp con cualquier número sin guardarlo en tu agenda.
- **Difusiones**: crea campañas de difusión con mensaje personalizado y selecciona múltiples destinatarios.
- **Programador**: programa mensajes con fecha/hora y frecuencia configurable (una vez, diaria, semanal, mensual).
- **Conversaciones**: categoriza conversaciones por etiquetas (no leído, pendiente de respuesta, requiere mi respuesta, resuelto).
- **Respuestas automáticas**: crea reglas con palabras clave y respuestas automáticas, actívalas o paúsalas.
- **Tarjetas de contacto**: registra información de leads, fuente, interés y fecha de seguimiento.
- **Fusión de enlaces de grupos**: guarda enlaces de invitación de grupos y cópialos todos juntos en un solo texto.
- **Colaboración y seguridad**: cada usuario solo accede a sus propios datos.

## Tecnologías

- React 18 + TypeScript + Vite
- Tailwind CSS
- Supabase (base de datos + autenticación email/contraseña)
- Lucide React (iconos)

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
    ├── Dashboard.tsx        # Panel de control
    ├── Contacts.tsx         # Contactos + importación CSV
    ├── Conversations.tsx    # Gestión de conversaciones
    ├── Broadcasts.tsx       # Campañas de difusión
    ├── Scheduler.tsx        # Mensajes programados
    ├── AutoReplies.tsx      # Reglas de respuesta automática
    ├── GroupLinks.tsx       # Fusión de enlaces de grupos
    └── Settings.tsx         # Ajustes, enlaces sin contacto, cuenta
```

## Puesta en marcha

1. Instala dependencias: `npm install`
2. Configura las variables en `.env` (puedes copiar `.env.example`):
   ```
   VITE_SUPABASE_URL=tu_url_de_supabase
   VITE_SUPABASE_ANON_KEY=tu_clave_anonima
   ```
3. Aplica la migración de base de datos en `supabase/migrations/` a tu proyecto de Supabase.
4. Levanta en desarrollo: `npm run dev`
5. Compila para producción: `npm run build`

## Seguridad

- Autenticación con correo y contraseña (Supabase Auth).
- Row Level Security habilitado: cada usuario solo puede leer y escribir sus propios contactos, conversaciones, difusiones, mensajes programados, reglas, tarjetas y enlaces.
- Validación de teléfonos y URLs en el frontend antes de insertar.

## Aviso legal

Este proyecto no está afiliado a WhatsApp ni a Meta. WhatsApp es una marca registrada de sus respectivos propietarios. El uso de herramientas de automatización debe respetar los términos de servicio de WhatsApp.
