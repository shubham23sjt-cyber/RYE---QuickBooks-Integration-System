import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class SyncGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
    client.emit('status', { message: 'Connected to RYE Real-time Engine' });
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }

  broadcastProgress(progress: number, step: string) {
    this.server.emit('sync-progress', { progress, step });
  }

  broadcastComplete() {
    this.server.emit('sync-complete', {
      message: 'Bidirectional sync finished successfully',
      timestamp: new Date().toISOString(),
    });
  }

  sendSystemLog(
    action: string,
    details: string,
    type: 'info' | 'success' | 'warning' | 'error' = 'info',
  ) {
    this.server.emit('system-log', {
      id: Date.now(),
      timestamp: new Date().toISOString(),
      action,
      details,
      type,
    });
  }
}
