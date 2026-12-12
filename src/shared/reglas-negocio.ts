import { EstadoStock, Movimiento, Producto } from './producto.model';

/** Alerta de punto de reorden: stock actual <= stock mínimo */
export function esStockCritico(p: Pick<Producto, 'stockActual' | 'stockMinimo'>): boolean {
  return p.stockActual <= p.stockMinimo;
}

export function obtenerEstadoStock(p: Pick<Producto, 'stockActual' | 'stockMinimo'>): EstadoStock {
  return esStockCritico(p) ? 'CRITICO' : 'NORMAL';
}

/** Cálculo automático de existencias: suma entradas y resta salidas */
export function calcularStock(movimientos: Movimiento[]): number {
  return movimientos.reduce((total, m) => {
    const suma = m.tipo === 'ENTRADA' || m.tipo === 'AJUSTE_ENTRADA';
    return suma ? total + m.cantidad : total - m.cantidad;
  }, 0);
}

/** Prohibición de stock negativo */
export function puedeRegistrarSalida(stockDisponible: number, cantidad: number): boolean {
  return cantidad > 0 && cantidad <= stockDisponible;
}

/** Inmutabilidad: un error se corrige con un ajuste inverso, nunca editando */
export function crearAjusteInverso(original: Movimiento, motivo: string): Movimiento {
  const esEntrada = original.tipo === 'ENTRADA' || original.tipo === 'AJUSTE_ENTRADA';
  return {
    productoId: original.productoId,
    tipo: esEntrada ? 'AJUSTE_SALIDA' : 'AJUSTE_ENTRADA',
    cantidad: original.cantidad,
    fecha: new Date().toISOString(),
    motivo,
  };
}

/** Advertencia (no bloqueante en la API) si el precio es menor al costo */
export function precioMenorQueCosto(costo: number, precio: number): boolean {
  return precio < costo;
}