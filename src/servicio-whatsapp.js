let client = null;

function inicializarWhatsapp() {
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN ||
      process.env.TWILIO_ACCOUNT_SID === "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx") {
    return false;
  }
  const twilio = require("twilio");
  client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  return true;
}

async function enviarRecordatorioWhatsapp(cita, tipoRecordatorio) {
  if (!client) return { exito: false, canal: "whatsapp", error: "WhatsApp no configurado" };

  const fechaF = cita.fechaCita.toLocaleDateString("es-BO", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const horaF = cita.fechaCita.toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" });
  const esCon = tipoRecordatorio === "confirmacion";

  const mensaje = esCon
    ? `*Confirmacion de Cita Odontologica*\n\nEstimado/a *${cita.paciente}*,\n\nLe recordamos que tiene una cita para *manana*:\n\n*Fecha:* ${fechaF}\n*Hora:* ${horaF}\n*Odontologo:* ${cita.odontologo}\n*Tratamiento:* ${cita.tratamiento}\n*Direccion:* Av. Heroinas #456, Cochabamba\n\nConfirme su asistencia o llame al (+591) 4-4567890.\n\n_Consultorio Sonrisas Perfectas_`
    : `*Recordatorio: Su cita es pronto*\n\nEstimado/a *${cita.paciente}*,\n\nSu cita es en las *proximas horas*:\n\n*Hora:* ${horaF}\n*Odontologo:* ${cita.odontologo}\n*Tratamiento:* ${cita.tratamiento}\n*Direccion:* Av. Heroinas #456, Cochabamba\n\nLo esperamos!\n\n_Consultorio Sonrisas Perfectas_`;

  try {
    const message = await client.messages.create({
      body: mensaje,
      from: process.env.TWILIO_WHATSAPP_FROM || "whatsapp:+14155238886",
      to: cita.telefono,
    });
    return { exito: true, canal: "whatsapp", destinatario: cita.telefono, messageSid: message.sid, timestamp: new Date().toISOString() };
  } catch (error) {
    return { exito: false, canal: "whatsapp", error: error.message, timestamp: new Date().toISOString() };
  }
}

module.exports = { inicializarWhatsapp, enviarRecordatorioWhatsapp };
