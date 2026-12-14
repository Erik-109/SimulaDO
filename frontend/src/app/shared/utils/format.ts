export function formatFecha(val: unknown): string {
  if (!val) return '—';
  try {
    let d: Date;
    if (typeof val === 'string') d = new Date(val);
    else if (val instanceof Date) d = val;
    else if (typeof val === 'object' && val !== null && '_seconds' in val) {
      d = new Date((val as { _seconds: number })._seconds * 1000);
    } else if (typeof val === 'object' && val !== null && 'seconds' in val) {
      d = new Date((val as { seconds: number }).seconds * 1000);
    } else {
      d = new Date(val as string);
    }
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return '—';
  }
}

export type BadgeVariant = 'neutral' | 'ok' | 'error';

export function badgeClass(variant: BadgeVariant): string {
  if (variant === 'ok') return 'badge badge-ok';
  if (variant === 'error') return 'badge badge-error';
  return 'badge';
}

export function estadoExamenVariant(estado: string): BadgeVariant {
  return estado === 'publicado' ? 'ok' : 'neutral';
}

export function estadoUsuarioVariant(estado: string): BadgeVariant {
  return estado === 'activo' ? 'ok' : 'neutral';
}

export function segundosATexto(total: number): string {
  const s = Math.max(0, Math.floor(total));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(seg)}`;
}
