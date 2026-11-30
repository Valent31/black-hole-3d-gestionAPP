import * as SQLite from 'expo-sqlite';
import { FERIAS, PRODS, VENTAS } from './seed';

export const db = SQLite.openDatabaseSync('ventas3d.db');
export type Prod = {
  id: string; nombre: string; cat: string; precio: number; costo: number | null;
  stock: number; minimo: number; activo: number; pc: number;
  combo_n: number | null; combo_precio: number | null; combo_extra: number | null;
};
export type Item = { pid: string; color: string; cant: number };
export type Pedido = { id: string; fecha: string; cliente: string; contacto: string; producto: string; total: number; sena: number; notas: string; estado: string; venta: string | null };
export type Fil = { id: string; material: string; color: string; marca: string; rollos: number; minimo: number; precio: number | null };
export const q = <T = any>(s: string, p: any[] = []) => db.getAllSync(s, p) as T[];
const now = () => new Date().toISOString();
const tieneCol = (t: string, c: string) => q<any>(`PRAGMA table_info(${t})`).some(r => r.name === c);

export function init() {
  db.execSync(`
  CREATE TABLE IF NOT EXISTS ferias(id TEXT PRIMARY KEY, lugar TEXT, obs TEXT);
  CREATE TABLE IF NOT EXISTS productos(id TEXT PRIMARY KEY, nombre TEXT, cat TEXT, precio REAL, costo REAL,
    activo INTEGER DEFAULT 1, tiempo TEXT, stock REAL DEFAULT 0, minimo REAL DEFAULT 0,
    combo_n INTEGER, combo_precio REAL, combo_extra REAL);
  CREATE TABLE IF NOT EXISTS ventas(id TEXT PRIMARY KEY, fecha TEXT, feria TEXT, pago TEXT,
    total REAL, calc REAL, anulada INTEGER DEFAULT 0, obs TEXT);
  CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY AUTOINCREMENT, venta TEXT, producto TEXT,
    color TEXT, cant REAL, costo REAL);
  CREATE TABLE IF NOT EXISTS movs(id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT, producto TEXT,
    delta REAL, motivo TEXT);
  CREATE TABLE IF NOT EXISTS ajustes(k TEXT PRIMARY KEY, v TEXT);`);
  // Migraciones que solo agregan: no tocan ni borran datos existentes.
  if (!tieneCol('productos', 'pc')) db.execSync('ALTER TABLE productos ADD COLUMN pc INTEGER DEFAULT 0');
  if (!tieneCol('movs', 'color')) db.execSync('ALTER TABLE movs ADD COLUMN color TEXT');
  if (!tieneCol('items', 'nombre')) db.execSync('ALTER TABLE items ADD COLUMN nombre TEXT');
  db.execSync(`
  CREATE TABLE IF NOT EXISTS pedidos(id TEXT PRIMARY KEY, fecha TEXT, cliente TEXT, contacto TEXT, producto TEXT,
    total REAL, sena REAL DEFAULT 0, notas TEXT, estado TEXT DEFAULT 'Pendiente', venta TEXT);
  CREATE TABLE IF NOT EXISTS filamentos(id TEXT PRIMARY KEY, material TEXT, color TEXT, marca TEXT,
    rollos REAL DEFAULT 0, minimo REAL DEFAULT 0, precio REAL);
  CREATE INDEX IF NOT EXISTS ix_ped_estado ON pedidos(estado, fecha);`);
  db.execSync(`
  CREATE TABLE IF NOT EXISTS colores(producto TEXT, color TEXT, PRIMARY KEY(producto, color));
  CREATE TABLE IF NOT EXISTS stock_color(producto TEXT, color TEXT, cant REAL DEFAULT 0, PRIMARY KEY(producto, color));
  CREATE INDEX IF NOT EXISTS ix_v_fecha ON ventas(fecha);
  CREATE INDEX IF NOT EXISTS ix_v_feria ON ventas(feria, fecha);
  CREATE INDEX IF NOT EXISTS ix_i_venta ON items(venta);
  CREATE INDEX IF NOT EXISTS ix_i_prod ON items(producto);`);
  if (q('SELECT 1 FROM productos LIMIT 1').length) return;
  db.withTransactionSync(() => {
    FERIAS.split('\n').forEach(l => {
      const [id, lugar, obs] = l.split('|');
      db.runSync('INSERT INTO ferias VALUES(?,?,?)', [id, lugar, obs]);
    });
    PRODS.trim().split('\n').forEach(l => {
      const [id, n, c, p, s, m] = l.split('|');
      db.runSync('INSERT INTO productos(id,nombre,cat,precio,stock,minimo) VALUES(?,?,?,?,?,?)', [id, n, c, +p, +s, +m]);
    });
    db.runSync('UPDATE productos SET combo_n=3, combo_precio=5000, combo_extra=2500 WHERE id=?', ['P001']);
    let fecha = '', feria = '', i = 0;
    VENTAS.trim().split('\n').forEach(l => {
      if (l.startsWith('#')) { [fecha, feria] = l.slice(1).split('|'); return; }
      const [n, col, c, t, o] = l.split('|');
      const p = q<Prod>('SELECT id FROM productos WHERE nombre=?', [n])[0];
      const id = 'V' + String(++i).padStart(3, '0');
      db.runSync('INSERT INTO ventas(id,fecha,feria,pago,total,calc,obs) VALUES(?,?,?,?,?,?,?)',
        [id, fecha + 'T12:00:00.000Z', feria, 'Sin dato', +t, +t, o || '']);
      db.runSync('INSERT INTO items(venta,producto,color,cant,costo) VALUES(?,?,?,?,NULL)', [id, p.id, col, +c]);
    });
  });
}

