import { Injectable } from '@nestjs/common';
import { InventoryConfig, ReservationMode } from '../types/config.types.js';

export const INVENTORY_CONFIG = 'INVENTORY_CONFIG';

@Injectable()
export class InventoryConfigService implements InventoryConfig {
  reservationMode: ReservationMode = 'on_checkout';
  backorderingEnabled = false;

  update(config: Partial<InventoryConfig>): InventoryConfig {
    if (config.reservationMode !== undefined) {
      this.reservationMode = config.reservationMode;
    }
    if (config.backorderingEnabled !== undefined) {
      this.backorderingEnabled = config.backorderingEnabled;
    }
    return this.toJSON();
  }

  toJSON(): InventoryConfig {
    return {
      reservationMode: this.reservationMode,
      backorderingEnabled: this.backorderingEnabled,
    };
  }
}
