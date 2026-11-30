import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Modal, Pressable, ScrollView, Share, StatusBar, StyleSheet, Switch, Text as RNText, TextInput, View, useColorScheme } from 'react-native';
import {
  init, q, price, unit, margen, bajo, cfg, ajuste, setAjuste, colores, stockColor, coloresUsados, registrarVenta, anularVenta,
  sumarStock, contarStock, guardarProducto, guardarFeria, reporte, globales, listaVentas, cuentaVentas, csvVentas, csvProductos, guardarPedido, eliminarPedido, estadoPedido, entregarPedido, guardarFil, ajustarFil, eliminarFil, bajoFil, Pedido, Fil, Prod, Item,
} from './src/db';
import { scheduleBackup, backupNow, restoreLatest, signIn, signedIn } from './src/backup';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

init();
const DAY = 864e5;
const LIGHT = { bg: '#f1f4f1', sf: '#fff', ink: '#14211d', mut: '#5d6b66', ln: '#d9e0dc', ac: '#0e7a6b', acink: '#fff', wn: '#9a4a07', wnbg: '#fdecd3', bad: '#b3261e', badbg: '#fbe3e0', ok: '#dff1ed' };
const DARK = { bg: '#0f1715', sf: '#18231f', ink: '#e6efeb', mut: '#9bb0a8', ln: '#2a3a35', ac: '#3cc9b4', acink: '#06201b', wn: '#f4b26b', wnbg: '#3a2a14', bad: '#ff9a90', badbg: '#3d1d1a', ok: '#173530' };
let C = LIGHT;
const mk = (C: typeof LIGHT) => StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 14, paddingBottom: 30 },
  h1: { fontSize: 24, fontWeight: '700', color: C.ink, marginBottom: 10 }, h2: { fontSize: 17, fontWeight: '700', color: C.ink, marginTop: 16, marginBottom: 6 },
  mut: { color: C.mut, fontSize: 14 }, b: { fontWeight: '700', color: C.ink }, big: { fontSize: 20, fontWeight: '700', color: C.ink },
  card: { backgroundColor: C.sf, borderWidth: 1, borderColor: C.ln, borderRadius: 12, padding: 12, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  in: { backgroundColor: C.sf, borderWidth: 1, borderColor: C.ln, borderRadius: 8, padding: 11, marginVertical: 6, fontSize: 16, color: C.ink },
  btn: { borderWidth: 1, borderColor: C.ln, backgroundColor: C.sf, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 8, alignItems: 'center' },
  btnP: { backgroundColor: C.ac, borderColor: C.ac }, btnT: { fontWeight: '600', color: C.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 },
  chip: { borderWidth: 1, borderColor: C.ln, backgroundColor: C.sf, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 99 }, chipOn: { backgroundColor: C.ac, borderColor: C.ac },
  badge: { backgroundColor: C.ok, color: C.ink, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, overflow: 'hidden', fontSize: 13 },
  low: { backgroundColor: C.wnbg, color: C.wn, fontWeight: '700' }, red: { backgroundColor: C.badbg, color: C.bad, fontWeight: '700' },
  bar: { height: 7, backgroundColor: C.ln, borderRadius: 4, marginTop: 6, marginBottom: 2, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, cell: { width: '48%' },
  nav: { flexDirection: 'row', gap: 6, padding: 8, backgroundColor: C.sf, borderTopWidth: 1, borderColor: C.ln },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 8 },
  ov: { flex: 1, backgroundColor: 'rgba(0,0,0,.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.bg, maxHeight: '92%', flexShrink: 1, borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden' },
  opt: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: C.ln },
  drop: { flex: 1, borderWidth: 1, borderColor: C.ln, backgroundColor: C.sf, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12 },
});
let s = mk(LIGHT);
const Text = (p: React.ComponentProps<typeof RNText>) => <RNText {...p} style={[{ color: C.ink }, p.style]} />;

const fmtN = (n: number) => { const [a, b] = Math.abs(n).toFixed(2).split('.'); return { neg: n < 0, ent: a.replace(/\B(?=(\d{3})+(?!\d))/g, '.'), dec: b === '00' ? '' : ',' + b }; };
const $ = (n: number) => { const f = fmtN(n); return (f.neg ? '−' : '') + '$ ' + f.ent + f.dec; };
const M = ({ n, style }: { n: number; style?: any }) => { const f = fmtN(n); return <Text style={style}>{f.neg ? '−' : ''}$ {f.ent}{f.dec ? <RNText style={{ fontSize: 12, opacity: 0.7 }}>{f.dec}</RNText> : null}</Text>; };
const pct = (n: number | null) => (n == null ? '—' : Math.round(n) + '%');
const dia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

type Fld = { k: string; l: string; v?: any; num?: boolean; chips?: string[]; opts?: [string, string][] };
type FormDef = { title: string; fields: Fld[]; onOk: (v: any) => any };
type VS = { fid?: string; cart: Item[]; pago: string; aj: string; bq: string };
type P = { bump: () => void; form: (f: FormDef) => void; vs: VS; setVs: (f: (x: VS) => VS) => void };

const Btn = ({ t, on, p, d }: { t: string; on: () => void; p?: boolean; d?: boolean }) => (
  <Pressable disabled={d} onPress={on} style={[s.btn, p && s.btnP, d && { opacity: 0.4 }]}>
    <Text style={[s.btnT, p && { color: C.acink }]}>{t}</Text>
  </Pressable>
);
const Chip = ({ t, on, act }: { t: string; on: () => void; act?: boolean }) => (
  <Pressable style={[s.chip, act && s.chipOn]} onPress={on}><Text style={act ? { color: C.acink } : undefined}>{t}</Text></Pressable>
);

const Drop = ({ label, value, open, on }: { label: string; value: string; open: boolean; on: () => void }) => (
  <Pressable style={[s.drop, open && { borderColor: C.ac }]} onPress={on}>
    <Text style={s.mut}>{label}</Text>
    <View style={s.row}><Text style={[s.b, { flexShrink: 1 }]} numberOfLines={1}>{value}</Text><Text>{open ? '▴' : '▾'}</Text></View>
  </Pressable>
);