/* ---------- ajustes y configuración ---------- */
export const ajuste = (k: string): string | null => q<any>('SELECT v FROM ajustes WHERE k=?', [k])[0]?.v ?? null;
export const setAjuste = (k: string, v: string) => db.runSync('INSERT OR REPLACE INTO ajustes(k,v) VALUES(?,?)', [k, v]);
export const cfg = () => ({
  mb: +(ajuste('mb') ?? 30), ma: +(ajuste('ma') ?? 55), dias: +(ajuste('dias') ?? 30), min: +(ajuste('min') ?? 4),
  theme: ajuste('theme') ?? 'auto',
});

/* ---------- precios y reglas ---------- */
export const price = (p: Prod, n: number) =>
  p.combo_n ? Math.floor(n / p.combo_n) * (p.combo_precio || 0) + (n % p.combo_n) * (p.combo_extra || 0) : n * p.precio;
export const unit = (p: Prod) => (p.combo_n && p.combo_precio ? p.combo_precio / p.combo_n : p.precio);
export const margen = (p: Prod): number | null => (p.costo == null || !unit(p) ? null : ((unit(p) - p.costo) / unit(p)) * 100);
export const bajo = (p: Prod) => p.minimo > 0 && p.stock <= p.minimo;

/* ---------- colores y stock por color ---------- */
export const colores = () => {
  const m: Record<string, string[]> = {};
  q<any>('SELECT producto, color FROM colores ORDER BY color').forEach(r => (m[r.producto] = m[r.producto] || []).push(r.color));
  return m;
};
export const stockColor = () => {
  const m: Record<string, Record<string, number>> = {};
  q<any>('SELECT producto, color, cant FROM stock_color').forEach(r => ((m[r.producto] = m[r.producto] || {})[r.color] = r.cant));
  return m;
};
export const coloresUsados = (pid: string) =>
  q<any>("SELECT color, COUNT(*) c FROM items WHERE producto=? AND color!='' GROUP BY color ORDER BY c DESC LIMIT 8", [pid]).map(r => r.color as string);

function mover(pid: string, d: number, motivo: string, color = '') {
  db.runSync('UPDATE productos SET stock=stock+? WHERE id=?', [d, pid]);
  if (color) db.runSync('INSERT INTO stock_color(producto,color,cant) VALUES(?,?,?) ON CONFLICT(producto,color) DO UPDATE SET cant=cant+?', [pid, color, d, d]);
  db.runSync('INSERT INTO movs(fecha,producto,delta,motivo,color) VALUES(?,?,?,?,?)', [now(), pid, d, motivo, color]);
}
const esPc = (pid: string) => !!q<any>('SELECT pc FROM productos WHERE id=?', [pid])[0]?.pc;

