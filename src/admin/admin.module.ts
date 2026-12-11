import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { DuplicatesService } from './duplicates.service.js';
import { ExportService } from './export.service.js';
import { RecordsService } from './records.service.js';
import { StatsService } from './stats.service.js';

@Module({
  controllers: [AdminController],
  providers: [RecordsService, StatsService, DuplicatesService, ExportService],
})
export class AdminModule {}
