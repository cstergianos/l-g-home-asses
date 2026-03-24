import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Param,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { DiscountService } from './discount.service.js';
import { CreateDiscountDto, UpdateDiscountDto, UpdateDiscountPrioritiesDto } from '../types/discount.types.js';

@Controller('discounts')
export class DiscountController {
  constructor(private readonly discountService: DiscountService) {}

  @Get()
  findAll() {
    return this.discountService.findActive();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.discountService.findById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateDiscountDto) {
    return this.discountService.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateDiscountDto) {
    return this.discountService.update(id, dto);
  }

  @Put('priorities')
  updatePriorities(@Body() dto: UpdateDiscountPrioritiesDto) {
    return this.discountService.updatePriorities(dto.priorities);
  }
}
