import type { IncomingHttpHeaders } from 'node:http';
import type { GameMode } from '@uno-chamuyo/shared';

const VISIT_DEDUPE_MS = 2 * 60 * 1000;
const recentVisits = new Map<string, number>();

function getHeader(
  headers: IncomingHttpHeaders,
  name: string,
): string | undefined {
  const val = headers[name];
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) return val[0];
  return undefined;
}

export function extractClientIp(
  headers: IncomingHttpHeaders,
  fallbackAddress?: string,
): string {
  const xff = getHeader(headers, 'x-forwarded-for');
  const raw = xff?.split(',')[0]?.trim() || getHeader(headers, 'x-real-ip') || fallbackAddress || 'desconocida';
  return raw.replace(/^::ffff:/, '');
}

export function summarizeUserAgent(uaRaw?: string): {
  label: string;
  isPreviewBot: boolean;
} {
  const ua = (uaRaw ?? '').trim();
  if (!ua) return { label: 'Desconocido', isPreviewBot: false };

  if (/Render\/|kube-probe|UptimeRobot|HealthCheck/i.test(ua)) {
    return { label: 'HealthCheck', isPreviewBot: true };
  }
  if (/^WhatsApp\//i.test(ua) || /facebookexternalhit|TelegramBot/i.test(ua)) {
    return { label: `Vista previa (${ua.split('/')[0]})`, isPreviewBot: true };
  }

  let os = 'Otro SO';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'Mac';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Navegador';
  if (/WhatsApp/i.test(ua)) browser = 'WhatsApp WebView';
  else if (/Instagram/i.test(ua)) browser = 'Instagram WebView';
  else if (/EdgA?|EdgiOS/i.test(ua)) browser = 'Edge';
  else if (/CriOS|Chrome/i.test(ua)) browser = 'Chrome';
  else if (/FxiOS|Firefox/i.test(ua)) browser = 'Firefox';
  else if (/Safari/i.test(ua)) browser = 'Safari';

  return { label: `${os} · ${browser}`, isPreviewBot: false };
}

function formatNowArg(): string {
  try {
    return new Intl.DateTimeFormat('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return new Date().toISOString();
  }
}

async function sendTelegramMessage(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return;

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.warn(`[telegram] Error ${res.status}: ${body}`);
    }
  } catch (err) {
    console.warn(
      `[telegram] No se pudo enviar aviso: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

function pruneVisitsIfNeeded(now: number): void {
  if (recentVisits.size < 300) return;
  for (const [key, ts] of recentVisits) {
    if (now - ts > VISIT_DEDUPE_MS) {
      recentVisits.delete(key);
    }
  }
}

export function logPageVisit(params: {
  ip: string;
  userAgent?: string;
  roomCode?: string;
}): void {
  const { label, isPreviewBot } = summarizeUserAgent(params.userAgent);
  if (label === 'HealthCheck') return;

  const now = Date.now();
  const key = `${params.ip}|${label}|${params.roomCode ?? ''}`;
  const last = recentVisits.get(key);
  if (last && now - last < VISIT_DEDUPE_MS) return;

  pruneVisitsIfNeeded(now);
  recentVisits.set(key, now);

  const roomPart = params.roomCode ? ` (link sala ${params.roomCode})` : '';
  const prefix = isPreviewBot ? '🔗 Link compartido/previsualizado' : '👀 Alguien abrió la web';
  const msg = `${prefix}${roomPart}\nDispositivo: ${label}\nIP: ${params.ip}\nHora: ${formatNowArg()}`;

  console.log(`[activity] ${prefix}${roomPart} | ${label} | ${params.ip}`);
  void sendTelegramMessage(msg);
}

export function logRoomCreated(params: {
  nickname: string;
  roomCode: string;
  mode: GameMode;
  ip: string;
  userAgent?: string;
}): void {
  const { label } = summarizeUserAgent(params.userAgent);
  const msg = `🏠 Nueva sala ${params.roomCode}\nAnfitrión: ${params.nickname}\nModo: ${params.mode}\nDispositivo: ${label}\nIP: ${params.ip}\nHora: ${formatNowArg()}`;

  console.log(
    `[activity] Sala creada ${params.roomCode} por "${params.nickname}" (${params.mode}) | ${label} | ${params.ip}`,
  );
  void sendTelegramMessage(msg);
}

export function logRoomJoined(params: {
  nickname: string;
  roomCode: string;
  players: string[];
  ip: string;
  userAgent?: string;
}): void {
  const { label } = summarizeUserAgent(params.userAgent);
  const msg = `🙋 Se unió a sala ${params.roomCode}\nApodo: ${params.nickname}\nJugadores (${params.players.length}): ${params.players.join(', ')}\nDispositivo: ${label}\nIP: ${params.ip}\nHora: ${formatNowArg()}`;

  console.log(
    `[activity] "${params.nickname}" se unió a ${params.roomCode} (${params.players.join(', ')}) | ${label} | ${params.ip}`,
  );
  void sendTelegramMessage(msg);
}

export function logGameStarted(params: {
  roomCode: string;
  mode: GameMode;
  players: string[];
  isRematch: boolean;
}): void {
  const title = params.isRematch ? '🔁 Revancha iniciada' : '🎮 Partida iniciada';
  const msg = `${title} en ${params.roomCode}\nModo: ${params.mode}\nJugadores: ${params.players.join(', ')}\nHora: ${formatNowArg()}`;

  console.log(
    `[activity] ${title} en ${params.roomCode} (${params.mode}): ${params.players.join(', ')}`,
  );
  void sendTelegramMessage(msg);
}
