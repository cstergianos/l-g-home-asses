import {
  IsString, IsNotEmpty, IsIn, IsBoolean, IsInt, IsUUID,
  Min, Max, IsOptional, ValidateNested, IsArray, ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';

export type DiscountType = 'percentage' | 'buy_x_get_y' | 'flat_amount';

export interface PercentageRule {
  type: 'percentage';
  percentage: number;
  productId: string;
}

export interface BuyXGetYRule {
  type: 'buy_x_get_y';
  productId: string;
  buyQuantity: number;
  freeQuantity: number;
}

export interface FlatAmountRule {
  type: 'flat_amount';
  amount: number;
  minCartTotal: number;
}

export type DiscountRule = PercentageRule | BuyXGetYRule | FlatAmountRule;

export interface Discount {
  id: string;
  name: string;
  type: DiscountType;
  active: boolean;
  priority: number;
  rule: DiscountRule;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Rule DTOs for validation ───────────────────────────────────────

export class PercentageRuleDto implements PercentageRule {
  @IsIn(['percentage'] as const)
  type!: 'percentage';

  @IsInt()
  @Min(1)
  @Max(100)
  percentage!: number;

  @IsUUID()
  productId!: string;
}

export class BuyXGetYRuleDto implements BuyXGetYRule {
  @IsIn(['buy_x_get_y'] as const)
  type!: 'buy_x_get_y';

  @IsUUID()
  productId!: string;

  @IsInt()
  @Min(1)
  buyQuantity!: number;

  @IsInt()
  @Min(1)
  freeQuantity!: number;
}

export class FlatAmountRuleDto implements FlatAmountRule {
  @IsIn(['flat_amount'] as const)
  type!: 'flat_amount';

  @IsInt()
  @Min(1)
  amount!: number;

  @IsInt()
  @Min(0)
  minCartTotal!: number;
}

// ─── Discount DTOs ──────────────────────────────────────────────────

export class CreateDiscountDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsIn(['percentage', 'buy_x_get_y', 'flat_amount'] as const)
  type!: DiscountType;

  @IsBoolean()
  active!: boolean;

  @IsInt()
  @Min(0)
  priority!: number;

  @ValidateNested()
  @Type(() => PercentageRuleDto, {
    discriminator: { property: 'type', subTypes: [
      { value: PercentageRuleDto, name: 'percentage' },
      { value: BuyXGetYRuleDto, name: 'buy_x_get_y' },
      { value: FlatAmountRuleDto, name: 'flat_amount' },
    ]},
    keepDiscriminatorProperty: true,
  })
  rule!: DiscountRule;
}

export class UpdateDiscountDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  priority?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => PercentageRuleDto, {
    discriminator: { property: 'type', subTypes: [
      { value: PercentageRuleDto, name: 'percentage' },
      { value: BuyXGetYRuleDto, name: 'buy_x_get_y' },
      { value: FlatAmountRuleDto, name: 'flat_amount' },
    ]},
    keepDiscriminatorProperty: true,
  })
  rule?: DiscountRule;
}

// ─── Bulk priority assignment DTO ───────────────────────────────────

export class DiscountPriorityItemDto {
  @IsUUID()
  discountId!: string;

  @IsInt()
  @Min(0)
  priority!: number;
}

export class UpdateDiscountPrioritiesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => DiscountPriorityItemDto)
  priorities!: DiscountPriorityItemDto[];
}