function Form({ title, fields, onOk, onClose }: FormDef & { onClose: () => void }) {
  const ins = useSafeAreaInsets();
  const [v, setV] = useState<any>(Object.fromEntries(fields.map(f => [f.k, String(f.v ?? '')])));
  return (
    <Modal transparent animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={s.ov}>
        <View style={s.sheet}>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 8 }} keyboardShouldPersistTaps="handled">
            <Text style={s.h2}>{title}</Text>
            {fields.map(f => (
              <View key={f.k}>
                <Text style={s.mut}>{f.l}</Text>
                {f.opts
                  ? <View style={s.chips}>{f.opts.map(([val, lab]) => <Chip key={val} t={lab} act={v[f.k] === val} on={() => setV({ ...v, [f.k]: val })} />)}</View>
                  : <TextInput style={s.in} placeholderTextColor={C.mut} keyboardType={f.num ? 'decimal-pad' : 'default'} value={v[f.k]} onChangeText={t => setV({ ...v, [f.k]: t })} />}
                {f.chips && <View style={s.chips}>{f.chips.map(c => <Chip key={c} t={c} on={() => setV({ ...v, [f.k]: c })} />)}</View>}
              </View>
            ))}
          </ScrollView>
          <View style={[s.row, { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14 + ins.bottom, borderTopWidth: 1, borderColor: C.ln }]}>
            <Btn t="Cancelar" on={onClose} /><Btn p t="Guardar" on={() => { if (onOk(v) !== false) onClose(); }} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ---------------- Vender ---------------- */
function Vender({ bump, form, vs, setVs }: P) {
  const ferias = q<any>('SELECT * FROM ferias');
  const prods = q<Prod>('SELECT * FROM productos WHERE activo=1 ORDER BY nombre');
  const cols = colores(), sc = stockColor();
  const by = Object.fromEntries(prods.map(p => [p.id, p])) as Record<string, Prod>;
  const guardada = vs.fid ?? ajuste('feria_activa');
  const fid = ferias.some(f => f.id === guardada) ? (guardada as string) : ferias[0]?.id;
  const setFid = (id: string) => { setAjuste('feria_activa', id); setVs(x => ({ ...x, fid: id })); };
  const set = (p: Partial<VS>) => setVs(x => ({ ...x, ...p }));
  const g: Record<string, number> = {};
  vs.cart.forEach(i => (g[i.pid] = (g[i.pid] || 0) + i.cant));
  const calc = Object.entries(g).reduce((a, [id, n]) => a + price(by[id], n), 0);
  const put = (pid: string, color: string) => setVs(x => {
    const c = [...x.cart], i = c.findIndex(l => l.pid === pid && l.color === color);
    if (i < 0) c.push({ pid, color, cant: 1 }); else c[i] = { ...c[i], cant: c[i].cant + 1 };
    return { ...x, cart: c };
  });
  const add = (p: Prod) => {
    if (p.pc) {
      const lista = cols[p.id] || [];
      form({ title: 'Color de ' + p.nombre, fields: [{ k: 'c', l: 'Color (entre paréntesis, el stock)', v: lista[0], opts: lista.map(c => [c, `${c} (${sc[p.id]?.[c] ?? 0})`] as [string, string]) }], onOk: v => put(p.id, v.c) });
    } else {
      const chips = [...new Set([...(cols[p.id] || []), ...coloresUsados(p.id)])];
      form({ title: 'Color de ' + p.nombre, fields: [{ k: 'c', l: 'Color (déjalo vacío si no tiene)', chips }], onOk: v => put(p.id, v.c.trim()) });
    }
  };
  const chg = (i: number, d: number) => setVs(x => ({ ...x, cart: x.cart.map((l, j) => (j === i ? { ...l, cant: l.cant + d } : l)).filter(l => l.cant > 0) }));
  const ok = () => {
    const total = vs.aj === '' ? calc : parseFloat(vs.aj.replace(',', '.'));
    if (isNaN(total)) return Alert.alert('Revisa el total cobrado');
    const need: Record<string, number> = {};
    vs.cart.forEach(l => { const k = by[l.pid].pc ? l.pid + '|' + l.color : l.pid; need[k] = (need[k] || 0) + l.cant; });
    for (const [k, n] of Object.entries(need)) {
      const [pid, col] = k.split('|');
      const have = col !== undefined ? sc[pid]?.[col] ?? 0 : by[pid].stock;
      if (n > have) return Alert.alert('Stock insuficiente', `${by[pid].nombre}${col ? ' (' + col + ')' : ''}: quedan ${have}`);
    }
    registrarVenta(fid, vs.pago, vs.cart, total, calc);
    set({ cart: [], aj: '' }); bump(); Alert.alert('Venta registrada');
  };
  const res = prods.filter(p => p.nombre.toLowerCase().includes(vs.bq.toLowerCase())).slice(0, 12);
  return (
    <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>Nueva venta</Text>
      <Text style={s.mut}>Feria</Text>
      <View style={s.chips}>{ferias.map(f => <Chip key={f.id} t={f.lugar} act={fid === f.id} on={() => setFid(f.id)} />)}</View>
      <TextInput style={s.in} placeholder="Buscar producto" placeholderTextColor={C.mut} value={vs.bq} onChangeText={t => set({ bq: t })} />
      {res.map(p => (
        <Pressable key={p.id} style={[s.card, s.row]} onPress={() => add(p)}>
          <View style={{ flex: 1 }}><Text style={s.b}>{p.nombre}</Text><Text style={s.mut}>{p.combo_n ? `${p.combo_n} por ${$(p.combo_precio || 0)} · suelto ${$(p.combo_extra || 0)}` : $(p.precio)}</Text></View>
          <Text style={[s.badge, bajo(p) && s.low]}>{p.stock} en stock</Text>
        </Pressable>
      ))}
      <Text style={s.h2}>Carrito</Text>
      {!vs.cart.length && <Text style={s.mut}>Toca un producto para agregarlo.</Text>}
      {vs.cart.map((l, i) => (
        <View key={i} style={[s.card, s.row]}>
          <Text style={{ flex: 1 }}>{by[l.pid].nombre}{l.color ? ` (${l.color})` : ''}</Text>
          <Btn t="−" on={() => chg(i, -1)} /><Text style={s.b}> {l.cant} </Text><Btn t="+" on={() => chg(i, 1)} />
        </View>
      ))}
      {Object.entries(g).map(([id, n]) => <View key={id} style={s.row}><Text style={s.mut}>{by[id].nombre} ×{n}{by[id].combo_n ? ` (${Math.floor(n / by[id].combo_n!)} combo)` : ''}</Text><Text style={s.mut}>{$(price(by[id], n))}</Text></View>)}
      <View style={[s.row, { marginVertical: 10 }]}><Text>Total calculado</Text><M n={calc} style={s.big} /></View>
      <Text style={s.mut}>Total cobrado (vacío = el calculado)</Text>
      <TextInput style={s.in} keyboardType="decimal-pad" placeholderTextColor={C.mut} value={vs.aj} onChangeText={t => set({ aj: t })} />
      <View style={s.chips}>{['Efectivo', 'Transferencia/QR'].map(m => <Chip key={m} t={m} act={vs.pago === m} on={() => set({ pago: m })} />)}</View>
      <Btn p d={!vs.cart.length} t="Confirmar venta" on={ok} />
    </ScrollView>
  );
}

