import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { MSG_BAD_STATUS, MSG_BAD_TEST_ID } from '../../common/constants';

export class AttemptsQueryDto {
  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: MSG_BAD_TEST_ID })
  @Min(1, { message: MSG_BAD_TEST_ID })
  testId?: number;

  @ApiPropertyOptional({ enum: ['IN_PROGRESS', 'SUBMITTED', 'EXPIRED', 'TERMINATED'] })
  @IsOptional()
  @IsIn(['IN_PROGRESS', 'SUBMITTED', 'EXPIRED', 'TERMINATED'], {
    message: MSG_BAD_STATUS,
  })
  status?: 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED' | 'TERMINATED';

  @ApiPropertyOptional({ example: 'lina' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  search?: string;
}


