import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, catchError, map, throwError } from 'rxjs';
import { Categoria, Producto, ProductoFormData, esStockCritico, productoSchema } from '@shared';

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:3000/productos';
  private readonly categoriasUrl = 'http://localhost:3000/categorias';

  /** Búsqueda unificada: texto + categoría + solo críticos */
  buscarProductos(termino: string, categoria: string, soloCriticos: boolean): Observable<Producto[]> {
    let params = new HttpParams();
    if (termino?.trim()) params = params.set('q', termino.trim());
    if (categoria) params = params.set('categoria', categoria);

    return this.http.get<Producto[]>(this.apiUrl, { params }).pipe(
      map(lista => lista.filter(p => p.activo !== false)),                   // soft delete
      map(lista => (soloCriticos ? lista.filter(esStockCritico) : lista)),   // filtro en cliente
      catchError(this.manejarError)
    );
  }

  /** Validación asíncrona: true = el SKU ya existe, false = disponible */
  verificarSku(sku: string): Observable<boolean> {
    const params = new HttpParams().set('sku', sku);
    return this.http.get<Producto[]>(this.apiUrl, { params }).pipe(
      map(lista => lista.length > 0)
    );
  }

  crearProducto(data: ProductoFormData): Observable<Producto> {
    // Capa compartida: se valida con Zod ANTES de enviar a la API
    const validacion = productoSchema.safeParse(data);
    if (!validacion.success) {
      return throwError(() => new Error(validacion.error.issues[0].message));
    }
    // Un producto nuevo inicia con stock 0 (el stock solo cambia por movimientos)
    const nuevo: Producto = { ...validacion.data, stockActual: 0 } as Producto;
    return this.http.post<Producto>(this.apiUrl, nuevo).pipe(catchError(this.manejarError));
  }

  actualizarProducto(id: string, data: Partial<ProductoFormData>): Observable<Producto> {
    // PATCH: no se toca stockActual ni el SKU
    const { sku, ...cambios } = data;
    return this.http.patch<Producto>(`${this.apiUrl}/${id}`, cambios).pipe(catchError(this.manejarError));
  }

  /** Borrado lógico (soft delete) */
  desactivarProducto(id: string): Observable<Producto> {
    return this.http.patch<Producto>(`${this.apiUrl}/${id}`, { activo: false }).pipe(catchError(this.manejarError));
  }

  listarCategorias(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>(this.categoriasUrl);
  }

  /** Convierte errores HTTP en un mensaje controlado */
  private manejarError(error: HttpErrorResponse) {
    let mensaje = 'Error inesperado. Intente nuevamente.';
    if (error.status === 0) mensaje = 'No hay conexión con el servidor.';
    else if (error.status === 404) mensaje = 'Recurso no encontrado (404).';
    else if (error.status >= 500) mensaje = 'Error interno del servidor (500).';
    return throwError(() => new Error(mensaje));
  }
}