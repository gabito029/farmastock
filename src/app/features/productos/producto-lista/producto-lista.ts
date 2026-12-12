import { AfterViewInit, Component, ViewChild, inject, signal } from '@angular/core';
import { AsyncPipe, DecimalPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject, catchError, combineLatest, debounceTime,
  distinctUntilChanged, of, startWith, switchMap, tap
} from 'rxjs';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ProductosService } from '../../../core/services/productos.service';
import { ProductoFormDialog } from '../producto-form-dialog/producto-form-dialog';
import { Producto, esStockCritico } from '@shared';

@Component({
  selector: 'app-producto-lista',
  imports: [
    AsyncPipe, DecimalPipe, ReactiveFormsModule, MatTableModule, MatPaginatorModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatSlideToggleModule,
    MatProgressBarModule, MatButtonModule, MatIconModule, MatTooltipModule,
  ],
  templateUrl: './producto-lista.html',
  styleUrl: './producto-lista.scss',
})
export class ProductoLista implements AfterViewInit {
  private productosService = inject(ProductosService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  busqueda = new FormControl('', { nonNullable: true });
  categoria = new FormControl('', { nonNullable: true });
  soloCriticos = new FormControl(false, { nonNullable: true });

  categorias$ = this.productosService.listarCategorias();
  dataSource = new MatTableDataSource<Producto>([]);
  columnas = ['sku', 'nombre', 'categoria', 'precioVenta', 'stock', 'estado', 'acciones'];
  cargando = signal(false);

  protected refrescar$ = new BehaviorSubject<void>(undefined);

  constructor() {
    const texto$ = this.busqueda.valueChanges.pipe(
      startWith(this.busqueda.value),
      debounceTime(350),
      distinctUntilChanged()
    );

    combineLatest([
      texto$,
      this.categoria.valueChanges.pipe(startWith(this.categoria.value)),
      this.soloCriticos.valueChanges.pipe(startWith(this.soloCriticos.value)),
      this.refrescar$,
    ])
      .pipe(
        tap(() => this.cargando.set(true)),
        switchMap(([termino, categoria, criticos]) => {
          console.log('🔎 Consulta API:', { termino, categoria, criticos });
          return this.productosService.buscarProductos(termino, categoria, criticos).pipe(
            catchError(err => {
              console.error(err.message);
              return of([] as Producto[]);
            })
          );
        }),
        takeUntilDestroyed()
      )
      .subscribe(productos => {
        this.dataSource.data = productos;
        this.cargando.set(false);
      });
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
  }

  esCritico(p: Producto): boolean {
    return esStockCritico(p);
  }

  abrirNuevo(): void {
    this.abrirDialogo();
  }

  abrirEditar(p: Producto): void {
    this.abrirDialogo(p);
  }

  /** Modal reutilizable para crear y editar */
  private abrirDialogo(producto?: Producto): void {
    const ref = this.dialog.open(ProductoFormDialog, {
      width: '720px',
      maxWidth: '95vw',
      disableClose: true,   // el cierre lo controla el modal (confirmación si hay cambios)
      data: { producto },
    });

    ref.afterClosed().subscribe(resultado => {
      if (resultado) {
        this.refrescar$.next();  // refresca la tabla
        this.snackBar.open(producto ? 'Producto actualizado' : 'Producto creado', 'OK', { duration: 3000 });
      }
    });
  }
}