# 🦷 Pre-experimento v2: Recordatorios Automáticos Escalonados

**Taller de Grado I — UMSS 2026**
**Camila Wara Fernandez Sandoval**

## ¿Qué hace?

Simula el flujo completo de un sistema de recordatorios automáticos:
1. La secretaria agenda una cita en el formulario
2. La cita aparece en el panel de citas programadas
3. El sistema automáticamente (sin intervención humana) envía:
   - **Recordatorio 1 — Confirmación**: 24 horas antes (demo: 3 min antes)
   - **Recordatorio 2 — Refuerzo**: 3 horas antes (demo: 1 min antes)
4. Cada recordatorio se envía por Email Y WhatsApp simultáneamente
5. El dashboard muestra en tiempo real qué se envió y cuándo

## Tiempos

| Recordatorio | Producción | Demo (clase) |
|---|---|---|
| Confirmación | 24 horas antes | 3 minutos antes |
| Refuerzo | 3 horas antes | 1 minuto antes |
| Cron job | Cada 5 minutos | Cada 30 segundos |

## Instalación rápida

```bash
cd pre-experimento
npm install
cp .env.example .env
# Editar .env con tus credenciales
npm start
# Abrir http://localhost:3000
```

## Configuración del .env

### Gmail
1. Google → Seguridad → Verificación en 2 pasos → Activar
2. https://myaccount.google.com/apppasswords → Crear contraseña
3. Pegar en GMAIL_APP_PASSWORD

### Twilio (WhatsApp)
1. https://www.twilio.com/try-twilio → Crear cuenta gratis
2. Console → Account Info → Copiar SID y Token
3. Messaging → Try it out → Send a WhatsApp message
4. Enviar "join xxx-xxx" desde tu WhatsApp al número del sandbox
5. Copiar datos al .env

## Demostración en clase

1. Abrir http://localhost:3000
2. Agendar una cita para dentro de 4-5 minutos
3. Mostrar cómo la cita aparece con estado "⏳ Esperando"
4. Esperar ~1-2 minutos → llega el primer recordatorio (Confirmación)
5. Esperar ~2 minutos más → llega el segundo recordatorio (Refuerzo)
6. Mostrar: dashboard actualizado, email recibido, WhatsApp recibido
7. Todo fue AUTOMÁTICO, sin tocar ningún botón

## Estructura

```
pre-experimento/
├── public/index.html              ← Dashboard + Formulario de citas
├── src/
│   ├── server.js                  ← Express + API REST
│   ├── servicio-email.js          ← Nodemailer (doble template)
│   ├── servicio-whatsapp.js       ← Twilio (doble mensaje)
│   └── motor-recordatorios.js     ← Cron + lógica de doble recordatorio
├── .env.example
├── package.json
└── README.md
```
