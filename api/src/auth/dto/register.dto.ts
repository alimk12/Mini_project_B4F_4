import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';
import {
  MIN_PASSWORD_LENGTH,
  MSG_FULL_NAME_REQUIRED,
  MSG_PASSWORD_MIN_LENGTH,
  MSG_VALID_EMAIL_REQUIRED,
} from '../../common/constants';

export class RegisterDto {
  @ApiProperty({ example: 'Lina Saleh' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: MSG_FULL_NAME_REQUIRED })
  @IsString({ message: MSG_FULL_NAME_REQUIRED })
  fullName: string;

  @ApiProperty({ example: 'lina@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: MSG_VALID_EMAIL_REQUIRED })
  @IsNotEmpty({ message: MSG_VALID_EMAIL_REQUIRED })
  email: string;

  @ApiProperty({ example: 'secret123' })
  @MinLength(MIN_PASSWORD_LENGTH, { message: MSG_PASSWORD_MIN_LENGTH })
  @IsString({ message: MSG_PASSWORD_MIN_LENGTH })
  @IsNotEmpty({ message: MSG_PASSWORD_MIN_LENGTH })
  password: string;
}

