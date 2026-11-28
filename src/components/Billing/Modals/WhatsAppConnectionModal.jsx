import React, { useState } from 'react';
import Icon from '../../Common/Icon';
import { WEBHOOK_URL, EMAIL_INGEST_WEBHOOK_URL } from '../../../utils/billingUtils';

const APPS_SCRIPT_TEMPLATE = `/**
 * Conector Gratuito 24/7 Gmail -> Portal G&R Consultores (Costo Extra $0)
 * 1) Pegar en https://script.google.com
 * 2) En Configuración del proyecto -> Propiedades de secuencia de comandos, crear:
 *    - EMAIL_INGEST_SECRET : (el mismo secreto configurado en Cloud Functions)
 * 3) Crear un activador (Trigger) por tiempo cada 10 minutos sobre procesarFacturasGmail()
 */
const GYR_ENDPOINT = '${EMAIL_INGEST_WEBHOOK_URL}';
const LABEL_ENTRADA = 'Facturas-GyR';
const LABEL_PROCESADO = 'Facturas-GyR/Procesado';

function procesarFacturasGmail() {
  const secret = PropertiesService.getScriptProperties().getProperty('EMAIL_INGEST_SECRET');
  if (!secret) throw new Error('Configura EMAIL_INGEST_SECRET en Propiedades del Proyecto.');

  const labelIn = GmailApp.getUserLabelByName(LABEL_ENTRADA) || GmailApp.createLabel(LABEL_ENTRADA);
  const labelDone = GmailApp.getUserLabelByName(LABEL_PROCESADO) || GmailApp.createLabel(LABEL_PROCESADO);
  const threads = labelIn.getThreads(0, 15);

  for (const thread of threads) {
    let allSent = true;
    for (const msg of thread.getMessages()) {
      const fromMatch = msg.getFrom().match(/<([^>]+)>/);
      const senderEmail = (fromMatch ? fromMatch[1] : msg.getFrom()).trim().toLowerCase();
      const senderName = msg.getFrom().replace(/<[^>]+>/g, '').replace(/"/g, '').trim();
      const attachments = msg.getAttachments({ includeInlineImages: false });

      for (const att of attachments) {
        const mime = (att.getContentType() || '').toLowerCase();
        if (!/^(application\\/pdf|image\\/(jpeg|jpg|png|webp))$/.test(mime)) continue;
        if (att.getSize() > 10 * 1024 * 1024) continue;

        const payload = {
          senderEmail: senderEmail,
          senderName: senderName || senderEmail,
          subject: msg.getSubject() || att.getName(),
          messageId: msg.getId(),
          fileBase64: Utilities.base64Encode(att.getBytes())
        };

        const resp = UrlFetchApp.fetch(GYR_ENDPOINT, {
          method: 'post',
          contentType: 'application/json',
          headers: { 'x-ingest-secret': secret },
          payload: JSON.stringify(payload),
          muteHttpExceptions: true
        });
        if (resp.getResponseCode() >= 400) allSent = false;
      }
    }
    if (allSent) {
      thread.removeLabel(labelIn);
      thread.addLabel(labelDone);
    }
  }
}`;

