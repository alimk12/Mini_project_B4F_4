import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { MSG_UNKNOWN_VIOLATION_TYPE } from '../../common/constants';

export const CLIENT_VIOLATION_TYPES = [
  'FULLSCREEN_EXIT',
  'TAB_HIDDEN',
  'COPY',
  'CUT',
  'PASTE_EXTERNAL',
  'DROP_EXTERNAL',
] as const;

export type ClientViolationType = (typeof CLIENT_VIOLATION_TYPES)[number];

export class ViolationDto {
  @ApiProperty({ enum: CLIENT_VIOLATION_TYPES, example: 'FULLSCREEN_EXIT' })
  @IsIn(CLIENT_VIOLATION_TYPES, { message: MSG_UNKNOWN_VIOLATION_TYPE })
  type: ClientViolationType;
}

