const cron = require("node-cron");
const { enviarConfirmacion, enviarRefuerzo } = require("./servicio-email");
const { enviarRecordatorioWhatsapp } = require("./servicio-whatsapp");

const MODO_DEMO = process.env.MODO_DEMO !== "false";
const TIEMPOS = MODO_DEMO
  ? { confirmacion: 4, refuerzo: 1 }
  : { confirmacion: 48 * 60, refuerzo: 3 * 60 };

const logRecordatorios = [];

function obtenerLog() { return logRecordatorios; }

function registrarLog(citaId, paciente, tratamiento, resultado) {
  logRecordatorios.push({
    id: logRecordatorios.length + 1,
    citaId: citaId,
    paciente: paciente,
    tratamiento: tratamiento,
    canal: resultado.canal || "sistema",
    tipo: resultado.tipo || "info",
    exito: resultado.exito,
    destinatario: resultado.destinatario || "N/A",
    error: resultado.error || null,
    timestamp: resultado.timestamp || new Date().toISOString(),
  });
}

async function procesarRecordatorios(citas) {
  const ahora = new Date();
  for (const cita of citas) {
    if (cita.estado !== "pendiente" && cita.estado !== "confirmada") continue;
    const mins = (cita.fechaCita - ahora) / (1000 * 60);
    if (mins <= 0) { cita.estado = "completada"; continue; }

    // CONFIRMACION - solo por email con botones
    if (!cita.recordatorio1Enviado && mins <= TIEMPOS.confirmacion && mins > 0) {
      const r = await enviarConfirmacion(cita);
      registrarLog(cita.id, cita.paciente, cita.tratamiento, { ...r, tipo: "confirmacion" });
      cita.recordatorio1Enviado = true;
      cita.recordatorio1Timestamp = new Date().toISOString();
      await new Promise(r => setTimeout(r, 2000));
    }

    // REFUERZO - email + WhatsApp
    if (!cita.recordatorio2Enviado && cita.recordatorio1Enviado && mins <= TIEMPOS.refuerzo && mins > 0) {
      if (cita.estado === "confirmada" || cita.estado === "pendiente") {
        const rE = await enviarRefuerzo(cita);
        registrarLog(cita.id, cita.paciente, cita.tratamiento, { ...rE, tipo: "refuerzo" });
        await new Promise(r => setTimeout(r, 1500));
        const rW = await enviarRecordatorioWhatsapp(cita, "refuerzo");
        registrarLog(cita.id, cita.paciente, cita.tratamiento, { ...rW, tipo: "refuerzo" });
        cita.recordatorio2Enviado = true;
        cita.recordatorio2Timestamp = new Date().toISOString();
        await new Promise(r => setTimeout(r, 1500));
      }
    }
  }
}

function iniciarCronJob(citas) {
  const intervalo = MODO_DEMO ? "*/20 * * * * *" : "*/5 * * * *";
  cron.schedule(intervalo, () => procesarRecordatorios(citas));
  setTimeout(() => procesarRecordatorios(citas), 3000);
}

module.exports = { iniciarCronJob, procesarRecordatorios, obtenerLog, registrarLog };
