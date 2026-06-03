const nodemailer = require("nodemailer");
let transporter = null;
const BASE = () => "http://localhost:" + (process.env.PORT || 3000);

function inicializarEmail() {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD ||
      process.env.GMAIL_USER === "tu_correo@gmail.com") return false;
  transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
  });
  return true;
}

const fF = d => d.toLocaleDateString("es-BO", { weekday:"long", year:"numeric", month:"long", day:"numeric" });
const hF = d => d.toLocaleTimeString("es-BO", { hour:"2-digit", minute:"2-digit" });

function infoCita(cita, color) {
  return `<div style="background:#f8fafc;border-left:4px solid ${color};padding:14px;margin:18px 0;border-radius:0 6px 6px 0;">
    <table style="width:100%;font-size:13px;color:#333;">
      <tr><td style="padding:5px 0;font-weight:bold;width:120px;">Fecha:</td><td>${fF(cita.fechaCita)}</td></tr>
      <tr><td style="padding:5px 0;font-weight:bold;">Hora:</td><td>${hF(cita.fechaCita)}</td></tr>
      <tr><td style="padding:5px 0;font-weight:bold;">Odontologo:</td><td>${cita.odontologo}</td></tr>
      <tr><td style="padding:5px 0;font-weight:bold;">Tratamiento:</td><td>${cita.tratamiento}</td></tr>
      <tr><td style="padding:5px 0;font-weight:bold;">Direccion:</td><td>Av. Heroinas #456, Cochabamba</td></tr>
    </table></div>`;
}

