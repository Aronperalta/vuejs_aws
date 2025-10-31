// seed.js
import 'dotenv/config'
import { fakerES_MX as faker } from '@faker-js/faker'
import { createClient } from '@supabase/supabase-js'

// ========= ENV & CLIENT =========
const SUPABASE_URL = process.env.VITE_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌ Faltan VITE_SUPABASE_URL o SERVICE_ROLE_KEY en tu .env/.env.local')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

// ========= HELPERS =========
const logStep = (msg) => console.log(`\n🔹 ${msg}`)
const ok = (msg) => console.log(`✅ ${msg}`)
const die = (tbl, err) => {
  console.error(`❌ Error en ${tbl}:`, err?.message || err)
  process.exit(1)
}

// Suma al stock para un producto (crea si no existe)
async function addToStock(producto_id, cantidad) {
  const { data: s } = await supabase.from('stock').select('id,cantidad_actual').eq('producto_id', producto_id).maybeSingle()

  if (!s) {
    const { error } = await supabase.from('stock').insert({
      producto_id,
      cantidad_actual: cantidad,
      ultima_actualizacion: new Date().toISOString(),
    })
    if (error) die('stock.insert', error)
  } else {
    const { error } = await supabase
      .from('stock')
      .update({
        cantidad_actual: (s.cantidad_actual ?? 0) + cantidad,
        ultima_actualizacion: new Date().toISOString(),
      })
      .eq('id', s.id)
    if (error) die('stock.update', error)
  }
}

// ========= SEEDS =========
async function seedProveedores(n = 5) {
  logStep(`Insertando ${n} proveedores...`)
  const filas = Array.from({ length: n }, () => ({
    nombre: faker.company.name(),
    telefono: faker.phone.number(),
    direccion: faker.location.streetAddress(),
    created_at: new Date().toISOString(),
  }))
  const { data, error } = await supabase.from('proveedores').insert(filas).select('id')
  if (error) die('proveedores', error)
  ok(`Proveedores: ${data.length}`)
  return data
}

async function seedCategoriasYCascada() {
  logStep('Insertando categorías y subcategorías...')
  // Puedes ajustar a tu gusto
  const preset = [
    { nombre: 'Componentes', subs: ['Tarjetas de video', 'Procesadores', 'Motherboards', 'Memorias RAM', 'Almacenamiento'] },
    { nombre: 'Periféricos', subs: ['Teclados', 'Mouse', 'Audífonos', 'Monitores'] },
    { nombre: 'Laptops', subs: ['Ultrabook', 'Gamer', 'Ofimática'] },
    { nombre: 'Redes', subs: ['Routers', 'Switches', 'Tarjetas de red'] },
  ]

  // Categorías
  const categorias = preset.map((c) => ({
    nombre: c.nombre,
    descripcion: null,
  }))
  const { data: catRows, error: catErr } = await supabase.from('categorias').insert(categorias).select('id,nombre')
  if (catErr) die('categorias', catErr)

  // Subcategorías
  const subFilas = []
  for (const cat of catRows) {
    const def = preset.find((p) => p.nombre === cat.nombre)
    for (const s of def.subs) {
      subFilas.push({ categoria_id: cat.id, nombre: s, descripcion: null })
    }
  }
  const { data: subRows, error: subErr } = await supabase.from('subcategorias').insert(subFilas).select('id,categoria_id,nombre')
  if (subErr) die('subcategorias', subErr)

  ok(`Categorías: ${catRows.length} · Subcategorías: ${subRows.length}`)
  return { categorias: catRows, subcategorias: subRows }
}

async function seedMarcas() {
  logStep('Insertando marcas...')
  const base = ['ASUS', 'MSI', 'Gigabyte', 'Kingston', 'Corsair', 'Seagate', 'Western Digital', 'Logitech', 'HP', 'Dell']
  const filas = base.map((m) => ({ nombre: m, descripcion: null }))
  const { data, error } = await supabase.from('marcas').insert(filas).select('id,nombre')
  if (error) die('marcas', error)
  ok(`Marcas: ${data.length}`)
  return data
}

