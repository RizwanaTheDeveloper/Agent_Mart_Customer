import { Transform, Type } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

export class SroDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(120) sro_name!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(20) sro_code!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(160) full_name!: string;
}

export class EcSearchDto {
  @ApiProperty({ description: 'A Sub-Registrar Office returned by GET /ec/sro.' })
  @ValidateNested() @Type(() => SroDto)
  sro!: SroDto;

  @ApiProperty({ example: '1234', description: 'Document number printed on the registered deed.' })
  @Transform(trim) @IsString() @Matches(/^[0-9A-Za-z/-]{1,20}$/, { message: 'docNo must be the document number printed on the deed' })
  docNo!: string;

  @ApiProperty({ example: '2024', description: 'Year of registration.' })
  @Transform(trim) @IsString() @Matches(/^(19|20)\d{2}$/, { message: 'year must be a 4-digit registration year' })
  year!: string;

  @ApiPropertyOptional({ description: 'Name to print on the certificate.' })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(100)
  applicantName?: string;
}
