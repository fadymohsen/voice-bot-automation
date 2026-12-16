import { IsEnum, IsOptional, IsNumber, Min, Max } from 'class-validator';
import { TestRunStatus } from '../entities/test-run.entity';

export class UpdateTestRunDto {
  @IsOptional()
  @IsEnum(TestRunStatus)
  status?: TestRunStatus;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalCases?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  passedCases?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  failedCases?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  avgCallDurationSeconds?: number;
}