function wrap(titulo, color, body) {
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e0e0e0;border-radius:8px;overflow:hidden;">
    <div style="background:${color};padding:24px;text-align:center;">
      <h1 style="color:white;margin:0;font-size:18px;">${titulo}</h1>
      <p style="color:rgba(255,255,255,0.8);margin:6px 0 0;font-size:12px;">Consultorio Sonrisas Perfectas</p>
    </div>
    <div style="padding:24px;">${body}</div>
    <div style="padding:12px 24px;background:#f8fafc;border-top:1px solid #eee;">
      <p style="font-size:10px;color:#aaa;text-align:center;margin:0;">Mensaje automatico - Consultorio Sonrisas Perfectas - Cochabamba</p>
    </div></div>`;
}

function boton(url, texto, col) {
  return `<a href="${url}" style="display:inline-block;padding:11px 28px;background:${col};color:#fff;text-decoration:none;border-radius:6px;font-size:13px;font-weight:600;margin:4px;">${texto}</a>`;
}

// CONFIRMACION con botones confirmar/cancelar
async function enviarConfirmacion(cita) {
  if (!transporter) return { exito: false, canal: "email", error: "Email no configurado", timestamp: new Date().toISOString() };
  const body = `<p style="font-size:14px;">Estimado/a <strong>${cita.paciente}</strong>,</p>
    <p style="font-size:13px;color:#555;line-height:1.6;">Le recordamos que tiene una cita odontologica programada. Por favor confirme su asistencia o cancelela si no podra asistir, para poder reasignar el horario a otro paciente.</p>
    ${infoCita(cita, "#1a56db")}
    <div style="text-align:center;margin:24px 0;">
      ${boton(BASE()+"/confirmar/"+cita.id, "Confirmar mi cita", "#059669")}
      ${boton(BASE()+"/cancelar/"+cita.id, "Cancelar mi cita", "#b91c1c")}
    </div>
    <p style="font-size:11px;color:#aaa;text-align:center;">Si no confirma ni cancela, nos comunicaremos con usted.</p>`;
  try {
    await transporter.sendMail({
      from: `"Consultorio Sonrisas Perfectas" <${process.env.GMAIL_USER}>`,
      to: cita.email,
      subject: `Confirmacion de cita: ${fF(cita.fechaCita)} a las ${hF(cita.fechaCita)}`,
      html: wrap("Confirmacion de Cita Odontologica", "#1a56db", body)
    });
    return { exito: true, canal: "email", destinatario: cita.email, timestamp: new Date().toISOString() };
  } catch (e) { return { exito: false, canal: "email", error: e.message, timestamp: new Date().toISOString() }; }
}

// REASIGNACION - oferta de horario libre
async function enviarReasignacion(emailDest, nombreDest, citaLibre) {
  if (!transporter) return { exito: false, canal: "email", error: "Email no configurado", timestamp: new Date().toISOString() };
  const body = `<p style="font-size:14px;">Estimado/a <strong>${nombreDest}</strong>,</p>
    <p style="font-size:13px;color:#555;line-height:1.6;">Se ha liberado un horario en nuestra agenda. Si desea adelantar su cita, puede tomar este espacio disponible:</p>
    <div style="background:#f0fdf4;border-left:4px solid #059669;padding:14px;margin:18px 0;border-radius:0 6px 6px 0;">
      <table style="width:100%;font-size:13px;color:#333;">
        <tr><td style="padding:5px 0;font-weight:bold;width:120px;">Fecha:</td><td>${fF(citaLibre.fechaCita)}</td></tr>
        <tr><td style="padding:5px 0;font-weight:bold;">Hora:</td><td>${hF(citaLibre.fechaCita)}</td></tr>
        <tr><td style="padding:5px 0;font-weight:bold;">Odontologo:</td><td>${citaLibre.odontologo}</td></tr>
      </table></div>
    <div style="text-align:center;margin:24px 0;">
      ${boton(BASE()+"/reasignar/"+citaLibre.id+"/"+encodeURIComponent(emailDest), "Quiero mover mi cita a este horario", "#1a56db")}
    </div>
    <p style="font-size:11px;color:#aaa;text-align:center;">El horario se asignara al primer paciente que confirme.</p>`;
  try {
    await transporter.sendMail({
      from: `"Consultorio Sonrisas Perfectas" <${process.env.GMAIL_USER}>`,
      to: emailDest,
      subject: `Horario disponible: ${fF(citaLibre.fechaCita)} a las ${hF(citaLibre.fechaCita)}`,
      html: wrap("Horario Disponible", "#059669", body)
    });
    return { exito: true, canal: "email", destinatario: emailDest, timestamp: new Date().toISOString() };
  } catch (e) { return { exito: false, canal: "email", error: e.message, timestamp: new Date().toISOString() }; }
}

// REFUERZO
async function enviarRefuerzo(cita) {
  if (!transporter) return { exito: false, canal: "email", error: "Email no configurado", timestamp: new Date().toISOString() };
  const manana = cita.fechaCita.getHours() < 12;
  const msg = manana
    ? "Le recordamos que manana tiene una cita odontologica. Planifique su traslado con anticipacion."
    : "Le recordamos que hoy tiene una cita odontologica. Planifique su traslado con anticipacion.";
  const body = `<p style="font-size:14px;">Estimado/a <strong>${cita.paciente}</strong>,</p>
    <p style="font-size:13px;color:#555;line-height:1.6;">${msg}</p>
    ${infoCita(cita, "#c27803")}
    <p style="font-size:12px;color:#888;text-align:center;">Lo esperamos en Consultorio Sonrisas Perfectas.</p>`;
  try {
    await transporter.sendMail({
      from: `"Consultorio Sonrisas Perfectas" <${process.env.GMAIL_USER}>`,
      to: cita.email,
      subject: `Recordatorio: Su cita ${manana?"es manana":"es hoy"} a las ${hF(cita.fechaCita)}`,
      html: wrap("Recordatorio de Cita", "#c27803", body)
    });
    return { exito: true, canal: "email", destinatario: cita.email, timestamp: new Date().toISOString() };
  } catch (e) { return { exito: false, canal: "email", error: e.message, timestamp: new Date().toISOString() }; }
}

module.exports = { inicializarEmail, enviarConfirmacion, enviarReasignacion, enviarRefuerzo };
