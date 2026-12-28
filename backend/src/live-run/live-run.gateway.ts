import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: { origin: '*', credentials: false },
  namespace: '/live-run',
})
export class LiveRunGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(LiveRunGateway.name);

  afterInit() {
    this.logger.log('LiveRun WebSocket gateway ready');
  }

  handleConnection(client: Socket) {
    this.logger.debug(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Client disconnected: ${client.id}`);
  }

  // Client joins a room keyed by testRunId to receive events for that run
  @SubscribeMessage('join')
  handleJoin(@ConnectedSocket() client: Socket, @MessageBody() testRunId: string) {
    client.join(testRunId);
    this.logger.debug(`${client.id} joined room ${testRunId}`);
    client.emit('joined', { testRunId });
  }

  // ── Emit helpers (called from LiveRunService) ─────────────────────────────

  emitProgress(testRunId: string, data: Record<string, unknown>) {
    this.server.to(testRunId).emit('progress', data);
  }

  emitTcResult(testRunId: string, data: Record<string, unknown>) {
    this.server.to(testRunId).emit('tc-result', data);
  }

  emitLog(testRunId: string, message: string) {
    this.server.to(testRunId).emit('log', { message, ts: new Date().toISOString() });
  }

  emitComplete(testRunId: string, data: Record<string, unknown>) {
    this.server.to(testRunId).emit('complete', data);
  }

  emitError(testRunId: string, message: string) {
    this.server.to(testRunId).emit('error', { message, ts: new Date().toISOString() });
  }
}
