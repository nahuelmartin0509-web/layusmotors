/**
 * Formatea un monto en Pesos Argentinos: $ 1.300.000
 */
export function formatARS(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(rounded);
  return `$ ${formatted}`;
}

/**
 * Formatea una fecha ISO (YYYY-MM-DD) o Date a DD/MM/AAAA
 */
export function formatDateAR(dateStr?: string | null): string {
  if (!dateStr) return '—';
  // Handle YYYY-MM-DD directly to avoid timezone shift
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Formatea fecha y hora actual en formato argentino DD/MM/AAAA HH:mm
 */
export function formatDateTimeAR(isoString?: string): string {
  const d = isoString ? new Date(isoString) : new Date();
  if (isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

/**
 * Retorna la fecha de hoy en formato YYYY-MM-DD (hora local)
 */
export function getTodayISO(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Suma meses a una fecha YYYY-MM-DD manteniendo el día
 */
export function addMonthsISO(dateStr: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);

  const d = new Date(year, month + months, day);
  // Handle end-of-month overflow (e.g. Jan 31 + 1 month -> Feb 28)
  if (d.getDate() !== day) {
    d.setDate(0);
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Diferencia en días entre dos fechas YYYY-MM-DD (target - base)
 */
export function diffDaysISO(targetDate: string, baseDate: string = getTodayISO()): number {
  const [ty, tm, td] = targetDate.split('-').map(Number);
  const [by, bm, bd] = baseDate.split('-').map(Number);
  const t = new Date(ty, tm - 1, td).getTime();
  const b = new Date(by, bm - 1, bd).getTime();
  return Math.round((t - b) / (1000 * 60 * 60 * 24));
}

/**
 * Limpia un número de teléfono argentino para link de WhatsApp: https://wa.me/549...
 */
export function buildWhatsAppUrl(phone: string, message: string): string {
  let digits = phone.replace(/\D/g, '');
  if (!digits) {
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }
  if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (!digits.startsWith('54')) {
    digits = `549${digits}`;
  } else if (digits.startsWith('54') && !digits.startsWith('549')) {
    digits = `549${digits.slice(2)}`;
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
