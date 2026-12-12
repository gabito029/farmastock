import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductosService } from './productos.service';
import { Producto, ProductoFormData } from '@shared';

describe('ProductosService', () => {
  let service: ProductosService;
  let httpMock: HttpTestingController;
  const API = 'http://localhost:3000/productos';

  const mockProductos: Producto[] = [
    { id: '101', sku: 'MED-4821', nombre: 'Paracetamol 500mg Caja x 20', categoria: 'Analgésicos',
      costoCompra: 4.5, precioVenta: 8, stockActual: 12, stockMinimo: 20,
      esPerecedero: true, fechaVencimiento: '2027-08-15', activo: true },   // CRÍTICO
    { id: '102', sku: 'MED-1034', nombre: 'Ibuprofeno 400mg Caja x 10', categoria: 'Analgésicos',
      costoCompra: 3.2, precioVenta: 6.5, stockActual: 85, stockMinimo: 30,
      esPerecedero: true, fechaVencimiento: '2027-03-10', activo: true },   // NORMAL
  ];

  const nuevoProducto: ProductoFormData = {
    sku: 'MED-9001', nombre: 'Aspirina 100mg Caja x 30', categoria: 'Analgésicos',
    costoCompra: 3, precioVenta: 6, stockMinimo: 10,
    esPerecedero: false, fechaVencimiento: null, activo: true,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ProductosService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductosService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify(); // asegura que no queden peticiones pendientes ni inesperadas
  });

  it('debe crearse el servicio', () => {
    expect(service).toBeTruthy();
  });

  // ---------- PRUEBA 1: búsqueda dinámica y parámetros ----------
  describe('buscarProductos', () => {
    it('realiza UNA sola petición GET con los query params filtrados', () => {
      service.buscarProductos('para', 'Analgésicos', false).subscribe(res => {
        expect(res.length).toBe(2);
      });

      const req = httpMock.expectOne(r => r.url === API);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.get('q')).toBe('para');
      expect(req.request.params.get('categoria')).toBe('Analgésicos');
      req.flush(mockProductos);
    });

    it('no envía params vacíos y aplica el filtro "solo críticos"', () => {
      service.buscarProductos('', '', true).subscribe(res => {
        expect(res.length).toBe(1);
        expect(res[0].sku).toBe('MED-4821');
      });

      const req = httpMock.expectOne(r => r.url === API);
      expect(req.request.params.has('q')).toBeFalse();
      expect(req.request.params.has('categoria')).toBeFalse();
      req.flush(mockProductos);
    });
  });

  // ---------- PRUEBA 2: validación asíncrona de SKU ----------
  describe('verificarSku', () => {
    it('devuelve true cuando el SKU MED-4821 ya existe', () => {
      service.verificarSku('MED-4821').subscribe(existe => expect(existe).toBeTrue());

      const req = httpMock.expectOne(`${API}?sku=MED-4821`);
      expect(req.request.method).toBe('GET');
      req.flush([mockProductos[0]]);
    });

    it('devuelve false cuando el SKU está disponible', () => {
      service.verificarSku('MED-4821').subscribe(existe => expect(existe).toBeFalse());

      httpMock.expectOne(`${API}?sku=MED-4821`).flush([]);
    });
  });

  // ---------- PRUEBA 3: manejo de errores HTTP ----------
  describe('crearProducto (manejo de errores)', () => {
    it('captura un error 500 y emite un mensaje controlado', () => {
      service.crearProducto(nuevoProducto).subscribe({
        next: () => fail('No debía emitir un producto'),
        error: (err: Error) => expect(err.message).toBe('Error interno del servidor (500).'),
      });

      const req = httpMock.expectOne(API);
      expect(req.request.method).toBe('POST');
      req.flush('Error', { status: 500, statusText: 'Internal Server Error' });
    });

    it('captura un error 404 y emite un mensaje controlado', () => {
      service.crearProducto(nuevoProducto).subscribe({
        next: () => fail('No debía emitir un producto'),
        error: (err: Error) => expect(err.message).toBe('Recurso no encontrado (404).'),
      });

      httpMock.expectOne(API).flush('Not Found', { status: 404, statusText: 'Not Found' });
    });

    it('no llama a la API si los datos no pasan la validación Zod compartida', () => {
      const invalido = { ...nuevoProducto, precioVenta: 2 }; // precio < costo
      service.crearProducto(invalido).subscribe({
        next: () => fail('No debía emitir'),
        error: (err: Error) => expect(err.message).toContain('precio de venta'),
      });

      httpMock.expectNone(API);
    });
  });
});