/* ---------------- Stock ---------------- */
function Productos({ bump, form }: P) {
  const [bq, setBq] = useState('');
  const [des, setDes] = useState(false);
  const cols = colores(), sc = stockColor();
  const prods = q<Prod>('SELECT * FROM productos ORDER BY nombre').filter(p => (des || p.activo) && p.nombre.toLowerCase().includes(bq.toLowerCase()));
  const edit = (p?: Prod) => form({
    title: p ? 'Editar ' + p.nombre : 'Nuevo producto',
    fields: [
      { k: 'nombre', l: 'Nombre', v: p?.nombre }, { k: 'cat', l: 'Categoría', v: p?.cat },
      { k: 'precio', l: 'Precio habitual', v: p?.precio, num: true }, { k: 'costo', l: 'Costo (vacío = sin costo)', v: p?.costo, num: true },
      { k: 'minimo', l: 'Stock mínimo', v: p?.minimo ?? 0, num: true },
      { k: 'colores', l: 'Colores del producto, separados por coma (un color combinado cuenta como uno más)', v: p ? (cols[p.id] || []).join(', ') : '' },
      { k: 'pc', l: '¿Controlar stock por color?', v: p?.pc ? '1' : '0', opts: [['0', 'No, stock total'], ['1', 'Sí, por color']] },
      { k: 'activo', l: 'Estado', v: p && !p.activo ? '0' : '1', opts: [['1', 'Activo'], ['0', 'Desactivado (oculto, conserva historial)']] },
      { k: 'combo_n', l: 'Combo: unidades (vacío si no hay)', v: p?.combo_n, num: true },
      { k: 'combo_precio', l: 'Combo: precio del grupo', v: p?.combo_precio, num: true },
      { k: 'combo_extra', l: 'Combo: precio por unidad suelta', v: p?.combo_extra, num: true },
    ],
    onOk: v => {
      if (!v.nombre.trim()) { Alert.alert('Falta el nombre'); return false; }
      const err = guardarProducto(p?.id, v);
      if (err) { Alert.alert('No se pudo guardar', err); return false; }
      bump();
    },
  });
  const sumar = (p: Prod) => {
    const lista = cols[p.id] || [];
    const fields: Fld[] = [{ k: 'n', l: 'Sumar unidades que acabas de imprimir', num: true }, { k: 'c', l: 'O escribe el stock exacto que contaste', num: true }];
    if (p.pc) fields.unshift({ k: 'k', l: 'Color (entre paréntesis, el stock de hoy)', v: lista[0], opts: lista.map(c => [c, `${c} (${sc[p.id]?.[c] ?? 0})`] as [string, string]) });
    form({
      title: `Stock de ${p.nombre} (total hoy: ${p.stock})`, fields,
      onOk: v => {
        const n = parseFloat(String(v.n).replace(',', '.')), c = parseFloat(String(v.c).replace(',', '.')), k = p.pc ? v.k : '';
        if (!isNaN(n) && !isNaN(c)) { Alert.alert('Completa solo uno de los dos campos'); return false; }
        if (!isNaN(c) && c >= 0) contarStock(p.id, c, k);
        else if (!isNaN(n) && n > 0) sumarStock(p.id, n, k);
        else { Alert.alert('Escribe una cantidad'); return false; }
        bump();
      },
    });
  };
  return (
    <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>Productos y stock</Text>
      <Btn p t="Nuevo producto" on={() => edit()} />
      <TextInput style={[s.in, { marginTop: 10 }]} placeholder="Buscar producto" placeholderTextColor={C.mut} value={bq} onChangeText={setBq} />
      <View style={[s.row, { marginBottom: 8 }]}><Text style={s.mut}>Ver productos desactivados</Text><Switch value={des} onValueChange={setDes} /></View>
      {prods.map(p => (
        <View key={p.id} style={[s.card, !p.activo && { opacity: 0.65 }]}>
          <View style={s.row}><Text style={[s.b, { flex: 1 }]}>{p.nombre}{p.activo ? '' : '  (desactivado)'}</Text><Text style={[s.badge, bajo(p) && s.low]}>{bajo(p) ? 'Stock bajo: ' : ''}{p.stock}</Text></View>
          <Text style={s.mut}>{p.cat} · {$(p.precio)} · {p.costo != null ? 'margen ' + pct(margen(p)) : 'sin costo'} · mínimo {p.minimo}</Text>
          {!!p.pc && <View style={s.chips}>{Object.entries(sc[p.id] || {}).map(([c, n]) => <Text key={c} style={[s.badge, n <= 0 && s.red]}>{c}: {n}</Text>)}</View>}
          <View style={[s.row, { marginTop: 8 }]}><Btn t="Sumar o contar" on={() => sumar(p)} /><Btn t="Editar" on={() => edit(p)} /></View>
        </View>
      ))}
    </ScrollView>
  );
}

