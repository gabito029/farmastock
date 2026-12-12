import { Component, inject, signal } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import {
  AbstractControl, AsyncValidatorFn, FormBuilder, ReactiveFormsModule,
  ValidationErrors, ValidatorFn, Validators
} from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, catchError, debounceTime, first, map, of, startWith, switchMap } from 'rxjs';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { ProductosService } from '../../../core/services/productos.service';
import { Producto, ProductoFormData, SKU_REGEX } from '@shared';

export interface ProductoDialogData {
  producto?: Producto;
}

/** Validación cruzada a nivel de FormGroup: precio de venta > costo de compra */
export const precioMayorQueCostoValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const costo = group.get('costoCompra')?.value;
  const precio = group.get('precioVenta')?.value;
  if (costo == null || precio == null) return null;
  return Number(precio) <= Number(costo) ? { precioInvalido: true } : null;
};

@Component({
  selector: 'app-producto-form-dialog',
  imports: [
    AsyncPipe, ReactiveFormsModule, MatDialogModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatSlideToggleModule, MatButtonModule,
  ],
  templateUrl: './producto-form-dialog.html',
  styleUrl: './producto-form-dialog.scss',
})
export class ProductoFormDialog {
  private fb = inject(FormBuilder);
  private productosService = inject(ProductosService);
  private dialogRef = inject<MatDialogRef<ProductoFormDialog>>(MatDialogRef);
  data = inject<ProductoDialogData>(MAT_DIALOG_DATA);

  esEdicion = !!this.data?.producto;
  categorias$ = this.productosService.listarCategorias();
  guardando = signal(false);
  errorServidor = signal<string | null>(null);

  // Formulario reactivo dividido en secciones lógicas
  form = this.fb.group({
    identificacion: this.fb.group({
      sku: ['', {
        validators: [Validators.required, Validators.pattern(SKU_REGEX)],
        asyncValidators: [this.skuUnicoValidator()],
      }],
      nombre: ['', [Validators.required, Validators.minLength(4), Validators.maxLength(80)]],
      categoria: ['', Validators.required],
    }),
    precios: this.fb.group({
      costoCompra: [null as number | null, [Validators.required, Validators.min(0.01)]],
      precioVenta: [null as number | null, [Validators.required, Validators.min(0.01)]],
    }, { validators: precioMayorQueCostoValidator }),
    inventario: this.fb.group({
      stockMinimo: [null as number | null, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
      esPerecedero: [false],
      fechaVencimiento: [{ value: null as string | null, disabled: true }],
    }),
  });

  // Accesos rápidos para la plantilla
  get sku() { return this.form.controls.identificacion.controls.sku; }
  get nombre() { return this.form.controls.identificacion.controls.nombre; }
  get categoria() { return this.form.controls.identificacion.controls.categoria; }
  get costoCompra() { return this.form.controls.precios.controls.costoCompra; }
  get precioVenta() { return this.form.controls.precios.controls.precioVenta; }
  get stockMinimo() { return this.form.controls.inventario.controls.stockMinimo; }
  get fechaVencimiento() { return this.form.controls.inventario.controls.fechaVencimiento; }

  constructor() {
    // Validación condicional: perecedero -> fecha habilitada y obligatoria
    this.form.controls.inventario.controls.esPerecedero.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(esPerecedero => this.actualizarFecha(!!esPerecedero));

    // Modo edición: precarga los datos y bloquea el SKU
    if (this.esEdicion) {
      const p = this.data.producto!;
      this.form.patchValue({
        identificacion: { sku: p.sku, nombre: p.nombre, categoria: p.categoria },
        precios: { costoCompra: p.costoCompra, precioVenta: p.precioVenta },
        inventario: { stockMinimo: p.stockMinimo, esPerecedero: p.esPerecedero, fechaVencimiento: p.fechaVencimiento },
      });
      this.sku.disable();
    }

    // Cierre controlado: clic fuera o Escape
    this.dialogRef.backdropClick().pipe(takeUntilDestroyed()).subscribe(() => this.intentarCerrar());
    this.dialogRef.keydownEvents().pipe(takeUntilDestroyed()).subscribe(e => {
      if (e.key === 'Escape') this.intentarCerrar();
    });
  }

  /** Validación asíncrona con debounceTime + switchMap: ¿el SKU ya existe? */
  private skuUnicoValidator(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> =>
      control.valueChanges.pipe(
        startWith(control.value),
        debounceTime(400),
        switchMap(sku => this.productosService.verificarSku(sku)),
        map(existe => (existe ? { skuDuplicado: true } : null)),
        catchError(() => of(null)),
        first()
      );
  }

  private actualizarFecha(esPerecedero: boolean): void {
    const fecha = this.fechaVencimiento;
    if (esPerecedero) {
      fecha.enable();
      fecha.setValidators([Validators.required]);
    } else {
      fecha.reset(null);
      fecha.clearValidators();
      fecha.disable();
    }
    fecha.updateValueAndValidity();
  }

  intentarCerrar(): void {
    if (this.form.dirty && !confirm('Hay cambios sin guardar. ¿Desea cerrar y perder los datos?')) {
      return;
    }
    this.dialogRef.close();
  }

  guardar(): void {
    if (this.form.invalid || this.form.pending) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    const data: ProductoFormData = {
      sku: raw.identificacion.sku!,
      nombre: raw.identificacion.nombre!,
      categoria: raw.identificacion.categoria!,
      costoCompra: Number(raw.precios.costoCompra),
      precioVenta: Number(raw.precios.precioVenta),
      stockMinimo: Number(raw.inventario.stockMinimo),
      esPerecedero: !!raw.inventario.esPerecedero,
      fechaVencimiento: raw.inventario.esPerecedero ? raw.inventario.fechaVencimiento : null,
      activo: this.data?.producto?.activo ?? true,
    };

    this.guardando.set(true);
    this.errorServidor.set(null);

    const peticion$ = this.esEdicion
      ? this.productosService.actualizarProducto(this.data.producto!.id!, data)
      : this.productosService.crearProducto(data);

    // Emite el resultado al componente padre para refrescar la tabla
    peticion$.subscribe({
      next: producto => this.dialogRef.close(producto),
      error: (err: Error) => {
        this.errorServidor.set(err.message);
        this.guardando.set(false);
      },
    });
  }
}