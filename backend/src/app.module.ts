import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TestRunsModule } from './test-runs/test-runs.module';
import { KnowledgeBaseModule } from './knowledge-base/knowledge-base.module';
import { ReportsModule } from './reports/reports.module';
import { PipelineModule } from './pipeline/pipeline.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { UserRequestsModule } from './user-requests/user-requests.module';
import { JwtAuthGuard } from './auth/jwt.guard';
import { LiveRunModule } from './live-run/live-run.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const databaseUrl = config.get<string>('DATABASE_URL');
        const synchronize = config.get('DB_SYNC') === 'true';
        if (databaseUrl) {
          return {
            type: 'postgres',
            url: databaseUrl,
            ssl: databaseUrl.includes('.railway.internal') ? false : { rejectUnauthorized: false },
            autoLoadEntities: true,
            synchronize,
            extra: {
              connectionTimeoutMillis: 15000,
              idleTimeoutMillis: 30000,
              max: 10,
            },
          };
        }
        return {
          type: 'postgres',
          host: config.get('DB_HOST', 'localhost'),
          port: config.get<number>('DB_PORT', 5432),
          username: config.get('DB_USERNAME', 'postgres'),
          password: config.get('DB_PASSWORD', 'password'),
          database: config.get('DB_NAME', 'voice_bot_automation'),
          autoLoadEntities: true,
          synchronize,
        };
      },
    }),
    TestRunsModule,
    KnowledgeBaseModule,
    ReportsModule,
    PipelineModule,
    UsersModule,
    AuthModule,
    UserRequestsModule,
    LiveRunModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
