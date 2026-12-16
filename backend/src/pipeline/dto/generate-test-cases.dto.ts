import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class GenerateTestCasesDto {
  @IsString()
  @IsNotEmpty()
  kbId: string;

  @IsOptional()
  @IsString()
  guidelines?: string;
}
