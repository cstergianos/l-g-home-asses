import { IsOptional, IsIn, IsBoolean } from 'class-validator';

export type ReservationMode = 'on_add_to_cart' | 'on_checkout';

export interface InventoryConfig {
  reservationMode: ReservationMode;
  backorderingEnabled: boolean;
}

export class UpdateConfigDto {
  @IsOptional()
  @IsIn(['on_add_to_cart', 'on_checkout'] as const)
  reservationMode?: ReservationMode;

  @IsOptional()
  @IsBoolean()
  backorderingEnabled?: boolean;
}
