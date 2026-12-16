import { IsString, IsNotEmpty, IsOptional, IsPhoneNumber } from 'class-validator';

export class CreateTestRunDto {
  @IsString()
  @IsNotEmpty()
  knowledgeBaseId: string;

  @IsString()
  @IsNotEmpty()
  knowledgeBaseName: string;

  @IsOptional()
  @IsString()
  botPhoneNumber?: string;
}
