export interface Port {
  postMessage(msg: unknown): void;
  onMessage(cb: (msg: unknown) => void): void;
  disconnect(): void;
}

export interface MessagingTransport {
  connect(name: string): Port;
  sendMessage(msg: unknown): Promise<unknown>;
  onMessage(cb: (msg: unknown, sender: unknown) => void): void;
}
