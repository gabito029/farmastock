/** Producto tal como lo devuelve/recibe la API REST */
export interface Producto {
  id?: string;
  sku: string;
  nombre: string;
  categoria: string;
  costoCompra: number;
  precioVenta: number;
  stockActual: number;      // Calculado (entradas - salidas), NO editable en el formulario
  stockMinimo: number;
  esPerecedero: boolean;
  fechaVencimiento: string | null;
  activo: boolean;          // Soft delete: false = inactivo/descontinuado
}

export interface Categoria {
  id: number;
  nombre: string;
}

export type EstadoStock = 'NORMAL' | 'CRITICO';

/** Movimiento de Kardex: una vez confirmado es inmutable */
export type TipoMovimiento = 'ENTRADA' | 'SALIDA' | 'AJUSTE_ENTRADA' | 'AJUSTE_SALIDA';

export interface Movimiento {
  id?: string;
  productoId: string;
  tipo: TipoMovimiento;
  cantidad: number;
  fecha: string;            // ISO, sirve para el orden FIFO de la cola offline
  motivo?: string;
}