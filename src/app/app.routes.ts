import { Routes } from '@angular/router';
import { ProductoLista } from './features/productos/producto-lista/producto-lista';

export const routes: Routes = [
  { path: '', redirectTo: 'productos', pathMatch: 'full' },
  { path: 'productos', component: ProductoLista },
  { path: '**', redirectTo: 'productos' },
];