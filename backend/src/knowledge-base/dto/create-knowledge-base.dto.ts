import { IsString, IsNotEmpty, IsArray, IsOptional } from 'class-validator';

export class CreateKnowledgeBaseDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsArray()
  files?: { name: string; size: number; type: string }[];
}