async function seedProductos(subcategorias, n = 40) {
  logStep(`Insertando ${n} productos...`)
  const filas = Array.from({ length: n }, () => {
    const sub = faker.helpers.arrayElement(subcategorias)
    return {
      nombre: faker.commerce.productName(),
      subcategoria_id: sub.id,
      precio_compra: Number(faker.number.float({ min: 80, max: 1500, precision: 0.01 }).toFixed(2)),
      stock: 0, // se actualizará con las entradas
      created_at: new Date().toISOString(),
    }
  })
  const { data, error } = await supabase.from('productos').insert(filas).select('id,nombre,subcategoria_id,precio_compra')
  if (error) die('productos', error)
  ok(`Productos: ${data.length}`)
  return data
}

async function seedEntradasYDetalles(proveedores, productos, marcas, numEntradas = 10) {
  logStep(`Insertando ${numEntradas} entradas y sus detalles...`)

  // 1) Crear entradas
  const entradasFilas = Array.from({ length: numEntradas }, () => ({
    proveedor_id: faker.helpers.arrayElement(proveedores).id,
    fecha: faker.date.between({ from: new Date(Date.now() - 1000 * 60 * 60 * 24 * 120), to: new Date() }).toISOString().split('T')[0],
    numero_factura: `F${faker.number.int({ min: 100000, max: 999999 })}`,
    created_at: new Date().toISOString(),
  }))
  const { data: entradas, error: entErr } = await supabase.from('entradas').insert(entradasFilas).select('id, proveedor_id, fecha')
  if (entErr) die('entradas', entErr)

  // 2) Por cada entrada, 2-5 ítems en detalle_entradas
  let totalDetalles = 0
  for (const ent of entradas) {
    const items = faker.number.int({ min: 2, max: 5 })
    const detalles = []

    for (let i = 0; i < items; i++) {
      const prod = faker.helpers.arrayElement(productos)
      const marca = faker.helpers.arrayElement(marcas)
      const cantidad = faker.number.int({ min: 1, max: 20 })
      const precio_unitario = Number(
        (prod.precio_compra * faker.number.float({ min: 0.9, max: 1.2, precision: 0.01 })).toFixed(2)
      )
      const subtotal = Number((precio_unitario * cantidad).toFixed(2))

      detalles.push({
        entrada_id: ent.id,
        producto_id: prod.id,
        marca_id: marca.id,
        cantidad,
        precio_unitario,
        subtotal,
      })
    }

    const { data: det, error: detErr } = await supabase
      .from('detalle_entradas')
      .insert(detalles)
      .select('producto_id,cantidad')
    if (detErr) die('detalle_entradas', detErr)
    totalDetalles += det.length

    // 3) Actualizar stock por cada detalle
    for (const d of det) {
      await addToStock(d.producto_id, d.cantidad)
    }
  }

  ok(`Entradas: ${entradas.length} · Detalles: ${totalDetalles}`)
}

// ========= CLEAN =========
async function cleanAll() {
  logStep('Limpiando tablas (orden seguro por FKs)...')
  // detalle_entradas -> entradas -> stock -> productos -> marcas -> subcategorias -> categorias -> proveedores
  await supabase.from('detalle_entradas').delete().neq('id', 0)
  await supabase.from('entradas').delete().neq('id', 0)
  await supabase.from('stock').delete().neq('id', 0)
  await supabase.from('productos').delete().neq('id', 0)
  await supabase.from('marcas').delete().neq('id', 0)
  await supabase.from('subcategorias').delete().neq('id', 0)
  await supabase.from('categorias').delete().neq('id', 0)
  await supabase.from('proveedores').delete().neq('id', 0)
  ok('Tablas vaciadas')
}

// ========= MAIN =========
;(async () => {
  try {
    faker.seed(2025)

    await cleanAll()

    const proveedores = await seedProveedores(6)
    const { subcategorias } = await seedCategoriasYCascada()
    const marcas = await seedMarcas()
    const productos = await seedProductos(subcategorias, 60)
    await seedEntradasYDetalles(proveedores, productos, marcas, 15)

    console.log('\n🎉 Seed completado correctamente.')
    process.exit(0)
  } catch (err) {
    console.error('🚨 Error en el seed:', err?.message || err)
    process.exit(1)
  }
})()

