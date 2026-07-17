import type { MessagingTransport, Port } from "@atlas/messaging";

export class ChromeMessagingTransport implements MessagingTransport {
  connect(name: string): Port {
    const port = chrome.runtime.connect({ name });
    return {
      postMessage(msg: unknown) {
        port.postMessage(msg);
      },
      onMessage(cb: (msg: unknown) => void) {
        port.onMessage.addListener(cb);
      },
      disconnect() {
        port.disconnect();
      },
    };
  }

  async sendMessage(msg: unknown): Promise<unknown> {
    return chrome.runtime.sendMessage(msg);
  }

  onMessage(cb: (msg: unknown, sender: unknown) => void): void {
    chrome.runtime.onMessage.addListener(cb);
  }
}
