import { Controller, Get, Patch, Body } from '@nestjs/common';
import { InventoryConfigService } from './inventory.config.js';
import type { InventoryConfig } from '../types/config.types.js';
import { UpdateConfigDto } from '../types/config.types.js';

@Controller('config')
export class ConfigController {
  constructor(private readonly configService: InventoryConfigService) {}

  @Get()
  get(): InventoryConfig {
    return this.configService.toJSON();
  }

  @Patch()
  update(@Body() body: UpdateConfigDto): InventoryConfig {
    return this.configService.update(body);
  }
}