const rr = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
const fechaC = (iso: string) => new Date(iso).toLocaleDateString('es-AR');

function Stock(p: P) {
  const [vista, setVista] = useState<'prod' | 'fil'>('prod');
  const aviso = q<Fil>('SELECT * FROM filamentos').filter(bajoFil).length;
  return (
    <View style={{ flex: 1 }}>
      <View style={[s.chips, { paddingHorizontal: 14, paddingTop: 12, marginBottom: 0 }]}>
        <Chip t="Productos" act={vista === 'prod'} on={() => setVista('prod')} />
        <Chip t={aviso ? `Filamento (${aviso} a comprar)` : 'Filamento'} act={vista === 'fil'} on={() => setVista('fil')} />
      </View>
      {vista === 'prod' ? <Productos {...p} /> : <Filamento {...p} />}
    </View>
  );
}

/* ---------------- Filamento ---------------- */
function Filamento({ bump, form }: P) {
  const fils = q<Fil>('SELECT * FROM filamentos ORDER BY material, color');
  const comprar = fils.filter(bajoFil);
  const edit = (f?: Fil) => form({
    title: f ? `Editar ${f.material} ${f.color}` : 'Nuevo filamento',
    fields: [
      { k: 'material', l: 'Material', v: f?.material, chips: ['PLA', 'PETG', 'TPU', 'ABS'] },
      { k: 'color', l: 'Color', v: f?.color },
      { k: 'marca', l: 'Marca (opcional)', v: f?.marca },
      { k: 'rollos', l: 'Rollos que tienes (admite medios, ej. 2,5)', v: f ? rr(f.rollos) : '0', num: true },
      { k: 'minimo', l: 'Avisar cuando tengas esta cantidad de rollos o menos', v: f ? rr(f.minimo) : '1', num: true },
      { k: 'precio', l: 'Precio de compra por rollo (opcional)', v: f?.precio, num: true },
    ],
    onOk: v => { const err = guardarFil(f?.id, v); if (err) { Alert.alert('No se pudo guardar', err); return false; } bump(); },
  });
  const pasos: [string, number][] = [['−1', -1], ['−½', -0.5], ['+½', 0.5], ['+1', 1]];
  return (
    <ScrollView contentContainerStyle={s.pad}>
      <Text style={s.h1}>Filamento</Text>
      <Btn p t="Nuevo filamento" on={() => edit()} />
      <Text style={s.h2}>A comprar ({comprar.length})</Text>
      {comprar.map(f => (
        <View key={f.id} style={[s.card, s.row, { backgroundColor: C.wnbg }]}>
          <Text style={{ flex: 1, color: C.wn, fontWeight: '700' }}>{f.material} · {f.color}</Text>
          <Text style={{ color: C.wn }}>{rr(f.rollos)} (mín. {rr(f.minimo)})</Text>
        </View>
      ))}
      {!comprar.length && <Text style={s.mut}>No hay nada para comprar por ahora.</Text>}
      <Text style={s.h2}>Todos los filamentos</Text>
      {!fils.length && <Text style={s.mut}>Todavía no cargaste ningún filamento.</Text>}
      {fils.map(f => (
        <View key={f.id} style={s.card}>
          <View style={s.row}><Text style={[s.b, { flex: 1 }]}>{f.material} · {f.color}</Text><Text style={[s.badge, bajoFil(f) && s.low]}>{rr(f.rollos)} rollos</Text></View>
          <Text style={s.mut}>{f.marca ? f.marca + ' · ' : ''}avisa en {rr(f.minimo)}{f.precio != null ? ' · ' + $(f.precio) + ' por rollo' : ''}</Text>
          <View style={[s.row, { marginTop: 8 }]}>
            {pasos.map(([t, d]) => <Btn key={t} t={t} on={() => { ajustarFil(f.id, d); bump(); }} />)}
          </View>
          <View style={[s.row, { marginTop: 4 }]}>
            <Pressable onPress={() => edit(f)}><Text style={{ color: C.ac, paddingVertical: 8 }}>Editar</Text></Pressable>
            <Pressable onPress={() => Alert.alert('¿Eliminar este filamento?', `${f.material} · ${f.color}`, [{ text: 'No' }, { text: 'Eliminar', onPress: () => { eliminarFil(f.id); bump(); } }])}><Text style={{ color: C.bad, paddingVertical: 8 }}>Eliminar</Text></Pressable>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

/* ---------------- Pedidos ---------------- */
function Pedidos({ bump, form }: P) {
  const [est, setEst] = useState('Pendiente');
  const ferias = q<any>('SELECT * FROM ferias');
  const cuenta: Record<string, number> = {};
  q<any>('SELECT estado, COUNT(*) n FROM pedidos GROUP BY estado').forEach(r => (cuenta[r.estado] = r.n));
  const lista = q<Pedido>(`SELECT * FROM pedidos WHERE estado=? ORDER BY fecha ${est === 'Entregado' ? 'DESC' : 'ASC'}`, [est]);
  const edit = (p?: Pedido) => form({
    title: p ? 'Editar pedido' : 'Nuevo pedido',
    fields: [
      { k: 'cliente', l: 'Nombre del cliente', v: p?.cliente },
      { k: 'contacto', l: 'Contacto (WhatsApp o teléfono; para WhatsApp, con código de país y sin +)', v: p?.contacto },
      { k: 'producto', l: 'Producto del pedido', v: p?.producto },
      { k: 'total', l: 'Total a cobrar', v: p?.total, num: true },
      { k: 'sena', l: 'Seña o adelanto cobrado', v: p?.sena || '', num: true },
      { k: 'notas', l: 'Notas (color, tamaño, texto a personalizar)', v: p?.notas },
    ],
    onOk: v => { const err = guardarPedido(p?.id, v); if (err) { Alert.alert('No se pudo guardar', err); return false; } bump(); },
  });
  const entregar = (p: Pedido) => {
    const g = ajuste('feria_activa');
    const fid = ferias.some(f => f.id === g) ? (g as string) : ferias[0]?.id;
    form({
      title: `Entregar: ${p.producto} (${$(p.total)})`,
      fields: [
        { k: 'feria', l: 'Feria o canal de venta', v: fid, opts: ferias.map(f => [f.id, f.lugar] as [string, string]) },
        { k: 'pago', l: 'Medio de pago', v: 'Efectivo', opts: [['Efectivo', 'Efectivo'], ['Transferencia/QR', 'Transferencia/QR']] },
      ],
      onOk: v => { entregarPedido(p.id, v.feria, v.pago); bump(); },
    });
  };
  const contactar = (p: Pedido) => {
    const d = p.contacto.replace(/\D/g, '');
    Alert.alert(p.cliente || 'Contacto', p.contacto, [
      { text: 'WhatsApp', onPress: () => { Linking.openURL('https://wa.me/' + d).catch(() => Alert.alert('No se pudo abrir WhatsApp')); } },
      { text: 'Llamar', onPress: () => { Linking.openURL('tel:' + d).catch(() => Alert.alert('No se pudo iniciar la llamada')); } },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };
  const borrar = (p: Pedido) => Alert.alert('¿Eliminar este pedido?', p.estado === 'Entregado' ? 'La venta ya registrada no se borra.' : p.producto, [{ text: 'No' }, { text: 'Eliminar', onPress: () => { eliminarPedido(p.id); bump(); } }]);
  return (
    <ScrollView contentContainerStyle={s.pad}>
      <Text style={s.h1}>Pedidos</Text>
      <Btn p t="Nuevo pedido" on={() => edit()} />
      <View style={[s.chips, { marginTop: 10 }]}>
        {['Pendiente', 'Listo', 'Entregado'].map(e => <Chip key={e} t={`${e === 'Entregado' ? 'Entregados' : e + 's'} (${cuenta[e] || 0})`} act={est === e} on={() => setEst(e)} />)}
      </View>
      {!lista.length && <Text style={s.mut}>No hay pedidos en esta etapa.</Text>}
      {lista.map(p => {
        const falta = p.total - p.sena;
        return (
          <View key={p.id} style={s.card}>
            <View style={s.row}><Text style={[s.b, { flex: 1 }]}>{p.producto}</Text><Text style={s.mut}>{fechaC(p.fecha)}</Text></View>
            <Text style={s.mut}>{p.cliente || 'Sin nombre'}{p.contacto ? ' · ' + p.contacto : ''}</Text>
            {!!p.notas && <Text style={{ marginTop: 4 }}>{p.notas}</Text>}
            <View style={[s.row, { marginTop: 8 }]}>
              <Text style={s.mut}>Total {$(p.total)} · Seña {$(p.sena)}</Text>
              <Text style={[s.badge, falta > 0 && p.estado !== 'Entregado' && s.low]}>{p.estado === 'Entregado' ? 'Entregado' : falta > 0 ? 'Falta ' + $(falta) : 'Pagado'}</Text>
            </View>
            <View style={[s.row, { marginTop: 10 }]}>
              {p.estado === 'Pendiente' && <Btn p t="Marcar listo" on={() => { estadoPedido(p.id, 'Listo'); bump(); }} />}
              {p.estado === 'Listo' && <Btn p t="Entregar" on={() => entregar(p)} />}
              {!!p.contacto && <Btn t="Contactar" on={() => contactar(p)} />}
            </View>
            <View style={[s.row, { marginTop: 4 }]}>
              {p.estado !== 'Entregado' ? <Pressable onPress={() => edit(p)}><Text style={{ color: C.ac, paddingVertical: 8 }}>Editar</Text></Pressable> : <View />}
              {p.estado === 'Listo' && <Pressable onPress={() => { estadoPedido(p.id, 'Pendiente'); bump(); }}><Text style={{ color: C.wn, paddingVertical: 8 }}>Volver a pendiente</Text></Pressable>}
              <Pressable onPress={() => borrar(p)}><Text style={{ color: C.bad, paddingVertical: 8 }}>Eliminar</Text></Pressable>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

/* ---------------- Reportes ---------------- */
type Per = 'hoy' | 'sem' | 'mes' | 'todo' | 'per';
const PERS: [Per, string][] = [['hoy', 'Hoy'], ['sem', 'Esta semana'], ['mes', 'Este mes'], ['todo', 'Todo'], ['per', 'Personalizado']];
const valida = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(new Date(x + 'T00:00:00').getTime());
function rango(rp: Per, d1: string, d2: string): [string, string] {
  const n = new Date(), h = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
  let a = 0, b = 4102444800000;
  if (rp === 'hoy') { a = h; b = h + DAY; }
  else if (rp === 'sem') { a = h - ((new Date(h).getDay() + 6) % 7) * DAY; b = h + DAY; }
  else if (rp === 'mes') { a = new Date(n.getFullYear(), n.getMonth(), 1).getTime(); b = h + DAY; }
  else if (rp === 'per') { if (valida(d1)) a = new Date(d1 + 'T00:00:00').getTime(); if (valida(d2)) b = new Date(d2 + 'T00:00:00').getTime() + DAY; }
  return [new Date(a).toISOString(), new Date(b).toISOString()];
}
function Reportes({ bump }: P) {
  const [rp, setRp] = useState<Per>('hoy');
  const [d1, setD1] = useState(''), [d2, setD2] = useState('');
  const [rf, setRf] = useState('todo');
  const [sub, setSub] = useState<'res' | 'rent' | 'ind'>('res');
  const [ver, setVer] = useState(false);
  const [vmax, setVmax] = useState(30);
  const [open, setOpen] = useState<null | 'f' | 'd'>(null);
  const [allImp, setAllImp] = useState(false);
  const [allTop, setAllTop] = useState(false);
  const ferias = q<any>('SELECT * FROM ferias');
  const fn = (id: string) => ferias.find(f => f.id === id)?.lugar || id;
  const prods = q<Prod>('SELECT * FROM productos'), pm = Object.fromEntries(prods.map(p => [p.id, p])) as Record<string, Prod>;
  const act = prods.filter(p => p.activo);
  const K = cfg();
  const [desde, hasta] = rango(rp, d1, d2);
  const r = reporte(desde, hasta, rf);
  const gl = globales(new Date(Date.now() - K.dias * DAY).toISOString());
  const imprimir = act.filter(p => bajo(p) || (p.stock <= 0 && (gl.total[p.id] || 0) > 0)).sort((a, b) => (gl.total[b.id] || 0) - (gl.total[a.id] || 0));
  const ranking = act.map(p => ({ p, mg: margen(p) })).filter(x => x.mg != null).sort((a, b) => (b.mg as number) - (a.mg as number)) as { p: Prod; mg: number }[];
  const colM = (x: number) => (x < K.mb ? C.bad : x >= K.ma ? C.ac : C.wn);
  const fila = (x: { p: Prod; mg: number }) => (
    <View key={x.p.id} style={s.card}>
      <View style={s.row}><Text style={s.b}>{x.p.nombre}</Text><Text style={{ color: colM(x.mg), fontWeight: '700' }}>{pct(x.mg)}</Text></View>
      <View style={s.bar}><View style={{ height: 7, width: `${Math.max(2, Math.min(100, x.mg))}%`, backgroundColor: colM(x.mg) }} /></View>
      <Text style={s.mut}>Precio {$(unit(x.p))} · costo {$(x.p.costo as number)} · ganas {$(unit(x.p) - (x.p.costo as number))} por unidad · {r.un[x.p.id] || 0} vendidas en el período</Text>
    </View>
  );
  const bajoM = ranking.filter(x => x.mg < K.mb);
  const pocaRot = act.filter(p => p.stock > 0 && !(gl.reciente[p.id] > 0));
  const oport = ranking.filter(x => x.mg >= K.ma && (gl.reciente[x.p.id] || 0) >= K.min);
  const sec = (t: string, st: any, n: number, hijos: React.ReactNode) => (
    <View><View style={[s.row, { justifyContent: 'flex-start' }]}><Text style={s.h2}>{t}</Text><Text style={[s.badge, st]}>{n}</Text></View>{hijos}{n === 0 && <Text style={s.mut}>Ninguno con los umbrales actuales.</Text>}</View>
  );
  const topL = Object.entries(r.un).sort((a, b) => b[1] - a[1]);
  const off = `${-new Date().getTimezoneOffset()} minutes`;
  const lv = ver && sub === 'res' ? listaVentas(desde, hasta, rf, vmax, off) : null;
  const nl = lv ? lv.cuenta : cuentaVentas(desde, hasta, rf);
  let last = '';
  return (
    <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <Text style={s.h1}>Reportes</Text>
      <View style={s.chips}>{([['res', 'Resumen'], ['rent', 'Rentabilidad'], ['ind', 'Indicadores']] as ['res' | 'rent' | 'ind', string][]).map(([k, l]) => <Chip key={k} t={l} act={sub === k} on={() => setSub(k)} />)}</View>
      <View style={[s.row, { marginBottom: 8 }]}>
        <Drop label="Feria" value={rf === 'todo' ? 'Todas las ferias' : fn(rf)} open={open === 'f'} on={() => setOpen(open === 'f' ? null : 'f')} />
        <Drop label="Fechas" value={rp === 'per' ? `${d1 || '…'} a ${d2 || '…'}` : PERS.find(x => x[0] === rp)![1]} open={open === 'd'} on={() => setOpen(open === 'd' ? null : 'd')} />
      </View>
      {open === 'f' && (
        <View style={s.card}>{[{ id: 'todo', lugar: 'Todas las ferias' }, ...ferias].map(f => (
          <Pressable key={f.id} style={s.opt} onPress={() => { setRf(f.id); setOpen(null); }}>
            <Text style={rf === f.id ? s.b : undefined}>{f.lugar}</Text>{rf === f.id && <Text style={{ color: C.ac }}>✓</Text>}
          </Pressable>
        ))}</View>
      )}
      {open === 'd' && (
        <View style={s.card}>{PERS.map(([k, l]) => (
          <Pressable key={k} style={s.opt} onPress={() => { setRp(k); setVmax(30); if (k !== 'per') setOpen(null); }}>
            <Text style={rp === k ? s.b : undefined}>{l}</Text>{rp === k && <Text style={{ color: C.ac }}>✓</Text>}
          </Pressable>
        ))}</View>
      )}
      {rp === 'per' && (
        <View style={s.grid}>
          <View style={s.cell}><Text style={s.mut}>Desde (AAAA-MM-DD)</Text><TextInput style={s.in} placeholder="2026-10-01" placeholderTextColor={C.mut} value={d1} onChangeText={setD1} /></View>
          <View style={s.cell}><Text style={s.mut}>Hasta (AAAA-MM-DD)</Text><TextInput style={s.in} placeholder="2026-10-31" placeholderTextColor={C.mut} value={d2} onChangeText={setD2} /></View>
        </View>
      )}

      {sub === 'res' && <>
        <View style={s.grid}>
          <View style={[s.card, s.cell]}><Text style={s.mut}>Ventas</Text><M n={r.total} style={s.big} /></View>
          <View style={[s.card, s.cell]}><Text style={s.mut}>Ganancia</Text><M n={r.gan} style={[s.big, { color: r.gan >= 0 ? C.ac : C.bad }]} /></View>
          <View style={[s.card, s.cell]}><Text style={s.mut}>Cantidad de ventas</Text><Text style={s.big}>{r.n}</Text></View>
          <View style={[s.card, s.cell]}><Text style={s.mut}>Combos vendidos</Text><Text style={s.big}>{r.combos}</Text></View>
        </View>
        {r.sin > 0 && <Text style={s.mut}>La ganancia no incluye {r.sin} ventas con productos sin costo cargado.</Text>}
        <Text style={s.h2}>Qué imprimir ({imprimir.length})</Text>
        {(allImp ? imprimir : imprimir.slice(0, 8)).map(p => (
          <View key={p.id} style={[s.card, s.row]}><View style={{ flex: 1 }}><Text style={s.b}>{p.nombre}</Text><Text style={s.mut}>Vendidos en total: {gl.total[p.id] || 0}</Text></View><Text style={[s.badge, s.low]}>{p.stock <= 0 ? 'Agotado' : `${p.stock} (mín. ${p.minimo})`}</Text></View>
        ))}
        {imprimir.length > 8 && <Btn t={allImp ? 'Ver menos' : `Ver más (${imprimir.length - 8} más)`} on={() => setAllImp(!allImp)} />}
        {!imprimir.length && <Text style={s.mut}>Nada urgente: ningún producto está bajo su mínimo.</Text>}
        <Text style={s.h2}>Más vendidos</Text>
        {(allTop ? topL : topL.slice(0, 5)).map(([id, n]) => <View key={id} style={[s.card, s.row]}><Text>{pm[id]?.nombre ?? id}</Text><Text style={s.b}>{n} u.</Text></View>)}
        {topL.length > 5 && <Btn t={allTop ? 'Ver menos' : `Ver más (${topL.length - 5} más)`} on={() => setAllTop(!allTop)} />}
        {!r.n && <Text style={s.mut}>Todavía no hay ventas en este período.</Text>}
        <Text style={s.h2}>Por feria</Text>
        {r.fer.map(x => <View key={x.f} style={[s.card, s.row]}><Text>{fn(x.f)}</Text><M n={x.t} style={s.b} /></View>)}
        <View style={{ marginTop: 14 }}><Btn t={ver ? 'Ocultar ventas' : `Ver las ventas (${nl})`} on={() => setVer(!ver)} /></View>
        {lv && lv.filas.map(v => {
          const k = dia(new Date(v.fecha)), cab = k !== last; last = k;
          return (
            <View key={v.id}>
              {cab && <View style={[s.row, { marginTop: 14, marginBottom: 6 }]}><Text style={s.b}>{k.split('-').reverse().join('/')}</Text><M n={lv.dias[k] || 0} style={s.b} /></View>}
              <View style={s.card}>
                <View style={s.row}><Text style={s.mut}>{fn(v.feria)} · {v.pago}</Text><Text style={[s.b, v.anulada && { textDecorationLine: 'line-through' }]}>{$(v.total)}</Text></View>
                <Text style={s.mut}>{q<any>('SELECT * FROM items WHERE venta=?', [v.id]).map(i => `${pm[i.producto]?.nombre ?? i.nombre}${i.color ? ' (' + i.color + ')' : ''} ×${i.cant}`).join(', ')}</Text>
                {v.anulada
                  ? <Text style={{ color: C.wn, marginTop: 4 }}>Anulada</Text>
                  : <Pressable onPress={() => Alert.alert('¿Anular esta venta?', 'El stock volverá a sumarse.', [{ text: 'No' }, { text: 'Anular', onPress: () => { anularVenta(v.id); bump(); } }])}><Text style={{ color: C.wn, marginTop: 6 }}>Anular venta</Text></Pressable>}
              </View>
            </View>
          );
        })}
        {lv && lv.filas.length < lv.cuenta && <Btn t="Ver 30 más" on={() => setVmax(vmax + 30)} />}
      </>}

      {sub === 'rent' && <>
        <Text style={s.mut}>Margen sobre el precio de lista (en combos, el precio por unidad del combo). Solo productos activos con costo.</Text>
        <Text style={s.h2}>Mayor rentabilidad</Text>
        {ranking.slice(0, 5).map(fila)}
        {!ranking.length && <Text style={s.mut}>Carga costos en Stock para ver el ranking.</Text>}
        <Text style={s.h2}>Menor rentabilidad</Text>
        {[...ranking].reverse().slice(0, 5).map(fila)}
        <Text style={s.mut}>{act.length - ranking.length} productos sin costo no entran en el ranking.</Text>
      </>}

      {sub === 'ind' && <>
        <Text style={s.mut}>Umbrales: margen bajo menor a {K.mb}%; oportunidad con margen desde {K.ma}% y al menos {K.min} ventas en {K.dias} días; poca rotación sin ventas en {K.dias} días. Se cambian en Más.</Text>
        {sec('Bajo margen', s.red, bajoM.length, bajoM.map(x => <View key={x.p.id} style={[s.card, s.row]}><Text>{x.p.nombre}</Text><Text style={[s.badge, s.red]}>{pct(x.mg)}</Text></View>))}
        {sec('Poca rotación', s.low, pocaRot.length, pocaRot.map(p => <View key={p.id} style={[s.card, s.row]}><View style={{ flex: 1 }}><Text>{p.nombre}</Text><Text style={s.mut}>{p.stock} en stock</Text></View><Text style={[s.badge, s.low]}>0 ventas en {K.dias} d</Text></View>))}
        {sec('Buenas oportunidades', null, oport.length, oport.map(x => <View key={x.p.id} style={[s.card, s.row]}><View style={{ flex: 1 }}><Text>{x.p.nombre}</Text><Text style={s.mut}>{gl.reciente[x.p.id]} vendidas en {K.dias} d</Text></View><Text style={s.badge}>{pct(x.mg)}</Text></View>))}
      </>}
    </ScrollView>
  );
}

/* ---------------- Más ---------------- */
function Mas({ bump, form }: P) {
  const ferias = q<any>('SELECT * FROM ferias');
  const K = cfg();
  const [ses, setSes] = useState<boolean | null>(null);
  useEffect(() => { signedIn().then(setSes).catch(() => setSes(false)); }, []);
  const run = (f: () => Promise<any>, ok: string) => f()
    .then(() => { signedIn().then(setSes).catch(() => {}); bump(); Alert.alert(ok); })
    .catch(e => { bump(); Alert.alert('No se pudo', String(e.message || e)); });
  const fmt = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const okT = ajuste('copia_ok'), er = ajuste('copia_error');
  const fallo = !!er && (!okT || er.split('|')[0] > okT);
  const estado = ses === false ? 'Sin sesión de Google: la copia automática está apagada.'
    : fallo ? `La última copia falló (${fmt(er!.split('|')[0])}). Revisa tu conexión o vuelve a iniciar sesión.`
    : okT ? `Última copia en Drive: ${fmt(okT)}` : 'Todavía no se hizo ninguna copia.';
  const umbrales = () => form({
    title: 'Umbrales de los indicadores',
    fields: [{ k: 'mb', l: 'Margen bajo: menor a (%)', v: K.mb, num: true }, { k: 'ma', l: 'Oportunidad: margen desde (%)', v: K.ma, num: true },
      { k: 'dias', l: 'Ventana de rotación (días)', v: K.dias, num: true }, { k: 'min', l: 'Oportunidad: mínimo de ventas en la ventana', v: K.min, num: true }],
    onOk: v => {
      for (const k of ['mb', 'ma', 'dias', 'min']) { const n = parseFloat(String(v[k]).replace(',', '.')); if (isNaN(n) || n < 0) { Alert.alert('Revisa los números'); return false; } }
      for (const k of ['mb', 'ma', 'dias', 'min']) setAjuste(k, String(parseFloat(String(v[k]).replace(',', '.'))));
      bump();
    },
  });
  return (
    <ScrollView contentContainerStyle={s.pad}>
      <Text style={s.h1}>Más opciones</Text>
      <Text style={s.h2}>Apariencia</Text>
      <View style={s.chips}>{[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, l]) => <Chip key={k} t={l} act={K.theme === k} on={() => { setAjuste('theme', k); bump(); }} />)}</View>
      <Text style={s.h2}>Indicadores</Text>
      <Text style={s.mut}>Margen bajo menor a {K.mb}% · oportunidad desde {K.ma}% con {K.min}+ ventas · ventana de {K.dias} días</Text>
      <View style={{ marginTop: 8 }}><Btn t="Cambiar umbrales" on={umbrales} /></View>
      <Text style={s.h2}>Ferias</Text>
      {ferias.map(f => <View key={f.id} style={s.card}><Text style={s.b}>{f.lugar}</Text><Text style={s.mut}>{f.obs}</Text></View>)}
      <Btn t="Agregar feria" on={() => form({ title: 'Nueva feria', fields: [{ k: 'l', l: 'Lugar' }, { k: 'o', l: 'Observaciones' }], onOk: v => { if (!v.l.trim()) return false; guardarFeria(v.l, v.o); bump(); } })} />
      <Text style={s.h2}>Exportar</Text>
      <View style={s.row}><Btn t="Ventas (CSV)" on={() => Share.share({ message: csvVentas(), title: 'ventas.csv' })} /><Btn t="Productos (CSV)" on={() => Share.share({ message: csvProductos(), title: 'productos.csv' })} /></View>
      <Text style={s.h2}>Copia de seguridad en Drive</Text>
      <View style={[s.card, (ses === false || fallo) && { backgroundColor: C.wnbg }]}><Text style={(ses === false || fallo) ? { color: C.wn, fontWeight: '700' } : undefined}>{estado}</Text></View>
      <Text style={s.mut}>Con la sesión iniciada, la app sube una copia a tu Drive unos segundos después de cada cambio.</Text>
      <View style={{ gap: 8, marginTop: 8 }}>
        <Btn t="Iniciar sesión con Google" on={() => run(signIn, 'Sesión iniciada')} />
        <Btn t="Hacer copia ahora" on={() => run(backupNow, 'Copia guardada en Drive')} />
        <Btn t="Restaurar la última copia" on={() => Alert.alert('¿Restaurar?', 'Se reemplazarán los datos de este móvil.', [{ text: 'No' }, { text: 'Restaurar', onPress: () => run(async () => { await restoreLatest(); }, 'Datos restaurados') }])} />
      </View>
    </ScrollView>
  );
}

/* ---------------- App ---------------- */
export default function App() {
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}
function Main() {
  const ins = useSafeAreaInsets();
  const sch = useColorScheme();
  const [tab, setTab] = useState('Vender');
  const [, setT] = useState(0);
  const [fm, setFm] = useState<FormDef | null>(null);
  const [vs, setVs] = useState<VS>({ cart: [], pago: 'Efectivo', aj: '', bq: '' });
  useEffect(() => { signedIn().catch(() => {}); }, []);
  const th = cfg().theme;
  const dark = th === 'dark' || (th !== 'light' && sch === 'dark');
  const want = dark ? DARK : LIGHT;
  if (C !== want) { C = want; s = mk(want); }
  const bump = () => { setT(x => x + 1); scheduleBackup(); };
  const props: P = { bump, form: setFm, vs, setVs };
  const nPed = q<any>("SELECT COUNT(*) n FROM pedidos WHERE estado!='Entregado'")[0].n as number;
  const Screen = ({ Vender, Stock, Pedidos, Reportes, Más: Mas } as any)[tab];
  return (
    <View style={[s.root, { paddingTop: ins.top }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <View style={{ flex: 1 }}><Screen {...props} /></View>
      <View style={[s.nav, { paddingBottom: 8 + ins.bottom }]}>{['Vender', 'Stock', 'Pedidos', 'Reportes', 'Más'].map(n => <Pressable key={n} style={[s.tab, tab === n && s.chipOn]} onPress={() => setTab(n)}><Text style={[{ fontSize: 14 }, tab === n ? { color: C.acink } : undefined]}>{n === 'Pedidos' && nPed ? `Pedidos (${nPed})` : n}</Text></Pressable>)}</View>
      {fm && <Form {...fm} onClose={() => setFm(null)} />}
    </View>
  );
}
