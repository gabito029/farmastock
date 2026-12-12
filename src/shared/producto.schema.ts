import { z } from 'zod';

/** Formato de SKU: 3 letras mayúsculas, guion y 4 dígitos (ej. MED-4821) */
export const SKU_REGEX = /^[A-Z]{3}-\d{4}$/;

/**
 * Esquema único de validación: lo usan la web (Angular) y el móvil (React Native)
 * antes de enviar datos a la API.
 */
export const productoSchema = z
  .object({
    sku: z.string().regex(SKU_REGEX, 'Formato inválido. Ejemplo: MED-0000'),
    nombre: z
      .string()
      .trim()
      .min(4, 'Mínimo 4 caracteres')
      .max(80, 'Máximo 80 caracteres'),
    categoria: z.string().min(1, 'La categoría es obligatoria'),
    costoCompra: z.number().positive('El costo debe ser mayor a 0'),
    precioVenta: z.number().positive('El precio debe ser mayor a 0'),
    stockMinimo: z
      .number()
      .int('Debe ser un número entero')
      .positive('Debe ser mayor a 0'),
    esPerecedero: z.boolean(),
    fechaVencimiento: z.string().nullable().optional(),
    activo: z.boolean(),
  })
  .superRefine((data, ctx) => {
    // Regla cruzada: precio de venta > costo de compra
    if (data.precioVenta <= data.costoCompra) {
      ctx.addIssue({
        code: 'custom',
        path: ['precioVenta'],
        message: 'El precio de venta debe ser mayor al costo de compra',
      });
    }
    // Regla condicional: si es perecedero, la fecha es obligatoria
    if (data.esPerecedero && !data.fechaVencimiento) {
      ctx.addIssue({
        code: 'custom',
        path: ['fechaVencimiento'],
        message: 'La fecha de vencimiento es obligatoria para perecederos',
      });
    }
  });

/** Tipo inferido automáticamente desde el esquema */
export type ProductoFormData = z.infer<typeof productoSchema>;