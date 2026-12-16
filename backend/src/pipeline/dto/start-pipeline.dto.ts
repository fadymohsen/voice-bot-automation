import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class StartPipelineDto {
  @IsString()
  @IsNotEmpty()
  testRunId: string;

  @IsString()
  @IsNotEmpty()
  kbText: string;

  @IsOptional()
  @IsString()
  botPhoneNumber?: string;
}
