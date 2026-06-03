require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const { inicializarEmail, enviarReasignacion } = require("./servicio-email");
const { inicializarWhatsapp } = require("./servicio-whatsapp");
const { iniciarCronJob, obtenerLog, registrarLog } = require("./motor-recordatorios");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  next();
});

const COLORES = ["#1a56db","#047857","#b91c1c","#7c3aed","#c27803","#0e7490","#be185d","#4338ca"];
const DOCTORES = ["Dra. Patricia Solano", "Dr. Andres Villanueva"];
let pacientes = [];
let citas = [];
let contadorId = 1;
let pacienteId = 1;

function paginaHTML(titulo, mensaje, color) {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${titulo}</title></head><body style="font-family:'Segoe UI',sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f5f7fb;margin:0">
  <div style="background:#fff;border-radius:12px;padding:44px;text-align:center;max-width:460px;border:1px solid #e2e8f0">
  <div style="width:56px;height:56px;border-radius:50%;background:${color};margin:0 auto 16px;display:flex;align-items:center;justify-content:center">
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg></div>
  <h1 style="font-size:18px;color:#1e293b;margin:0 0 10px">${titulo}</h1>
  <p style="font-size:13px;color:#64748b;line-height:1.5">${mensaje}</p>
  <p style="font-size:11px;color:#94a3b8;margin-top:20px">Consultorio Sonrisas Perfectas - Cochabamba</p></div></body></html>`;
}

function enMin(m) { return new Date(Date.now() + m * 60000); }
function manana(h, m) { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(h, m, 0, 0); return d; }
function pasado(h, m) { const d = new Date(); d.setDate(d.getDate() + 2); d.setHours(h, m, 0, 0); return d; }

function cargarDatos() {
  const tel = process.env.TEST_PHONE || "whatsapp:+59170000000";
  const em = process.env.TEST_EMAIL || "test@gmail.com";
  pacienteId = 1; contadorId = 1;
  pacientes = [
    { id: pacienteId++, nombre: "Maria Elena Gutierrez", ci: "5234567", telefono: tel, email: em },
    { id: pacienteId++, nombre: "Carlos Alberto Mamani", ci: "6789012", telefono: tel, email: em },
    { id: pacienteId++, nombre: "Ana Lucia Quispe", ci: "4567890", telefono: tel, email: em },
    { id: pacienteId++, nombre: "Roberto Flores Condori", ci: "3456789", telefono: tel, email: em },
    { id: pacienteId++, nombre: "Luisa Fernanda Torrez", ci: "8901234", telefono: tel, email: em },
    { id: pacienteId++, nombre: "Jorge Luis Mendoza", ci: "2345678", telefono: tel, email: em },
  ];
  const citasData = [
    { pid: 1, trat: "Limpieza dental profunda", fecha: enMin(5), doc: DOCTORES[0] },
    { pid: 2, trat: "Control de ortodoncia", fecha: enMin(10), doc: DOCTORES[1] },
    { pid: 3, trat: "Blanqueamiento dental", fecha: manana(9, 0), doc: DOCTORES[0] },
    { pid: 4, trat: "Endodoncia", fecha: manana(11, 0), doc: DOCTORES[1] },
    { pid: 5, trat: "Revision general", fecha: manana(15, 0), doc: DOCTORES[0] },
    { pid: 6, trat: "Curacion dental", fecha: pasado(10, 0), doc: DOCTORES[1] },
  ];
  citas = [];
  citasData.forEach((c, i) => {
    const p = pacientes.find(x => x.id === c.pid);
    citas.push({
      id: `CITA-${String(contadorId++).padStart(3, "0")}`,
      paciente: p.nombre, pacienteId: p.id,
      email: p.email, telefono: p.telefono,
      tratamiento: c.trat, fechaCita: c.fecha,
      odontologo: c.doc,
      color: COLORES[i % COLORES.length],
      estado: "pendiente",
      recordatorio1Enviado: false, recordatorio1Timestamp: null,
      recordatorio2Enviado: false, recordatorio2Timestamp: null,
      creadaEn: new Date().toISOString(),
    });
  });
}

// === API PACIENTES ===
app.get("/api/pacientes", (req, res) => res.json(pacientes));
app.post("/api/pacientes", (req, res) => {
  const { nombre, ci, telefono, email } = req.body;
  if (!nombre || !ci) return res.status(400).json({ error: "Nombre y CI obligatorios" });
  const p = { id: pacienteId++, nombre, ci, telefono: telefono || process.env.TEST_PHONE || "", email: email || process.env.TEST_EMAIL || "" };
  pacientes.push(p);
  res.status(201).json(p);
});

// === API DOCTORES ===
app.get("/api/doctores", (req, res) => res.json(DOCTORES));

// === API CITAS ===
app.get("/api/citas", (req, res) => {
  let resultado = citas;
  if (req.query.doctor && req.query.doctor !== "todos") resultado = resultado.filter(c => c.odontologo === req.query.doctor);
  res.json(resultado.map(c => ({
    ...c,
    fechaCita: c.fechaCita.toISOString(),
    fechaFormateada: c.fechaCita.toLocaleString("es-BO"),
    minutosRestantes: Math.round((c.fechaCita - new Date()) / (1000 * 60)),
  })));
});

app.post("/api/citas", (req, res) => {
  const { pacienteId: pId, tratamiento, fechaCita, odontologo } = req.body;
  if (!pId || !tratamiento || !fechaCita) return res.status(400).json({ error: "Campos incompletos" });
  const pac = pacientes.find(x => x.id === Number(pId));
  if (!pac) return res.status(404).json({ error: "Paciente no encontrado" });
  const nuevaCita = {
    id: `CITA-${String(contadorId++).padStart(3, "0")}`,
    paciente: pac.nombre, pacienteId: pac.id,
    email: pac.email, telefono: pac.telefono,
    tratamiento, fechaCita: new Date(fechaCita),
    odontologo: odontologo || DOCTORES[0],
    color: COLORES[contadorId % COLORES.length],
    estado: "pendiente",
    recordatorio1Enviado: false, recordatorio1Timestamp: null,
    recordatorio2Enviado: false, recordatorio2Timestamp: null,
    creadaEn: new Date().toISOString(),
  };
  citas.push(nuevaCita);
  registrarLog(nuevaCita.id, pac.nombre, tratamiento, { exito: true, canal: "sistema", tipo: "nueva-cita", destinatario: pac.nombre, timestamp: new Date().toISOString() });
  res.status(201).json({ mensaje: "Cita agendada", cita: { ...nuevaCita, fechaCita: nuevaCita.fechaCita.toISOString() } });
});

// === CONFIRMAR desde email ===
app.get("/confirmar/:id", (req, res) => {
  const c = citas.find(x => x.id === req.params.id);
  if (!c) return res.send(paginaHTML("No encontrada", "La cita no existe.", "#94a3b8"));
  if (c.estado === "confirmada") return res.send(paginaHTML("Ya confirmada", "Su cita ya estaba confirmada.", "#059669"));
  c.estado = "confirmada";
  registrarLog(c.id, c.paciente, c.tratamiento, { exito: true, canal: "email", tipo: "paciente-confirmo", destinatario: c.paciente, timestamp: new Date().toISOString() });
  const hF = c.fechaCita.toLocaleTimeString("es-BO", {hour:"2-digit",minute:"2-digit"});
  res.send(paginaHTML("Cita Confirmada", `${c.paciente}, su cita del ${c.fechaCita.toLocaleDateString("es-BO")} a las ${hF} ha sido confirmada. Lo esperamos.`, "#059669"));
});

// === CANCELAR desde email ===
app.get("/cancelar/:id", async (req, res) => {
  const c = citas.find(x => x.id === req.params.id);
  if (!c) return res.send(paginaHTML("No encontrada", "La cita no existe.", "#94a3b8"));
  if (c.estado === "cancelada" || c.estado === "disponible") return res.send(paginaHTML("Ya cancelada", "Esta cita ya fue cancelada.", "#b91c1c"));
  c.estado = "disponible";
  registrarLog(c.id, c.paciente, c.tratamiento, { exito: true, canal: "email", tipo: "paciente-cancelo", destinatario: c.paciente, timestamp: new Date().toISOString() });
  enviarReasignaciones(c);
  res.send(paginaHTML("Cita Cancelada", `${c.paciente}, su cita ha sido cancelada. Se notificara a otros pacientes sobre este horario disponible.`, "#b91c1c"));
});

// === CONFIRMAR / CANCELAR desde dashboard ===
app.patch("/api/citas/:id/confirmar", (req, res) => {
  const c = citas.find(x => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: "No encontrada" });
  c.estado = "confirmada";
  registrarLog(c.id, c.paciente, c.tratamiento, { exito: true, canal: "sistema", tipo: "confirmada", destinatario: c.paciente, timestamp: new Date().toISOString() });
  res.json({ mensaje: "Confirmada" });
});

app.patch("/api/citas/:id/cancelar", async (req, res) => {
  const c = citas.find(x => x.id === req.params.id);
  if (!c) return res.status(404).json({ error: "No encontrada" });
  c.estado = "disponible";
  registrarLog(c.id, c.paciente, c.tratamiento, { exito: true, canal: "sistema", tipo: "cancelada", destinatario: c.paciente, timestamp: new Date().toISOString() });
  enviarReasignaciones(c);
  res.json({ mensaje: "Cancelada" });
});

// === REASIGNAR desde email ===
app.get("/reasignar/:citaId/:email", (req, res) => {
  const c = citas.find(x => x.id === req.params.citaId);
  if (!c) return res.send(paginaHTML("No disponible", "Este horario ya no esta disponible.", "#94a3b8"));
  if (c.estado !== "disponible") return res.send(paginaHTML("Horario ocupado", "Otro paciente ya tomo este horario.", "#c27803"));
  const emailP = decodeURIComponent(req.params.email);
  const pac = pacientes.find(x => x.email === emailP);
  if (!pac) return res.send(paginaHTML("Error", "No se pudo identificar al paciente.", "#b91c1c"));
  c.estado = "confirmada";
  c.paciente = pac.nombre;
  c.pacienteId = pac.id;
  c.email = pac.email;
  c.telefono = pac.telefono;
  c.recordatorio1Enviado = true;
  c.recordatorio2Enviado = false;
  const hF = c.fechaCita.toLocaleTimeString("es-BO", {hour:"2-digit",minute:"2-digit"});
  registrarLog(c.id, pac.nombre, c.tratamiento, { exito: true, canal: "email", tipo: "reasignacion-aceptada", destinatario: pac.nombre, timestamp: new Date().toISOString() });
  res.send(paginaHTML("Cita Reasignada", `${pac.nombre}, su cita ha sido movida al ${c.fechaCita.toLocaleDateString("es-BO")} a las ${hF}. Lo esperamos.`, "#059669"));
});

// === LOGICA DE REASIGNACION ===
async function enviarReasignaciones(citaLibre) {
  const otros = citas.filter(c => c.id !== citaLibre.id && (c.estado === "pendiente" || c.estado === "confirmada") && c.pacienteId !== citaLibre.pacienteId);
  if (otros.length === 0) {
    registrarLog(citaLibre.id, "Sistema", "", { exito: true, canal: "sistema", tipo: "sin-pacientes", destinatario: "N/A", timestamp: new Date().toISOString() });
    return;
  }
  const notificados = new Set();
  for (const c of otros) {
    if (notificados.has(c.pacienteId)) continue;
    notificados.add(c.pacienteId);
    const r = await enviarReasignacion(c.email, c.paciente, citaLibre);
    registrarLog(citaLibre.id, c.paciente, "Oferta de reasignacion", { ...r, tipo: "oferta-reasignacion" });
    await new Promise(r => setTimeout(r, 1500));
  }
}

// === API LOG y CONFIG ===
app.get("/api/log", (req, res) => res.json(obtenerLog()));
app.get("/api/estadisticas", (req, res) => {
  const log = obtenerLog();
  const ok = log.filter(l => l.exito && l.canal !== "sistema");
  const fail = log.filter(l => !l.exito);
  res.json({
    totalCitas: citas.length, totalEnviados: ok.length, totalFallidos: fail.length,
    porEmail: ok.filter(l => l.canal === "email").length,
    porWhatsapp: ok.filter(l => l.canal === "whatsapp").length,
    confirmaciones: ok.filter(l => l.tipo === "confirmacion").length,
    refuerzos: ok.filter(l => l.tipo === "refuerzo").length,
    tasaExito: ok.length + fail.length > 0 ? Math.round((ok.length / (ok.length + fail.length)) * 100) : 0,
  });
});
app.get("/api/config", (req, res) => {
  const d = process.env.MODO_DEMO !== "false";
  res.json({ modoDemo: d, rec1: d ? "4 min antes" : "48h antes", rec2: d ? "1 min antes" : "Noche anterior / manana" });
});
app.post("/api/reiniciar", (req, res) => {
  obtenerLog().length = 0;
  cargarDatos();
  res.json({ mensaje: "Reiniciado" });
});

app.listen(PORT, () => {
  inicializarEmail();
  inicializarWhatsapp();
  cargarDatos();
  iniciarCronJob(citas);
  console.log("Servidor activo en http://localhost:" + PORT);
});
