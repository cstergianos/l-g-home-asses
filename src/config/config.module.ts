import { Global, Module } from '@nestjs/common';
import { InventoryConfigService } from './inventory.config.js';
import { ConfigController } from './config.controller.js';

@Global()
@Module({
  controllers: [ConfigController],
  providers: [InventoryConfigService],
  exports: [InventoryConfigService],
})
export class ConfigModule {}
