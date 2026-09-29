import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>['name'];

const ICONOS: Record<string, NombreIcono> = {
  comida: 'silverware-fork-knife',
  transporte: 'bus',
  gasolina: 'gas-station',
  servicios: 'lightning-bolt',
  vivienda: 'home-outline',
  inversión: 'package-variant-closed',
  'pago de deuda': 'credit-card-outline',
  salario: 'cash-plus',
  'otros ingresos': 'arrow-up',
};

export function iconoDeCategoria(nombre: string | null, tipo: 'gasto' | 'ingreso'): NombreIcono {
  const icono = nombre ? ICONOS[nombre.toLowerCase()] : undefined;
  if (icono) return icono;
  return tipo === 'ingreso' ? 'arrow-up' : 'tag-outline';
}