export function registrarVenta(feria: string, pago: string, items: Item[], total: number, calc: number) {
  const id = 'V' + Date.now();
  db.withTransactionSync(() => {
    db.runSync('INSERT INTO ventas(id,fecha,feria,pago,total,calc,obs) VALUES(?,?,?,?,?,?,?)', [id, now(), feria, pago, total, calc, '']);
    for (const it of items) {
      const p = q<any>('SELECT costo, pc FROM productos WHERE id=?', [it.pid])[0];
      db.runSync('INSERT INTO items(venta,producto,color,cant,costo) VALUES(?,?,?,?,?)', [id, it.pid, it.color, it.cant, p.costo]);
      mover(it.pid, -it.cant, 'Venta ' + id, p.pc ? it.color : '');
    }
  });
}
export function anularVenta(id: string) {
  db.withTransactionSync(() => {
    q<any>("SELECT producto, color, cant FROM items WHERE venta=? AND producto!=''", [id]).forEach(i => mover(i.producto, i.cant, 'Anulación ' + id, esPc(i.producto) ? i.color : ''));
    db.runSync('UPDATE ventas SET anulada=1 WHERE id=?', [id]);
    db.runSync("UPDATE pedidos SET estado='Listo', venta=NULL WHERE venta=?", [id]);
  });
}
export const sumarStock = (pid: string, n: number, color = '') => mover(pid, n, 'Impresión', color);
export function contarStock(pid: string, nuevo: number, color = '') {
  const actual = color
    ? q<any>('SELECT cant FROM stock_color WHERE producto=? AND color=?', [pid, color])[0]?.cant ?? 0
    : q<Prod>('SELECT stock FROM productos WHERE id=?', [pid])[0].stock;
  mover(pid, nuevo - actual, `Conteo: de ${actual} a ${nuevo}`, color);
}

const num = (s: any) => { const n = parseFloat(String(s).replace(',', '.')); return isNaN(n) ? null : n; };
/** Devuelve un mensaje de error, o null si se guardó bien. */
export function guardarProducto(id: string | undefined, v: any): string | null {
  const cols = [...new Set(String(v.colores || '').split(',').map((x: string) => x.trim()).filter(Boolean))] as string[];
  const pc = String(v.pc) === '1' && cols.length > 0 ? 1 : 0;
  if (id && pc) {
    const perdido = q<any>('SELECT color, cant FROM stock_color WHERE producto=? AND cant>0', [id]).find(r => !cols.includes(r.color));
    if (perdido) return `No puedes quitar el color ${perdido.color}: todavía tiene ${perdido.cant} unidades. Cuéntalo en 0 primero.`;
  }
  const cn = num(v.combo_n), hayCombo = !!cn && cn > 0;
  const vals = [v.nombre.trim(), v.cat.trim(), num(v.precio) ?? 0, num(v.costo), num(v.minimo) ?? 0, String(v.activo) === '0' ? 0 : 1, pc,
    hayCombo ? cn : null, hayCombo ? num(v.combo_precio) : null, hayCombo ? num(v.combo_extra) : null];
  const pid = id || 'P' + Date.now();
  db.withTransactionSync(() => {
    if (id) db.runSync('UPDATE productos SET nombre=?,cat=?,precio=?,costo=?,minimo=?,activo=?,pc=?,combo_n=?,combo_precio=?,combo_extra=? WHERE id=?', [...vals, id]);
    else db.runSync('INSERT INTO productos(nombre,cat,precio,costo,minimo,activo,pc,combo_n,combo_precio,combo_extra,id) VALUES(?,?,?,?,?,?,?,?,?,?,?)', [...vals, pid]);
    db.runSync('DELETE FROM colores WHERE producto=?', [pid]);
    cols.forEach(c => db.runSync('INSERT INTO colores(producto,color) VALUES(?,?)', [pid, c]));
    if (pc) {
      const hay = q<any>('SELECT COUNT(*) n FROM stock_color WHERE producto=?', [pid])[0].n;
      const total = q<Prod>('SELECT stock FROM productos WHERE id=?', [pid])[0].stock;
      cols.forEach((c, i) => db.runSync('INSERT OR IGNORE INTO stock_color(producto,color,cant) VALUES(?,?,?)', [pid, c, hay === 0 && i === 0 ? total : 0]));
      db.runSync(`DELETE FROM stock_color WHERE producto=? AND color NOT IN (${cols.map(() => '?').join(',')})`, [pid, ...cols]);
      db.runSync('UPDATE productos SET stock=(SELECT COALESCE(SUM(cant),0) FROM stock_color WHERE producto=?) WHERE id=?', [pid, pid]);
    } else {
      db.runSync('DELETE FROM stock_color WHERE producto=?', [pid]);
    }
  });
  return null;
}
export const guardarFeria = (lugar: string, obs: string) =>
  db.runSync('INSERT INTO ferias VALUES(?,?,?)', ['F' + Date.now(), lugar.trim(), obs]);