/** Modal Centro de Automatizaciones: WhatsApp + Ingesta Automática desde Gmail ($0) */
const WhatsAppConnectionModal = ({ onClose }) => {
    const [activeTab, setActiveTab] = useState('whatsapp'); // 'whatsapp' | 'email'
    const [expandedOption, setExpandedOption] = useState(null);
    const [copiedKey, setCopiedKey] = useState(null);

    const copyText = (key, value) => {
        navigator.clipboard.writeText(value);
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2200);
    };

    const StepItem = ({ step, title, desc, extra, extraKey, link, links, color = 'blue' }) => (
        <li className="flex gap-3 items-start">
            <span className={`shrink-0 w-6 h-6 rounded-full bg-${color}-600 text-white text-[10px] font-black flex items-center justify-center mt-0.5`}>{step}</span>
            <div className="space-y-1 flex-1">
                <p className="text-xs font-bold text-gray-800">{title}</p>
                <p className="text-[11px] text-gray-500 leading-relaxed">{desc}</p>
                {extra && (
                    <div className="mt-1 flex items-center gap-2">
                        <code className={`text-[10px] bg-white border border-${color}-200 text-${color}-700 px-2 py-1 rounded-lg font-mono break-all flex-1`}>{extra}</code>
                        <button onClick={() => copyText(extraKey || 'extra', extra)} className={`shrink-0 text-${color}-600 hover:text-${color}-800 transition-colors cursor-pointer`} title="Copiar URL">
                            <Icon name={copiedKey === (extraKey || 'extra') ? "Check" : "Copy"} size={13}/>
                        </button>
                    </div>
                )}
                {link && (
                    <a href={link.url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 text-[11px] text-${color}-600 font-bold hover:underline mt-0.5`}>
                        <Icon name="ExternalLink" size={12}/> {link.label}
                    </a>
                )}
                {links && (
                    <div className="flex gap-3 mt-1">
                        {links.map(l => (
                            <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 text-[11px] text-${color}-600 font-bold hover:underline`}>
                                <Icon name="ExternalLink" size={12}/> {l.label}
                            </a>
                        ))}
                    </div>
                )}
            </div>
        </li>
    );

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <div className="bg-white rounded-[32px] shadow-2xl max-w-2xl w-full p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex justify-between items-start mb-5">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-emerald-100 text-emerald-600 rounded-2xl">
                            <Icon name="Zap" size={26}/>
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-gray-900">Automatizaciones de Ingesta ($0)</h3>
                            <p className="text-xs text-gray-500 font-medium">Recepción y clasificación automática de comprobantes por WhatsApp o Gmail</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600 bg-gray-50 rounded-xl cursor-pointer">
                        <Icon name="X" size={20}/>
                    </button>
                </div>

                {/* Pestañas */}
                <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-2xl mb-5">
                    <button
                        type="button"
                        onClick={() => setActiveTab('whatsapp')}
                        className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            activeTab === 'whatsapp'
                                ? 'bg-white text-emerald-700 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        <Icon name="MessageCircle" size={15} />
                        WhatsApp + Acuse 24hs
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('email')}
                        className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            activeTab === 'email'
                                ? 'bg-white text-blue-700 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        <Icon name="Mail" size={15} />
                        Gmail 24/7 (Gratis)
                    </button>
                </div>

                {activeTab === 'whatsapp' ? (
                    <div className="space-y-5">
                        {/* Cómo funciona + Acuse gratuito */}
                        <div className="bg-emerald-50/70 p-5 rounded-2xl border border-emerald-100 space-y-2">
                            <h4 className="text-xs font-black text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                                <Icon name="CheckCircle" size={14}/> Recepción + Acuse de Recibo Gratuito (Ventana 24 hs)
                            </h4>
                            <p className="text-xs text-emerald-800 leading-relaxed font-medium">
                                Los comprobantes enviados a tu WhatsApp se procesan automáticamente con IA (CUIT, monto, fecha y clasificación). Además, si conectás tu <strong>Meta Cloud API</strong> (<code className="bg-white/80 px-1 rounded">WHATSAPP_ACCESS_TOKEN</code> y <code className="bg-white/80 px-1 rounded">WHATSAPP_PHONE_NUMBER_ID</code>), el portal responde al instante al cliente dentro de la ventana gratuita de 24 hs (<strong>costo $0 en Meta</strong>).
                            </p>
                        </div>

                        {/* URL del Webhook */}
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 block px-1">
                                URL de Webhook WhatsApp Cloud Functions
                            </label>
                            <div className="flex items-center gap-2">
                                <input type="text" readOnly value={WEBHOOK_URL}
                                    className="flex-1 p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-mono text-gray-700 select-all outline-none"
                                />
                                <button onClick={() => copyText('wa_url', WEBHOOK_URL)}
                                    className={`px-4 py-3 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${copiedKey === 'wa_url' ? 'bg-emerald-500 text-white' : 'bg-gray-800 hover:bg-black text-white'}`}
                                >
                                    <Icon name={copiedKey === 'wa_url' ? "Check" : "Copy"} size={14}/>
                                    {copiedKey === 'wa_url' ? '¡Copiado!' : 'Copiar'}
                                </button>
                            </div>
                        </div>

                        {/* Opciones como acordeones */}
                        <div className="space-y-3">
                            <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400 px-1">
                                Elegí tu método de conexión
                            </h4>

                            {/* Opción 1 – Evolution API */}
                            <div className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                                expandedOption === 1 ? 'border-blue-300 bg-blue-50/40' : 'border-gray-200 bg-gray-50 hover:border-blue-200 hover:bg-blue-50/20'
                            }`}>
                                <button onClick={() => setExpandedOption(expandedOption === 1 ? null : 1)}
                                    className="w-full p-4 flex items-center gap-3 text-left cursor-pointer">
                                    <div className="p-2 bg-blue-100 text-blue-700 rounded-xl shrink-0"><Icon name="Smartphone" size={16}/></div>
                                    <div className="flex-1">
                                        <p className="font-black text-gray-800 text-xs">Opción 1: Evolution API / Meta Cloud API</p>
                                        <p className="text-[11px] text-gray-500">Conexión directa sin intermediarios pagos</p>
                                    </div>
                                    <div className={`text-blue-500 transition-transform duration-200 ${expandedOption === 1 ? 'rotate-180' : ''}`}>
                                        <Icon name="ChevronDown" size={18}/>
                                    </div>
                                </button>
                                {expandedOption === 1 && (
                                    <div className="px-4 pb-5 space-y-4">
                                        <ol className="space-y-3">
                                            <StepItem step={1} color="blue"
                                                title="Configurá tu instancia de WhatsApp"
                                                desc="Vinculá tu número en Meta Developers (Cloud API gratuita en respuestas 24hs) o en Evolution API."
                                                link={{ label: "Ver documentación de Evolution API →", url: "https://doc.evolution-api.com/v2/pt/get-started/introduction" }}
                                            />
                                            <StepItem step={2} color="blue"
                                                title="Ingresá la URL del Webhook"
                                                desc="Configurá la cabecera x-webhook-secret (o firma HMAC x-hub-signature-256) y pegá esta URL:"
                                                extra={WEBHOOK_URL}
                                                extraKey="wa_step_1"
                                            />
                                            <StepItem step={3} color="blue"
                                                title="¡Listo! Recepción y acuse automáticos"
                                                desc="Cada imagen o PDF que llegue se clasifica con Gemini, se vincula por teléfono o CUIT y confirma recepción."
                                            />
                                        </ol>
                                    </div>
                                )}
                            </div>

                            {/* Opción 2 – Make / n8n / Zapier */}
                            <div className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                                expandedOption === 2 ? 'border-indigo-300 bg-indigo-50/40' : 'border-gray-200 bg-gray-50 hover:border-indigo-200 hover:bg-indigo-50/20'
                            }`}>
                                <button onClick={() => setExpandedOption(expandedOption === 2 ? null : 2)}
                                    className="w-full p-4 flex items-center gap-3 text-left cursor-pointer">
                                    <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl shrink-0"><Icon name="Layers" size={16}/></div>
                                    <div className="flex-1">
                                        <p className="font-black text-gray-800 text-xs">Opción 2: Make / n8n / Zapier</p>
                                        <p className="text-[11px] text-gray-500">Si ya tenés un flujo externo de automatización</p>
                                    </div>
                                    <div className={`text-indigo-500 transition-transform duration-200 ${expandedOption === 2 ? 'rotate-180' : ''}`}>
                                        <Icon name="ChevronDown" size={18}/>
                                    </div>
                                </button>
                                {expandedOption === 2 && (
                                    <div className="px-4 pb-5 space-y-4">
                                        <ol className="space-y-3">
                                            <StepItem step={1} color="indigo"
                                                title="Agregá un paso HTTP POST"
                                                desc="Apuntá el módulo HTTP Request con método POST a la siguiente URL:"
                                                extra={WEBHOOK_URL}
                                                extraKey="wa_step_2"
                                            />
                                            <StepItem step={2} color="indigo"
                                                title="Mapeá los campos"
                                                desc="Enviá senderPhone, senderName, note y fileBase64 (o mediaUrl HTTPS pública) junto a tu cabecera x-webhook-secret."
                                            />
                                        </ol>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-5">
                        {/* Explicación Gmail Costo $0 */}
                        <div className="bg-blue-50/70 p-5 rounded-2xl border border-blue-100 space-y-2">
                            <h4 className="text-xs font-black text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                                <Icon name="Mail" size={14}/> Ingesta Automática desde tu Gmail 24/7 (Costo Extra $0)
                            </h4>
                            <p className="text-xs text-blue-800 leading-relaxed font-medium">
                                Sin pagar servidores ni suscripciones externas: usá <strong>Google Apps Script</strong> (incluido gratis en tu cuenta Google) para enviar automáticamente todas las facturas PDF, tickets y VEPs que recibas en la etiqueta <code className="bg-white/80 px-1.5 py-0.5 rounded font-bold">Facturas-GyR</code> directo al motor OCR del portal, con deduplicación SHA-256 y seguridad fail-closed.
                            </p>
                        </div>

                        {/* Endpoint Email Ingest */}
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 block px-1">
                                Endpoint Seguro de Ingesta de Correo (Cloud Function)
                            </label>
                            <div className="flex items-center gap-2">
                                <input type="text" readOnly value={EMAIL_INGEST_WEBHOOK_URL}
                                    className="flex-1 p-3 bg-gray-50 border border-gray-200 rounded-xl text-xs font-mono text-gray-700 select-all outline-none"
                                />
                                <button onClick={() => copyText('email_url', EMAIL_INGEST_WEBHOOK_URL)}
                                    className={`px-4 py-3 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${copiedKey === 'email_url' ? 'bg-blue-600 text-white' : 'bg-gray-800 hover:bg-black text-white'}`}
                                >
                                    <Icon name={copiedKey === 'email_url' ? "Check" : "Copy"} size={14}/>
                                    {copiedKey === 'email_url' ? '¡Copiado!' : 'Copiar'}
                                </button>
                            </div>
                        </div>

                        {/* Pasos rápidos */}
                        <ol className="space-y-3 bg-slate-50/70 p-4 rounded-2xl border border-slate-200/80">
                            <StepItem step={1} color="blue"
                                title="Creá la etiqueta 'Facturas-GyR' en tu Gmail"
                                desc="Podés crear un filtro automático en Gmail para etiquetar facturas de proveedores, clientes o VEPs."
                            />
                            <StepItem step={2} color="blue"
                                title="Pegá el conector en Google Apps Script"
                                desc="Entrá en script.google.com, creá un proyecto nuevo y pegá el código de abajo. Guardá el secreto compartido en Propiedades del Proyecto como EMAIL_INGEST_SECRET."
                                link={{ label: "Abrir Google Apps Script (Gratis) →", url: "https://script.google.com" }}
                            />
                            <StepItem step={3} color="blue"
                                title="Activá el disparador cada 10 minutos"
                                desc="En el ícono de reloj (Activadores), programá 'procesarFacturasGmail' cada 10 minutos. Los correos procesados pasan automáticamente a 'Facturas-GyR/Procesado'."
                            />
                        </ol>

                        {/* Código listo para copiar */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between px-1">
                                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                                    Código Google Apps Script (Listo para copiar)
                                </span>
                                <button
                                    type="button"
                                    onClick={() => copyText('apps_script', APPS_SCRIPT_TEMPLATE)}
                                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                        copiedKey === 'apps_script' ? 'bg-emerald-600 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'
                                    }`}
                                >
                                    <Icon name={copiedKey === 'apps_script' ? "Check" : "Copy"} size={13} />
                                    {copiedKey === 'apps_script' ? '¡Script Copiado!' : 'Copiar Script'}
                                </button>
                            </div>
                            <pre className="p-3.5 bg-slate-900 text-slate-100 rounded-2xl text-[10px] font-mono overflow-x-auto max-h-48 leading-relaxed">
                                {APPS_SCRIPT_TEMPLATE}
                            </pre>
                        </div>
                    </div>
                )}

                <button onClick={onClose}
                    className="mt-6 w-full py-3.5 bg-gray-900 hover:bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-lg cursor-pointer"
                >
                    Entendido
                </button>
            </div>
        </div>
    );
};

export default WhatsAppConnectionModal;
