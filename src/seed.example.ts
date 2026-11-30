// Datos de EJEMPLO para poder compilar el proyecto sin datos reales.
// Para usar tus datos propios: copia este archivo como src/seed.ts y reemplaza el contenido.
// (src/seed.ts no se sube a GitHub: está en .gitignore)
//
// FERIAS: id|lugar|observacion
export const FERIAS = `F001|Feria del parque|Puesto 3x3
F002|Instagram|Venta online`;

// PRODS: id|nombre|categoria|precio|stock_actual|stock_minimo
// El producto P001 (Animales) lleva el combo "3 por $5.000, suelto $2.500" definido en db.ts.
export const PRODS = `
P001|Animales|Flexy|5000|30|10
P002|Llavero|Accesorios|1800|12|4
P003|Maceta mini|Hogar|3500|8|3
`;

// VENTAS: "#fecha|feria" abre un grupo; luego producto|color|cantidad|importe_total|observacion
export const VENTAS = `
#2026-01-10|F001
Animales||3|5000
Llavero|Negro|1|1800
Maceta mini|Verde|2|7000
`;