/* ---------- reportes (consultas agregadas, con índices) ---------- */
export function reporte(d: string, h: string, feria: string) {
  const a: any[] = [d, h]; const f = feria === 'todo' ? '' : ' AND v.feria=?'; if (feria !== 'todo') a.push(feria);
  const w = `v.anulada=0 AND v.fecha>=? AND v.fecha<?${f}`;
  const t = q<any>(`SELECT COUNT(*) n, COALESCE(SUM(v.total),0) t FROM ventas v WHERE ${w}`, a)[0];
  const g = q<any>(`SELECT COALESCE(SUM(CASE WHEN x.sc=0 THEN x.total-x.cs END),0) gan, COALESCE(SUM(x.sc>0),0) sin FROM
    (SELECT v.id, v.total, SUM(COALESCE(i.costo,0)*i.cant) cs, SUM(i.costo IS NULL) sc FROM ventas v JOIN items i ON i.venta=v.id WHERE ${w} GROUP BY v.id) x`, a)[0];
  const combos = q<any>(`SELECT COALESCE(SUM(CAST(g.n AS INTEGER)/p.combo_n),0) c FROM
    (SELECT i.producto, SUM(i.cant) n FROM items i JOIN ventas v ON v.id=i.venta WHERE ${w} GROUP BY v.id, i.producto) g
    JOIN productos p ON p.id=g.producto WHERE p.combo_n>0`, a)[0].c;
  const un: Record<string, number> = {};
  q<any>(`SELECT CASE WHEN i.producto='' THEN COALESCE(i.nombre,'Pedido') ELSE i.producto END p, SUM(i.cant) n FROM items i JOIN ventas v ON v.id=i.venta WHERE ${w} GROUP BY p`, a).forEach(r => (un[r.p] = r.n));
  const fer = q<any>(`SELECT v.feria f, SUM(v.total) t FROM ventas v WHERE ${w} GROUP BY v.feria`, a);
  return { n: t.n as number, total: t.t as number, gan: g.gan as number, sin: g.sin as number, combos: combos as number, un, fer };
}
export function globales(desdeVentana: string) {
  const mapa = (sql: string, p: any[] = []) => { const m: Record<string, number> = {}; q<any>(sql, p).forEach(r => (m[r.p] = r.n)); return m; };
  const base = "SELECT i.producto p, SUM(i.cant) n FROM items i JOIN ventas v ON v.id=i.venta WHERE v.anulada=0 AND i.producto!=''";
  return { total: mapa(`${base} GROUP BY i.producto`), reciente: mapa(`${base} AND v.fecha>=? GROUP BY i.producto`, [desdeVentana]) };
}
export function listaVentas(d: string, h: string, feria: string, limite: number, off: string) {
  const a: any[] = [d, h]; const f = feria === 'todo' ? '' : ' AND v.feria=?'; if (feria !== 'todo') a.push(feria);
  const w = `v.fecha>=? AND v.fecha<?${f}`;
  const filas = q<any>(`SELECT v.* FROM ventas v WHERE ${w} ORDER BY v.fecha DESC LIMIT ?`, [...a, limite]);
  const cuenta = q<any>(`SELECT COUNT(*) n FROM ventas v WHERE ${w}`, a)[0].n as number;
  const dias: Record<string, number> = {};
  q<any>(`SELECT strftime('%Y-%m-%d', v.fecha, ?) d, SUM(v.total) t FROM ventas v WHERE v.anulada=0 AND ${w} GROUP BY d`, [off, ...a]).forEach(r => (dias[r.d] = r.t));
  return { filas, cuenta, dias };
}
export const cuentaVentas = (d: string, h: string, feria: string) => {
  const a: any[] = [d, h]; const f = feria === 'todo' ? '' : ' AND feria=?'; if (feria !== 'todo') a.push(feria);
  return q<any>(`SELECT COUNT(*) n FROM ventas WHERE fecha>=? AND fecha<?${f}`, a)[0].n as number;
};

