import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { db, q, setAjuste } from './db';

// Pega aquí el "ID de cliente de aplicación web" creado en Google Cloud (ver README).
export const WEB_CLIENT_ID = '9269823541-bd8b4cjttub6nl2lengg4apa7vgpdmfu.apps.googleusercontent.com';
GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, scopes: ['https://www.googleapis.com/auth/drive.file'] });

const TABLAS = ['ferias', 'productos', 'ventas', 'items', 'movs', 'colores', 'stock_color', 'pedidos', 'filamentos'];
const NAME = 'ventas3d-backup.json';
const H = async () => ({ Authorization: 'Bearer ' + (await GoogleSignin.getTokens()).accessToken });
const ok = (r: Response) => { if (!r.ok) throw new Error('Drive respondió ' + r.status); return r; };

export async function signIn() { await GoogleSignin.hasPlayServices(); await GoogleSignin.signIn(); }
export const signedIn = async () => !!(await GoogleSignin.hasPreviousSignIn());

async function findId(h: any): Promise<string | undefined> {
  const u = 'https://www.googleapis.com/drive/v3/files?fields=files(id)&q=' + encodeURIComponent(`name='${NAME}' and trashed=false`);
  return (await ok(await fetch(u, { headers: h })).json()).files?.[0]?.id;
}

async function subir() {
  const h = await H();
  const body = JSON.stringify(Object.fromEntries(TABLAS.map(t => [t, q('SELECT * FROM ' + t)])));
  const id = await findId(h);
  if (id) {
    ok(await fetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`,
      { method: 'PATCH', headers: { ...h, 'Content-Type': 'application/json' }, body }));
  } else {
    const b = 'b0und4ry';
    ok(await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST', headers: { ...h, 'Content-Type': 'multipart/related; boundary=' + b },
      body: `--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({ name: NAME })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`,
    }));
  }
}

export async function backupNow() {
  try {
    await subir();
    setAjuste('copia_ok', new Date().toISOString());
    setAjuste('copia_error', '');
  } catch (e: any) {
    setAjuste('copia_error', new Date().toISOString() + '|' + String(e?.message || e));
    throw e;
  }
}

export async function restoreLatest() {
  const h = await H();
  const id = await findId(h);
  if (!id) throw new Error('No hay copia de seguridad en tu Drive');
  const data = await ok(await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { headers: h })).json();
  db.withTransactionSync(() => {
    for (const t of TABLAS) {
      db.runSync('DELETE FROM ' + t);
      for (const r of data[t] || []) {
        const k = Object.keys(r);
        db.runSync(`INSERT INTO ${t}(${k.join(',')}) VALUES(${k.map(() => '?').join(',')})`, k.map(c => r[c]));
      }
    }
  });
}

let timer: any;
// Copia automática: 15 segundos después del último cambio, si hay sesión iniciada y conexión.
export function scheduleBackup() {
  clearTimeout(timer);
  timer = setTimeout(async () => { try { if (await signedIn()) await backupNow(); } catch {} }, 15000);
}
