// src/types/tienda.ts

export interface Categoria {
  id: number;
  nombre: string;
  descripcion: string | null;
}

export interface Subcategoria {
  id: number;
  categoria_id: number;
  nombre: string;
  descripcion: string | null;
}

export interface Marca {
  id: number;
  nombre: string;
  descripcion: string | null;
}

export interface Producto {
  id: number;
  nombre: string;
  subcategoria_id: number;
  precio_compra: number | null;
  stock: number | null;
  created_at: string | null;
}

export interface Proveedor {
  id: number;
  nombre: string;
  telefono: string | null;
  direccion: string | null;
  created_at: string | null;
}

export interface Entrada {
  id: number;
  proveedor_id: number;
  fecha: string | null;           // date en Supabase → string ISO aquí
  numero_factura: string | null;
  created_at: string | null;
}

export interface DetalleEntrada {
  id: number;
  entrada_id: number;
  producto_id: number;
  marca_id: number;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

export interface Stock {
  id: number;
  producto_id: number;
  cantidad_actual: number;
  ultima_actualizacion: string | null; // timestamp → string ISO
}