/* ---------- exportar ---------- */
const csv = (rows: any[]) => {
  if (!rows.length) return '';
  const k = Object.keys(rows[0]);
  const e = (x: any) => '"' + String(x ?? '').replace(/"/g, '""') + '"';
  return [k.join(','), ...rows.map(r => k.map(c => e(r[c])).join(','))].join('\n');
};
export const csvVentas = () => csv(q(`SELECT v.id Id_Venta, substr(v.fecha,1,10) Fecha, v.feria Id_Feria, COALESCE(p.nombre, i.nombre) Producto,
  i.color Color, i.cant Cantidad, v.total Importe_Total, v.pago Pago, v.anulada Anulada, v.obs Observaciones
  FROM ventas v JOIN items i ON i.venta=v.id LEFT JOIN productos p ON p.id=i.producto ORDER BY v.fecha`));
export const csvProductos = () => csv(q('SELECT id ID_Producto, nombre Nombre, cat Categoria, precio Precio_Habitual, costo Costo_en_Pesos, stock Stock_Actual, minimo Stock_Minimo, activo Activo FROM productos'));

/* ---------- pedidos ---------- */
export function guardarPedido(id: string | undefined, v: any): string | null {
  const total = num(v.total), sena = String(v.sena).trim() === '' ? 0 : num(v.sena);
  if (!v.producto.trim()) return 'Escribe el producto del pedido.';
  if (total == null || total < 0) return 'Escribe el total a cobrar.';
  if (sena == null || sena < 0 || sena > total) return 'Revisa la seña: no puede ser mayor que el total.';
  const vals = [v.cliente.trim(), v.contacto.trim(), v.producto.trim(), total, sena, v.notas.trim()];
  if (id) db.runSync('UPDATE pedidos SET cliente=?,contacto=?,producto=?,total=?,sena=?,notas=? WHERE id=?', [...vals, id]);
  else db.runSync("INSERT INTO pedidos(cliente,contacto,producto,total,sena,notas,id,fecha,estado) VALUES(?,?,?,?,?,?,?,?,'Pendiente')", [...vals, 'PD' + Date.now(), now()]);
  return null;
}
export const estadoPedido = (id: string, estado: string) => db.runSync('UPDATE pedidos SET estado=? WHERE id=?', [estado, id]);
export const eliminarPedido = (id: string) => db.runSync('DELETE FROM pedidos WHERE id=?', [id]);
/** Convierte el pedido en una venta con el nombre del pedido; no toca el stock. */
export function entregarPedido(id: string, feria: string, pago: string) {
  const p = q<Pedido>('SELECT * FROM pedidos WHERE id=?', [id])[0];
  if (!p || p.estado === 'Entregado') return;
  const vid = 'V' + Date.now();
  db.withTransactionSync(() => {
    db.runSync('INSERT INTO ventas(id,fecha,feria,pago,total,calc,obs) VALUES(?,?,?,?,?,?,?)', [vid, now(), feria, pago, p.total, p.total, 'Pedido de ' + (p.cliente || 'cliente')]);
    db.runSync("INSERT INTO items(venta,producto,color,cant,costo,nombre) VALUES(?,'','',1,NULL,?)", [vid, p.producto]);
    db.runSync("UPDATE pedidos SET estado='Entregado', venta=? WHERE id=?", [vid, id]);
  });
}

/* ---------- filamento ---------- */
export const bajoFil = (f: Fil) => f.rollos <= f.minimo;
export function guardarFil(id: string | undefined, v: any): string | null {
  if (!v.material.trim() || !v.color.trim()) return 'Escribe el material y el color.';
  const rollos = num(v.rollos), minimo = num(v.minimo), precio = String(v.precio).trim() === '' ? null : num(v.precio);
  if (rollos == null || rollos < 0) return 'Revisa la cantidad de rollos.';
  if (minimo == null || minimo < 0) return 'Revisa el mínimo para el aviso.';
  const vals = [v.material.trim(), v.color.trim(), v.marca.trim(), rollos, minimo, precio];
  if (id) db.runSync('UPDATE filamentos SET material=?,color=?,marca=?,rollos=?,minimo=?,precio=? WHERE id=?', [...vals, id]);
  else db.runSync('INSERT INTO filamentos(material,color,marca,rollos,minimo,precio,id) VALUES(?,?,?,?,?,?,?)', [...vals, 'FL' + Date.now()]);
  return null;
}
export const ajustarFil = (id: string, d: number) => db.runSync('UPDATE filamentos SET rollos=MAX(0, ROUND(rollos+?, 2)) WHERE id=?', [d, id]);
export const eliminarFil = (id: string) => db.runSync('DELETE FROM filamentos WHERE id=?', [id]);
